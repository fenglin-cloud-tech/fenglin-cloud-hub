package com.fenglin.cloud.fin;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.tenant.TenantContext;
import com.fenglin.cloud.event.DomainEventPublisher;
import com.fenglin.cloud.fin.FinDtos.Period;
import com.fenglin.cloud.fin.FinDtos.PeriodCloseRequest;
import com.fenglin.cloud.fin.FinDtos.PeriodCloseResult;
import com.fenglin.cloud.fin.FinDtos.Voucher;
import com.fenglin.cloud.fin.FinVoucherService.LineRow;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 会计期间与期末处理：期间列表、试算平衡校验、结转损益、月结关账。
 *
 * <p>关账前置条件：本期间不存在未记账凭证，且全账套借贷平衡；
 * 关账时自动结转本期损益至本年利润（4103），关账后禁止再记账。</p>
 */
@Service
public class FinPeriodService {

    private static final String PROFIT_ACCOUNT_CODE = "4103";

    private final JdbcTemplate jdbc;
    private final FinCalendar calendar;
    private final FinVoucherService voucherService;
    private final DomainEventPublisher eventPublisher;
    private final AuditClient auditClient;

    public FinPeriodService(JdbcTemplate jdbc, FinCalendar calendar,
                            FinVoucherService voucherService,
                            DomainEventPublisher eventPublisher, AuditClient auditClient) {
        this.jdbc = jdbc;
        this.calendar = calendar;
        this.voucherService = voucherService;
        this.eventPublisher = eventPublisher;
        this.auditClient = auditClient;
    }

    public List<Period> list(Integer year) {
        String tenantId = FinSupport.requireTenant();
        return calendar.list(tenantId, year).stream().map(this::toPeriod).toList();
    }

    public List<Period> list(String tenantId, Integer year) {
        return calendar.list(tenantId, year).stream().map(this::toPeriod).toList();
    }

    public Period period(String periodId) {
        String tenantId = FinSupport.requireTenant();
        return toPeriod(calendar.requireById(tenantId, periodId));
    }

    @Transactional
    public PeriodCloseResult close(String periodId, PeriodCloseRequest request) {
        String tenantId = FinSupport.requireTenant();
        FinCalendar.PeriodRow period = calendar.requireById(tenantId, periodId);
        if ("CLOSED".equals(period.status())) {
            throw ApiException.conflict("会计期间 " + period.periodNo() + " 已关账");
        }

        Integer unposted = jdbc.queryForObject("""
                SELECT COUNT(*) FROM fin_voucher
                WHERE tenant_id = ? AND period_id = ?
                  AND status IN ('DRAFT', 'SUBMITTED', 'REVIEWED')
                """, Integer.class, tenantId, periodId);
        if (unposted != null && unposted > 0) {
            throw ApiException.conflict("本期存在 " + unposted + " 张未记账凭证，请先完成审核记账");
        }

        BigDecimal[] totals = trialBalanceTotals(tenantId, period.periodNo());
        if (totals[0].compareTo(totals[1]) != 0) {
            throw ApiException.conflict("试算不平衡：借方合计=" + totals[0]
                    + "，贷方合计=" + totals[1] + "，禁止关账");
        }

        List<LineRow> closingLines = closingLines(tenantId, period);
        BigDecimal periodProfit = periodProfit(tenantId, period.periodNo());
        Voucher closingVoucher = null;
        if (!closingLines.isEmpty()) {
            closingVoucher = voucherService.createClosingVoucher(tenantId, period,
                    "期末结转损益 " + period.periodNo(), closingLines);
        }

        Timestamp now = Timestamp.from(Instant.now());
        String operator = FinSupport.operatorId();
        calendar.markClosed(tenantId, periodId, operator, now);
        FinCalendar.PeriodRow closed = calendar.requireById(tenantId, periodId);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("periodId", closed.id());
        payload.put("periodNo", closed.periodNo());
        payload.put("year", closed.year());
        payload.put("month", closed.month());
        payload.put("tenantId", tenantId);
        payload.put("closedBy", operator);
        payload.put("closedAt", FinSupport.iso(now));
        payload.put("closingVoucherId", closingVoucher == null ? null : closingVoucher.id());
        payload.put("closingVoucherNo", closingVoucher == null ? null : closingVoucher.voucherNo());
        payload.put("periodProfit", periodProfit);
        eventPublisher.publish(FinTopics.PERIOD_CLOSED, FinTopics.PERIOD_CLOSED, payload);

        String comment = request == null || request.comment() == null
                ? "" : request.comment().trim();
        auditClient.record(new AuditEvent(null, tenantId, TenantContext.userId(),
                TenantContext.userName(), TenantContext.clientId(), "FIN_PERIOD_CLOSE",
                "fin_period", periodId, "SUCCESS",
                "关账期间 " + closed.periodNo() + "，本期损益=" + periodProfit
                        + (closingVoucher == null ? "，无需结转" : "，结转凭证=" + closingVoucher.voucherNo())
                        + (comment.isEmpty() ? "" : "，备注：" + comment),
                null, null, Instant.now()));
        return new PeriodCloseResult(toPeriod(closed), closingVoucher,
                closingVoucher != null, periodProfit, totals[0], totals[1]);
    }

