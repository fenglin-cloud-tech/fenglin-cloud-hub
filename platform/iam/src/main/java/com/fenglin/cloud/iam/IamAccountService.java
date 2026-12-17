package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * 员工账号生命周期：HCM 入职时开通账号并绑定 employee_id，离职停用，调岗同步组织归属。
 * 新账号初始状态为 PENDING，需通过后续激活流程设置口令后才能登录。
 */
@Service
public class IamAccountService {

    static final String STATUS_PENDING = "PENDING";
    static final String STATUS_ACTIVE = "ACTIVE";
    static final String STATUS_DISABLED = "DISABLED";

    private final IamAccountRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final AuditClient auditClient;

    public IamAccountService(IamAccountRepository repository, PasswordEncoder passwordEncoder,
                             AuditClient auditClient) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.auditClient = auditClient;
    }

    @Transactional
    public IamAccountDtos.AccountResponse provision(IamAccountDtos.ProvisionRequest request) {
        String tenantId = requireTenant();
        if (request == null) {
            throw ApiException.badRequest("请求体不能为空");
        }
        String bodyTenant = trim(request.tenantId());
        if (bodyTenant != null && !bodyTenant.equals(tenantId)) {
            throw ApiException.badRequest("请求租户与身份上下文不一致");
        }
        String employeeId = requireText(request.employeeId(), "employeeId");
        String displayName = requireText(request.displayName(), "displayName");
        if (repository.findBinding(tenantId, employeeId).isPresent()) {
            throw new ApiException("FL100409", "该员工已绑定 IAM 账号", HttpStatus.CONFLICT);
        }

        String username = uniqueUsername(request.username());
        String userId = "usr_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        repository.insertUser(userId, username,
                passwordEncoder.encode(UUID.randomUUID().toString()), clip(displayName, 64),
                STATUS_PENDING);
        repository.insertMembership(userId, tenantId, repository.tenantName(tenantId), "EMPLOYEE");
        repository.insertBinding(userId, tenantId, employeeId, trim(request.departmentId()),
                trim(request.positionId()), STATUS_ACTIVE);
        audit(tenantId, "IAM_ACCOUNT_PROVISION", userId,
                "为员工 " + employeeId + " 开通账号 " + username + "（待激活）");
        return new IamAccountDtos.AccountResponse(userId, username, STATUS_PENDING,
                employeeId);
    }

    @Transactional
    public IamAccountDtos.AccountResponse disable(String userId, String reason) {
        String tenantId = requireTenant();
        IamAccountRepository.Binding binding = repository.findBindingByUser(tenantId, userId)
                .orElseThrow(() -> ApiException.notFound("员工账号绑定不存在：" + userId));
        repository.updateUserStatus(userId, STATUS_DISABLED);
        repository.updateBindingStatus(userId, STATUS_DISABLED);
        audit(tenantId, "IAM_ACCOUNT_DISABLE", userId,
                "停用员工账号，原因=" + (reason == null || reason.isBlank() ? "未填写" : reason.trim()));
        return new IamAccountDtos.AccountResponse(userId, null, STATUS_DISABLED,
                binding.employeeId());
    }

    @Transactional
    public IamAccountDtos.AccountResponse updateOrg(String userId, IamAccountDtos.OrgRequest request) {
        String tenantId = requireTenant();
        IamAccountRepository.Binding binding = repository.findBindingByUser(tenantId, userId)
                .orElseThrow(() -> ApiException.notFound("员工账号绑定不存在：" + userId));
        String departmentId = request == null ? null : trim(request.departmentId());
        String positionId = request == null ? null : trim(request.positionId());
        repository.updateBindingOrg(userId, departmentId, positionId);
        audit(tenantId, "IAM_ACCOUNT_ORG_UPDATE", userId,
                "同步员工账号组织归属，部门=" + departmentId + "，岗位=" + positionId);
        return new IamAccountDtos.AccountResponse(userId, null, binding.status(),
                binding.employeeId());
    }

    private String uniqueUsername(String seed) {
        String base = seed == null ? "" : seed.trim().toLowerCase()
                .replaceAll("[^a-z0-9._-]", "");
        if (base.isBlank()) {
            base = "user";
        }
        base = clip(base, 40);
        String candidate = base;
        int suffix = 1;
        while (repository.usernameExists(candidate)) {
            suffix++;
            candidate = clip(base, 36) + suffix;
        }
        return candidate;
    }

    private String requireTenant() {
        String tenantId = TenantContext.tenantId();
        if (tenantId == null || tenantId.isBlank()) {
            throw ApiException.unauthorized("缺少租户上下文，内部账号接口只允许服务间调用");
        }
        return tenantId;
    }

    private static String requireText(String value, String field) {
        String trimmed = trim(value);
        if (trimmed == null) {
            throw ApiException.badRequest(field + " 不能为空");
        }
        return trimmed;
    }

    private static String trim(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String clip(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }

    private void audit(String tenantId, String action, String objectId, String detail) {
        auditClient.record(new AuditEvent(null, tenantId, TenantContext.userId(),
                TenantContext.userName(), TenantContext.clientId(), action, "iam_employee_account",
                objectId, "SUCCESS", detail, null, null, Instant.now()));
    }
}
