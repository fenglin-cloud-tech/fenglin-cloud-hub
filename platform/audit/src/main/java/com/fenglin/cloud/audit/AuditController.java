package com.fenglin.cloud.audit;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.api.ApiResponse;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.security.RequirePermission;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
public class AuditController {

    private static final String CSV_HEADER = "id,tenantId,actorId,actorName,clientId,action,"
            + "objectType,objectId,result,detail,requestId,ip,occurredAt,chainSeq,prevHash,recordHash";

    private final JdbcTemplate jdbc;
    private final AuditIngestService ingestService;
    private final AuditQueryService queryService;
    private final AuditChainVerifier chainVerifier;

    public AuditController(JdbcTemplate jdbc, AuditIngestService ingestService,
                           AuditQueryService queryService, AuditChainVerifier chainVerifier) {
        this.jdbc = jdbc;
        this.ingestService = ingestService;
        this.queryService = queryService;
        this.chainVerifier = chainVerifier;
    }

    @PostMapping("/api/audit/events")
    public ApiResponse<Map<String, String>> ingest(@RequestBody AuditEvent event) {
        AuditIngestService.IngestOutcome outcome = ingestService.ingest(event);
        return outcome.duplicate()
                ? ApiResponse.ok(Map.of("id", outcome.id(), "duplicate", "true"))
                : ApiResponse.ok(Map.of("id", outcome.id()));
    }

    @GetMapping("/api/audit/events")
    @RequirePermission({"audit.read", "admin.audit.read"})
    public ApiResponse<List<AuditRow>> list(@RequestParam(defaultValue = "50") int limit) {
        int size = Math.max(1, Math.min(limit, 200));
        List<AuditRow> rows;
        if (TenantContext.isPlatformAdmin()) {
            rows = jdbc.query("""
                            SELECT * FROM audit_event ORDER BY occurred_at DESC LIMIT ?
                            """,
                    (rs, i) -> map(rs), size);
        } else {
            rows = jdbc.query("""
                            SELECT * FROM audit_event WHERE tenant_id = ?
                            ORDER BY occurred_at DESC LIMIT ?
                            """,
                    (rs, i) -> map(rs), TenantContext.tenantId(), size);
        }
        return ApiResponse.ok(rows);
    }

    /**
     * 管理端审计检索：租户用户强制限定本租户；平台管理员可按参数跨租户检索。
     */
    @GetMapping("/api/audit/search")
    @RequirePermission({"audit.read", "admin.audit.read"})
    public ApiResponse<AuditQueryService.AuditPage> search(
            @RequestParam(required = false) String tenantId,
            @RequestParam(required = false) String actor,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String objectType,
            @RequestParam(required = false) String objectId,
            @RequestParam(required = false) String result,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int size) {
        AuditQueryService.Filter filter = new AuditQueryService.Filter(
                scopedTenant(tenantId), actor, action, objectType, objectId, result, keyword,
                parseInstant(from, "from"), parseInstant(to, "to"));
        return ApiResponse.ok(queryService.search(filter, page, size));
    }

