package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.security.JwtClaims;
import com.fenglin.cloud.common.security.JwtService;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Service
public class AuthService {

    private static final Set<String> CLIENTS = Set.of("fl-work", "fl-admin");

    private final IamRepository repository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final AuditClient auditClient;

    public AuthService(IamRepository repository, JwtService jwtService,
                       PasswordEncoder passwordEncoder, AuditClient auditClient) {
        this.repository = repository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.auditClient = auditClient;
    }

    public IamDtos.LoginResponse login(IamDtos.LoginRequest request, String ip) {
        String clientId = (request.clientId() == null || request.clientId().isBlank())
                ? "fl-work" : request.clientId();
        if (!CLIENTS.contains(clientId)) {
            throw ApiException.badRequest("不支持的客户端标识：" + clientId);
        }
        if (request.username() == null || request.password() == null) {
            throw ApiException.badRequest("用户名与密码不能为空");
        }

        IamRepository.UserRow user = repository.findUser(request.username().trim()).orElse(null);
        boolean authenticated = user != null
                && "ACTIVE".equals(user.status())
                && passwordEncoder.matches(request.password(), user.passwordHash());
        if (!authenticated) {
            audit(null, null, request.username(), clientId, "AUTH_LOGIN", "FAILURE",
                    "用户名或密码错误", ip);
            throw ApiException.unauthorized("用户名或密码错误");
        }

        List<IamRepository.Membership> memberships = repository.memberships(user.id());
        boolean platformAdmin = memberships.stream()
                .anyMatch(m -> m.roles().contains("PLATFORM_ADMIN"));
        if ("fl-admin".equals(clientId) && !platformAdmin) {
            audit(null, user.id(), user.displayName(), clientId, "AUTH_LOGIN", "FAILURE",
                    "非平台管理员尝试登录管理端", ip);
            throw ApiException.forbidden("该账号无平台管理员权限");
        }

        List<String> roles = platformAdmin ? List.of("PLATFORM_ADMIN") : List.of();
        Set<String> permissions = platformAdmin
                ? repository.permissions(roles) : Set.of();
        String token = jwtService.issue(new JwtClaims(user.id(), user.displayName(), null,
                clientId, roles, List.copyOf(permissions)));

        List<IamDtos.TenantView> tenants = memberships.stream()
                .filter(m -> !"tnt_platform".equals(m.tenantId()))
                .map(m -> new IamDtos.TenantView(m.tenantId(), m.tenantName(), m.roles()))
                .toList();

        audit(null, user.id(), user.displayName(), clientId, "AUTH_LOGIN", "SUCCESS",
                "登录成功，可访问租户数=" + tenants.size(), ip);
        return new IamDtos.LoginResponse(token, jwtService.ttlSeconds(),
                new IamDtos.UserView(user.id(), user.username(), user.displayName()), tenants);
    }

    public IamDtos.SwitchTenantResponse switchTenant(String tenantId, String ip) {
        String userId = TenantContext.userId();
        if (userId == null) {
            throw ApiException.unauthorized("登录态缺失");
        }
        IamRepository.Membership membership = repository.membership(userId, tenantId)
                .orElseThrow(() -> ApiException.forbidden("不属于该租户，禁止切换"));
        Set<String> permissions = repository.permissions(membership.roles());
        String token = jwtService.issue(new JwtClaims(userId, TenantContext.userName(), tenantId,
                TenantContext.clientId(), membership.roles(), List.copyOf(permissions)));
        audit(tenantId, userId, TenantContext.userName(), TenantContext.clientId(),
                "AUTH_SWITCH_TENANT", "SUCCESS", "切换到租户 " + tenantId, ip);
        return new IamDtos.SwitchTenantResponse(token, jwtService.ttlSeconds(), tenantId,
                membership.roles(), List.copyOf(permissions));
    }

    public IamDtos.MeResponse me() {
        if (TenantContext.userId() == null) {
            throw ApiException.unauthorized("登录态缺失");
        }
        return new IamDtos.MeResponse(
                new IamDtos.UserView(TenantContext.userId(), "", TenantContext.userName()),
                TenantContext.tenantId(), TenantContext.clientId(),
                List.copyOf(TenantContext.roles()), List.copyOf(TenantContext.permissions()));
    }

    public List<IamDtos.UserListItem> usersOfCurrentTenant() {
        String tenantId = TenantContext.tenantId();
        if (tenantId == null || tenantId.isBlank()) {
            throw ApiException.unauthorized("尚未选择租户，请先完成租户选择");
        }
        return repository.usersOfTenant(tenantId).stream()
                .map(u -> new IamDtos.UserListItem(u.id(), u.username(), u.displayName(),
                        u.status(), repository.memberships(u.id()).stream()
                        .filter(m -> m.tenantId().equals(tenantId))
                        .findFirst().map(IamRepository.Membership::roles).orElse(List.of())))
                .toList();
    }

    private void audit(String tenantId, String actorId, String actorName, String clientId,
                       String action, String result, String detail, String ip) {
        auditClient.record(new AuditEvent(null, tenantId, actorId, actorName, clientId,
                action, "session", null, result, detail, null, ip, Instant.now()));
    }
}
