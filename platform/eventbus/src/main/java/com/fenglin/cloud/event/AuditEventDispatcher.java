package com.fenglin.cloud.event;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

/**
 * 审计事件专用投递：扫描 Outbox 中的事件信封，取出内层 payload（与 AuditEvent 同构）
 * 投递审计中心。事件 id 即审计主键，重复投递由审计端幂等吸收。
 */
public class AuditEventDispatcher {

    private static final Logger log = LoggerFactory.getLogger(AuditEventDispatcher.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public AuditEventDispatcher(String baseUrl, ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.restClient = (baseUrl == null || baseUrl.isBlank())
                ? null : RestClient.builder().baseUrl(baseUrl).build();
    }

    public void deliver(OutboxMessage message) throws Exception {
        String body = auditPayload(message.payload());
        if (restClient == null) {
            log.info("[audit] 本地日志适配器投递审计事件 eventId={} tenant={} payload={}",
                    message.id(), message.tenantId(), body);
            return;
        }
        restClient.post()
                .uri("/api/audit/events")
                .header("X-FL-User", "system")
                .header("X-FL-User-Name", "audit-outbox")
                .header("X-FL-Tenant", message.tenantId() == null ? "" : message.tenantId())
                .header("X-FL-Request-Id", message.id())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
    }

    String auditPayload(String envelopeJson) throws Exception {
        JsonNode root = objectMapper.readTree(envelopeJson);
        JsonNode payload = root.path("payload");
        return objectMapper.writeValueAsString(payload.isMissingNode() ? root : payload);
    }
}