    /**
     * 管理端审计导出（CSV，UTF-8 BOM，便于 Excel 直接打开）。导出行为本身应可追溯，
     * 由网关访问日志与操作审计共同留痕。
     */
    @GetMapping("/api/audit/export")
    @RequirePermission({"audit.read", "admin.audit.read"})
    public ResponseEntity<byte[]> export(
            @RequestParam(required = false) String tenantId,
            @RequestParam(required = false) String actor,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String objectType,
            @RequestParam(required = false) String objectId,
            @RequestParam(required = false) String result,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        AuditQueryService.Filter filter = new AuditQueryService.Filter(
                scopedTenant(tenantId), actor, action, objectType, objectId, result, keyword,
                parseInstant(from, "from"), parseInstant(to, "to"));
        List<AuditQueryService.AuditRecord> rows = queryService.export(filter);
        StringBuilder csv = new StringBuilder("\uFEFF").append(CSV_HEADER).append("\r\n");
        for (AuditQueryService.AuditRecord row : rows) {
            csv.append(csvRow(row)).append("\r\n");
        }
        String filename = "audit-export-" + Instant.now().toString().replace(":", "-") + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .header("X-FL-Audit-Rows", Integer.toString(rows.size()))
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    /**
     * 哈希链校验：不传 tenantId 时，平台管理员校验全部作用域；租户用户只能校验本租户。
     */
    @GetMapping("/api/audit/chain/verify")
    @RequirePermission({"audit.read", "admin.audit.read"})
    public ApiResponse<List<AuditChainVerifier.ChainReport>> verify(
            @RequestParam(required = false) String tenantId) {
        boolean platformAdmin = TenantContext.isPlatformAdmin();
        if (!platformAdmin) {
            String scope = AuditHashChain.scopeOf(TenantContext.tenantId());
            return ApiResponse.ok(List.of(chainVerifier.verify(scope)));
        }
        if (tenantId != null && !tenantId.isBlank()) {
            return ApiResponse.ok(List.of(chainVerifier.verify(AuditHashChain.scopeOf(tenantId))));
        }
        return ApiResponse.ok(chainVerifier.verifyAll());
    }

    @GetMapping("/api/audit/summary")
    @RequirePermission({"audit.read", "admin.audit.read"})
    public ApiResponse<Summary> summary() {
        boolean all = TenantContext.isPlatformAdmin();
        String where = all ? "" : " WHERE tenant_id = ?";
        Object[] args = all ? new Object[]{} : new Object[]{TenantContext.tenantId()};
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM audit_event" + where, Long.class, args);
        Long failures = jdbc.queryForObject(
                "SELECT COUNT(*) FROM audit_event" + where + (where.isEmpty() ? " WHERE " : " AND ")
                        + "result = 'FAILURE'", Long.class, args);
        return ApiResponse.ok(new Summary(total == null ? 0 : total,
                failures == null ? 0 : failures));
    }

    private static String scopedTenant(String requestedTenant) {
        if (TenantContext.isPlatformAdmin()) {
            return requestedTenant;
        }
        return TenantContext.tenantId();
    }

    private static Instant parseInstant(String value, String field) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Instant.parse(value.trim());
        } catch (DateTimeParseException ex) {
            throw ApiException.badRequest(field + " 需为 ISO-8601 时间（如 2026-01-01T00:00:00Z）");
        }
    }

    private static String csvRow(AuditQueryService.AuditRecord row) {
        List<String> values = new ArrayList<>(16);
        values.add(row.id());
        values.add(row.tenantId());
        values.add(row.actorId());
        values.add(row.actorName());
        values.add(row.clientId());
        values.add(row.action());
        values.add(row.objectType());
        values.add(row.objectId());
        values.add(row.result());
        values.add(row.detail());
        values.add(row.requestId());
        values.add(row.ip());
        values.add(row.occurredAt());
        values.add(row.chainSeq() == null ? "" : Long.toString(row.chainSeq()));
        values.add(row.prevHash());
        values.add(row.recordHash());
        List<String> escaped = new ArrayList<>(values.size());
        for (String value : values) {
            escaped.add(escape(value));
        }
        return String.join(",", escaped);
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        String sanitized = value.replace("\r", " ").replace("\n", " ");
        return '"' + sanitized.replace("\"", "\"\"") + '"';
    }

    private static AuditRow map(java.sql.ResultSet rs) throws java.sql.SQLException {
        Timestamp ts = rs.getTimestamp("occurred_at");
        return new AuditRow(rs.getString("id"), rs.getString("tenant_id"),
                rs.getString("actor_name"), rs.getString("client_id"), rs.getString("action"),
                rs.getString("object_type"), rs.getString("object_id"), rs.getString("result"),
                rs.getString("detail"), rs.getString("request_id"), rs.getString("ip"),
                ts == null ? null : ts.toInstant().toString());
    }

    public record AuditRow(String id, String tenantId, String actorName, String clientId,
                           String action, String objectType, String objectId, String result,
                           String detail, String requestId, String ip, String occurredAt) {
    }

    public record Summary(long total, long failures) {
    }
}