    /**
     * 本期损益类科目发生额生成的结转分录。
     */
    List<LineRow> closingLines(String tenantId, FinCalendar.PeriodRow period) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT a.id, a.code, a.name, a.account_type,
                       COALESCE(SUM(l.debit_amount), 0) AS period_debit,
                       COALESCE(SUM(l.credit_amount), 0) AS period_credit
                FROM fin_voucher_line l
                JOIN fin_voucher v ON v.tenant_id = l.tenant_id AND v.id = l.voucher_id
                JOIN fin_account a ON a.tenant_id = l.tenant_id AND a.id = l.account_id
                WHERE v.tenant_id = ? AND v.period_no = ? AND v.status = 'POSTED'
                  AND a.account_type IN ('REVENUE', 'EXPENSE')
                GROUP BY a.id, a.code, a.name, a.account_type
                ORDER BY a.code
                """, tenantId, period.periodNo());

        List<LineRow> lines = new ArrayList<>();
        BigDecimal debitTotal = FinSupport.ZERO;
        BigDecimal creditTotal = FinSupport.ZERO;
        for (Map<String, Object> row : rows) {
            String type = String.valueOf(row.get("account_type"));
            BigDecimal debit = FinSupport.money((BigDecimal) row.get("period_debit"));
            BigDecimal credit = FinSupport.money((BigDecimal) row.get("period_credit"));
            String summary = "结转" + period.periodNo() + "损益";
            String accountId = String.valueOf(row.get("id"));
            String code = String.valueOf(row.get("code"));
            String name = String.valueOf(row.get("name"));
            if ("REVENUE".equals(type)) {
                BigDecimal net = credit.subtract(debit);
                if (net.signum() == 0) {
                    continue;
                }
                BigDecimal lineDebit = net.signum() > 0 ? net : net.negate();
                BigDecimal lineCredit = net.signum() > 0 ? FinSupport.ZERO : net.negate();
                lines.add(new LineRow(FinSupport.id("vln"), accountId, code, name, summary,
                        lineDebit, lineCredit, null, null, null, null));
                debitTotal = FinSupport.sum(debitTotal, lineDebit);
                creditTotal = FinSupport.sum(creditTotal, lineCredit);
            } else {
                BigDecimal net = debit.subtract(credit);
                if (net.signum() == 0) {
                    continue;
                }
                BigDecimal lineCredit = net.signum() > 0 ? net : net.negate();
                BigDecimal lineDebit = net.signum() > 0 ? FinSupport.ZERO : net.negate();
                lines.add(new LineRow(FinSupport.id("vln"), accountId, code, name, summary,
                        lineDebit, lineCredit, null, null, null, null));
                debitTotal = FinSupport.sum(debitTotal, lineDebit);
                creditTotal = FinSupport.sum(creditTotal, lineCredit);
            }
        }
        if (lines.isEmpty()) {
            return lines;
        }
        BigDecimal difference = debitTotal.subtract(creditTotal);
        if (difference.signum() != 0) {
            FinAccountService.AccountRow profit = profitAccount(tenantId);
            lines.add(new LineRow(FinSupport.id("vln"), profit.id(), profit.code(), profit.name(),
                    "结转本期损益", difference.signum() < 0 ? difference.negate() : FinSupport.ZERO,
                    difference.signum() > 0 ? difference : FinSupport.ZERO,
                    null, null, null, null));
        }
        return lines;
    }

    private FinAccountService.AccountRow profitAccount(String tenantId) {
        return jdbc.query("""
                        SELECT id, tenant_id, code, name, parent_id, level_no, account_type,
                               balance_direction, auxiliary_dims, status, sort_order, created_at
                        FROM fin_account WHERE tenant_id = ? AND code = ?
                        """, (rs, index) -> new FinAccountService.AccountRow(rs.getString("id"),
                        rs.getString("tenant_id"), rs.getString("code"), rs.getString("name"),
                        rs.getString("parent_id"), rs.getInt("level_no"),
                        rs.getString("account_type"), rs.getString("balance_direction"),
                        rs.getString("auxiliary_dims"), rs.getString("status"),
                        rs.getInt("sort_order"), rs.getTimestamp("created_at")),
                tenantId, PROFIT_ACCOUNT_CODE).stream().findFirst()
                .orElseThrow(() -> ApiException.unprocessable("缺少本年利润科目 "
                        + PROFIT_ACCOUNT_CODE + "，无法结转损益"));
    }

    BigDecimal periodProfit(String tenantId, String periodNo) {
        return jdbc.queryForObject("""
                SELECT COALESCE(SUM(l.credit_amount - l.debit_amount), 0)
                FROM fin_voucher_line l
                JOIN fin_voucher v ON v.tenant_id = l.tenant_id AND v.id = l.voucher_id
                JOIN fin_account a ON a.tenant_id = l.tenant_id AND a.id = l.account_id
                WHERE v.tenant_id = ? AND v.period_no = ? AND v.status = 'POSTED'
                  AND a.account_type IN ('REVENUE', 'EXPENSE')
                """, BigDecimal.class, tenantId, periodNo);
    }

    BigDecimal[] trialBalanceTotals(String tenantId, String periodNo) {
        Map<String, Object> totals = jdbc.queryForMap("""
                SELECT COALESCE(SUM(l.debit_amount), 0) AS total_debit,
                       COALESCE(SUM(l.credit_amount), 0) AS total_credit
                FROM fin_voucher_line l
                JOIN fin_voucher v ON v.tenant_id = l.tenant_id AND v.id = l.voucher_id
                WHERE v.tenant_id = ? AND v.period_no = ? AND v.status = 'POSTED'
                """, tenantId, periodNo);
        return new BigDecimal[]{
                FinSupport.money((BigDecimal) totals.get("total_debit")),
                FinSupport.money((BigDecimal) totals.get("total_credit"))};
    }

    private Period toPeriod(FinCalendar.PeriodRow row) {
        return new Period(row.id(), row.year(), row.month(), row.periodNo(),
                row.startDate().toString(), row.endDate().toString(), row.status(),
                FinSupport.iso(row.closedAt()), row.closedBy());
    }
}
