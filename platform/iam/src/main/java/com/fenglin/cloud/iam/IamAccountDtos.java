package com.fenglin.cloud.iam;

/**
 * 内部账号开通契约：仅由 HCM 等服务在服务端调用，不通过用户端网关暴露。
 */
public final class IamAccountDtos {

    private IamAccountDtos() {
    }

    public record ProvisionRequest(String tenantId, String username, String displayName,
                                   String employeeId, String departmentId, String positionId) {
    }

    public record AccountResponse(String userId, String username, String status, String employeeId) {
    }

    public record DisableRequest(String reason) {
    }

    public record OrgRequest(String departmentId, String positionId) {
    }
}
