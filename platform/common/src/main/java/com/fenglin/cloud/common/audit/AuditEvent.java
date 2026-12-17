package com.fenglin.cloud.common.audit;

import java.time.Instant;

/**
 * 审计事件（P0 直连审计服务；P1 改为 Outbox + Kafka，见 README 待办）。
 */
public record AuditEvent(
        String id,
        String tenantId,
        String actorId,
        String actorName,
        String clientId,
        String action,
        String objectType,
        String objectId,
        String result,
        String detail,
        String requestId,
        String ip,
        Instant occurredAt) {

    public static AuditEvent of(String action, String objectType, String objectId,
                                String result, String detail) {
        return new AuditEvent(null, null, null, null, null, action, objectType, objectId,
                result, detail, null, null, Instant.now());
    }
}
