package com.fenglin.cloud.audit;

import com.fenglin.cloud.common.api.ApiResponse;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.security.RequirePermission;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
public class AuditController {

    private final JdbcTemplate jdbc;

    public AuditController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostMapping("/api/audit/events")
    public ApiResponse<Map<String, String>> ingest(@RequestBody AuditEvent event) {
        String id = event.id() == null || event.id().isBlank()
                ? "evt_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20)
                : event.id();
        Instant occurredAt = event.occurredAt() == null ? Instant.now() : event.occurredAt();
        try {
            jdbc.update("""
                            INSERT INTO audit_event (id, tenant_id, actor_id, actor_name, client_id,
                                action, object_type, object_id, result, detail, request_id, ip, occurred_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                    id, event.tenantId(), event.actorId(), event.actorName(), event.clientId(),
                    event.action(), event.objectType(), event.objectId(), event.result(),
                    event.detail(), event.requestId(), event.ip(), Timestamp.from(occurredAt));
        } catch (DuplicateKeyException duplicate) {
            // Outbox 重试会重复投递同一事件 id，主键幂等吸收。
            return ApiResponse.ok(Map.of("id", id, "duplicate", "true"));
        }
        return ApiResponse.ok(Map.of("id", id));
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
