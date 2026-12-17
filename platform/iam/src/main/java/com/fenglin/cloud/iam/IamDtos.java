package com.fenglin.cloud.iam;

import java.util.List;

public final class IamDtos {

    private IamDtos() {
    }

    public record LoginRequest(String username, String password, String clientId) {
    }

    public record SwitchTenantRequest(String tenantId) {
    }

    public record UserView(String id, String username, String displayName) {
    }

    public record TenantView(String tenantId, String tenantName, List<String> roles) {
    }

    public record LoginResponse(String token, long expiresIn, UserView user, List<TenantView> tenants) {
    }

    public record SwitchTenantResponse(String token, long expiresIn, String tenantId,
                                       List<String> roles, List<String> permissions) {
    }

    public record MeResponse(UserView user, String tenantId, String clientId,
                             List<String> roles, List<String> permissions) {
    }

    public record UserListItem(String id, String username, String displayName,
                               String status, List<String> roles) {
    }
}
