package com.fenglin.cloud.common.security;

import java.util.List;

/**
 * 访问令牌中的身份与授权快照。
 * tenantId 可为空（未选择租户的登录态）。
 */
public record JwtClaims(
        String userId,
        String userName,
        String tenantId,
        String clientId,
        List<String> roles,
        List<String> permissions) {
}
