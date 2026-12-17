package com.fenglin.cloud.common.audit;

import com.fenglin.cloud.common.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.client.RestClient;

/**
 * 审计投递客户端。写入失败不阻断业务，但必须告警（P0 仅记录错误日志）。
 */
public class AuditClient {

    private static final Logger log = LoggerFactory.getLogger(AuditClient.class);

    private final RestClient restClient;

    public AuditClient(String baseUrl) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
    }

    public void record(AuditEvent event) {
        AuditEvent payload = new AuditEvent(
                event.id(),
                event.tenantId() != null ? event.tenantId() : TenantContext.tenantId(),
                event.actorId() != null ? event.actorId() : TenantContext.userId(),
                event.actorName() != null ? event.actorName() : TenantContext.userName(),
                event.clientId() != null ? event.clientId() : TenantContext.clientId(),
                event.action(), event.objectType(), event.objectId(), event.result(), event.detail(),
                event.requestId() != null ? event.requestId() : TenantContext.requestId(),
                event.ip(), event.occurredAt());
        try {
            restClient.post()
                    .uri("/api/audit/events")
                    .header("X-FL-User", "system")
                    .header("X-FL-User-Name", "audit-client")
                    .header("X-FL-Tenant", payload.tenantId() == null ? "" : payload.tenantId())
                    .header("X-FL-Request-Id", payload.requestId() == null ? "" : payload.requestId())
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.error("audit delivery failed: action={}, requestId={}",
                    payload.action(), payload.requestId(), ex);
        }
    }
}
