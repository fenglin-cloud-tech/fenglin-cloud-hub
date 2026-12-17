package com.fenglin.cloud.expense;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.tenant.TenantContext;
import com.fenglin.cloud.event.DomainEventPublisher;
import com.fenglin.cloud.event.EventEnvelope;
import com.fenglin.cloud.event.IdempotentEventHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 费用域事件消费：接收工作台审批结果事件，更新报销单状态并发布报销审批事件。
 * 按事件 ID 幂等，重复投递不会重复改状态或重复写审计。
 */
@Service
public class ExpenseEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(ExpenseEventConsumer.class);

    static final String CONSUMER = "expense-report-status";
    static final String TODO_RESOLVED = "fl.workbench.todo.resolved";
    static final String REPORT_APPROVED = "fl.expense.report.approved";
    static final String REPORT_REJECTED = "fl.expense.report.rejected";

    private final JdbcTemplate jdbc;
    private final IdempotentEventHandler idempotentEventHandler;
    private final DomainEventPublisher eventPublisher;
    private final AuditClient auditClient;
    private final ObjectMapper objectMapper;

    public ExpenseEventConsumer(JdbcTemplate jdbc, IdempotentEventHandler idempotentEventHandler,
                                DomainEventPublisher eventPublisher, AuditClient auditClient,
                                ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.idempotentEventHandler = idempotentEventHandler;
        this.eventPublisher = eventPublisher;
        this.auditClient = auditClient;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public Map<String, Object> ingest(String body, String topic) {
        EventEnvelope envelope;
        try {
            envelope = objectMapper.readValue(body, EventEnvelope.class);
        } catch (Exception ex) {
            throw ApiException.badRequest("事件信封解析失败");
        }
        String tenantId = TenantContext.requireTenantId();
        if (envelope.tenantId() != null && !envelope.tenantId().isBlank()
                && !tenantId.equals(envelope.tenantId())) {
            throw ApiException.badRequest("事件租户与请求租户不一致");
        }

        String eventType = envelope.eventType() == null || envelope.eventType().isBlank()
                ? topic : envelope.eventType();
        boolean handled = false;
        if (TODO_RESOLVED.equals(eventType)) {
            handled = idempotentEventHandler.handle(CONSUMER, envelope, Map.class,
                    this::onTodoResolved);
        } else {
            log.debug("忽略费用域不关心的事件：{}", eventType);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("eventId", envelope.eventId());
        result.put("eventType", eventType);
        result.put("handled", handled);
        result.put("duplicated", !handled);
        return result;
    }

    private void onTodoResolved(Map<String, Object> payload) {
        String tenantId = TenantContext.requireTenantId();
        String reportId = text(payload.get("reportId"));
        if (reportId.isBlank()) {
            return;
        }
        String action = text(payload.get("action"));
        boolean approve = "APPROVED".equals(action);
        String status = approve ? "APPROVED" : "REJECTED";
        String operator = text(payload.get("operator"));
        String comment = text(payload.get("comment"));

        List<Map<String, Object>> rows = jdbc.queryForList("""
                        SELECT report_no, applicant, amount, currency, category, status
                        FROM expense_report WHERE tenant_id = ? AND id = ?
                        """, tenantId, reportId);
        if (rows.isEmpty()) {
            log.warn("审批事件对应的报销单不存在：tenant={} reportId={}", tenantId, reportId);
            return;
        }
        Map<String, Object> report = rows.get(0);
        if (!"PENDING".equals(String.valueOf(report.get("status")))) {
            return;
        }

        int updated = jdbc.update("""
                        UPDATE expense_report SET status = ?
                        WHERE tenant_id = ? AND id = ? AND status = 'PENDING'
                        """, status, tenantId, reportId);
        if (updated == 0) {
            return;
        }

        String reportNo = String.valueOf(report.get("report_no"));
        String applicant = String.valueOf(report.get("applicant"));
        Object amount = report.get("amount");
        String currency = String.valueOf(report.get("currency"));
        String category = String.valueOf(report.get("category"));
        Instant now = Instant.now();

        auditClient.record(new AuditEvent(null, tenantId, TenantContext.userId(), operator,
                TenantContext.clientId(),
                approve ? "EXPENSE_REPORT_APPROVED" : "EXPENSE_REPORT_REJECTED",
                "expense_report", reportId, "SUCCESS",
                "工作台审批" + (approve ? "通过" : "驳回") + "报销单 " + reportNo
                        + (comment.isBlank() ? "" : "，意见：" + comment),
                null, null, now));

        Map<String, Object> event = new LinkedHashMap<>();
        event.put("reportId", reportId);
        event.put("reportNo", reportNo);
        event.put("tenantId", tenantId);
        event.put("applicant", applicant);
        event.put("amount", amount instanceof BigDecimal decimal ? decimal : amount);
        event.put("currency", currency);
        event.put("category", category);
        event.put("status", status);
        event.put("operator", operator);
        event.put("comment", comment);
        event.put("resolvedAt", now.toString());
        eventPublisher.publish(approve ? REPORT_APPROVED : REPORT_REJECTED,
                approve ? REPORT_APPROVED : REPORT_REJECTED, event);
    }

    private static String text(Object value) {
        return value == null ? "" : String.valueOf(value);
    }
}
