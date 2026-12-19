package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.audit.AuditEvent;
import com.fenglin.cloud.common.security.JwtClaims;
import com.fenglin.cloud.common.security.JwtService;
import com.fenglin.cloud.common.tenant.TenantContext;
import com.fenglin.cloud.iam.mfa.MfaProperties;
import com.fenglin.cloud.iam.mfa.MfaService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class AuthService {

    private static final Set<String> CLIENTS = Set.of("fl-work", "fl-admin");

    private final IamRepository repository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final AuditClient auditClient;
    private final MfaService mfaService;
    private final MfaProperties mfaProperties;

    public AuthService(IamRepository repository, JwtService jwtService,
                       PasswordEncoder passwordEncoder, AuditClient auditClient,
                       MfaService mfaService, MfaProperties mfaProperties) {
        this.repository = repository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.auditClient = auditClient;
        this.mfaService = mfaService;
        this.mfaProperties = mfaProperties;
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
        if (user != null && "PENDING".equals(user.status())) {
            audit(null, user.id(), user.displayName(), clientId, "AUTH_LOGIN", "FAILURE",
                    "账号待激活，需使用一次性激活令牌设置口令", ip);
            throw ApiException.unauthorized("账号待激活，请使用激活令牌完成首次设置");
        }
        boolean authenticated = user != null
                && "ACTIVE".equals(user.status())
                && passwordEncoder.matches(request.password(), user.passwordHash());
        if (!authenticated) {
            audit(null, null, request.username(), clientId, "AUTH_LOGIN", "FAILURE",
                    "用户名或密码错误", ip);
            throw ApiException.unauthorized("用户名或密码错误");
        }

        // 口令通过后才补写操作人，供 RLS 的 app.user_id 会话变量使用（登录前尚无租户上下文）。
        TenantContext.setActor(user.id(), user.displayName(), clientId);

        boolean adminClient = "fl-admin".equals(clientId);
        Set<String> platformRoles = PlatformRoles.platformRoles(allRoles(user.id()));

        if (adminClient) {
            requireSeparationOfDuties(user, platformRoles, clientId, ip);
        }

        // 首次改密（管理员重置/初始口令）优先于 MFA：只签发受限改密令牌。
        if (user.mustChangePassword()) {
            audit(null, user.id(), user.displayName(), clientId, "AUTH_PASSWORD_CHANGE_REQUIRED",
                    "SUCCESS", "登录需先完成首次改密", ip);
            String ticket = jwtService.issuePasswordChange(user.id(), user.displayName(), clientId,
                    mfaProperties.getChallengeTtlSeconds());
            return new IamDtos.LoginResponse(null, mfaProperties.getChallengeTtlSeconds(),
                    new IamDtos.UserView(user.id(), user.username(), user.displayName()),
                    List.of(), false, false, null, true, ticket);
        }

        boolean mfaEnabledForAdmin = adminClient && mfaService.enabled();
        boolean mfaRequired = mfaEnabledForAdmin
                && (mfaProperties.isRequiredForAdmin()
                || (!platformRoles.isEmpty() && mfaProperties.isRequiredForPlatformRoles()));
        if (mfaEnabledForAdmin) {
            MfaService.Status status = mfaService.status(user.id());
            if (status.active()) {
                audit(null, user.id(), user.displayName(), clientId, "MFA_CHALLENGE", "SUCCESS",
                        "管理端登录需完成动态口令校验", ip);
                return challenge(user, clientId, false);
            }
            if (mfaRequired) {
                audit(null, user.id(), user.displayName(), clientId, "MFA_ENROLLMENT_REQUIRED",
                        "SUCCESS", "管理端强制绑定动态口令", ip);
                return challenge(user, clientId, true);
            }
        }

        String enrollmentToken = mfaEnabledForAdmin
                ? jwtService.issueMfaChallenge(user.id(), user.displayName(), clientId,
                mfaProperties.getChallengeTtlSeconds())
                : null;
        return issueAccessToken(user, clientId, ip, enrollmentToken);
    }

    /**
     * MFA 二次认证：挑战令牌只用于换取正式访问令牌，不携带租户与权限。
     */
    public IamDtos.LoginResponse completeMfaLogin(String mfaToken, String code, String ip) {
        if (mfaToken == null || mfaToken.isBlank()) {
            throw ApiException.unauthorized("缺少 MFA 挑战令牌");
        }
        JwtService.MfaChallenge challenge;
        try {
            challenge = jwtService.parseMfaChallenge(mfaToken);
        } catch (Exception ex) {
            throw ApiException.unauthorized("MFA 挑战令牌无效或已过期");
        }
        IamRepository.UserRow user = repository.findUserById(challenge.userId())
                .filter(u -> "ACTIVE".equals(u.status()))
                .orElseThrow(() -> ApiException.unauthorized("账号不可用"));

        // 挑战令牌通过后同样补写操作人：RLS 的 app.user_id 依赖该上下文，
        // 否则 PostgreSQL 下 tenant_membership 查询受策略过滤，平台管理员会被误判为无权限。
        TenantContext.setActor(user.id(), user.displayName(), challenge.clientId());

        if ("fl-admin".equals(challenge.clientId())) {
            requireSeparationOfDuties(user, PlatformRoles.platformRoles(allRoles(user.id())),
                    challenge.clientId(), ip);
        }

        MfaService.Verification verification = mfaService.verify(user.id(), code);
        if (!verification.success()) {
            audit(null, user.id(), user.displayName(), challenge.clientId(), "MFA_VERIFY",
                    "FAILURE", "动态验证码校验失败", ip);
            throw ApiException.unauthorized("动态验证码无效");
        }
        audit(null, user.id(), user.displayName(), challenge.clientId(),
                verification.recovery() ? "MFA_RECOVERY_USED" : "MFA_VERIFY", "SUCCESS",
                verification.recovery() ? "使用恢复码完成二次认证" : "动态口令校验通过", ip);
        return issueAccessToken(user, challenge.clientId(), ip, null);
    }

    /**
     * 首次改密 / 主动改密：使用受限改密令牌，校验旧口令后写入新口令并吊销旧令牌。
     */
    public void changePassword(String ticketToken, String oldPassword, String newPassword,
                               String ip) {
        JwtService.PasswordChangeTicket ticket;
        try {
            ticket = jwtService.parsePasswordChange(ticketToken);
        } catch (Exception ex) {
            throw ApiException.unauthorized("改密令牌无效或已过期");
        }
        IamRepository.UserRow user = repository.findUserById(ticket.userId())
                .filter(u -> "ACTIVE".equals(u.status()))
                .orElseThrow(() -> ApiException.unauthorized("账号不可用"));
        TenantContext.setActor(user.id(), user.displayName(), ticket.clientId());
        if (oldPassword == null || !passwordEncoder.matches(oldPassword, user.passwordHash())) {
            audit(null, user.id(), user.displayName(), ticket.clientId(), "AUTH_PASSWORD_CHANGE",
                    "FAILURE", "旧口令校验失败", ip);
            throw ApiException.unauthorized("原口令不正确");
        }
        PasswordPolicy.validate(user.username(), newPassword);
        if (passwordEncoder.matches(newPassword, user.passwordHash())) {
            throw ApiException.badRequest("新口令不得与当前口令相同");
        }
        repository.updatePassword(user.id(), passwordEncoder.encode(newPassword), false);
        audit(null, user.id(), user.displayName(), ticket.clientId(), "AUTH_PASSWORD_CHANGE",
                "SUCCESS", "首次改密完成，历史令牌已吊销", ip);
    }

    /**
     * 网关调用：校验账号状态与令牌版本，实现停用/改密后的即时吊销。
     */
    public IamDtos.TokenStatusResponse tokenStatus(String userId, Integer tokenVersion) {
        IamRepository.UserRow user = userId == null ? null
                : repository.findUserById(userId).orElse(null);
        if (user == null) {
            return new IamDtos.TokenStatusResponse(false, -1, false, "账号不存在");
        }
        boolean active = "ACTIVE".equals(user.status());
        boolean versionMatched = tokenVersion == null || tokenVersion == user.tokenVersion();
        return new IamDtos.TokenStatusResponse(active && versionMatched, user.tokenVersion(),
                user.mustChangePassword(), active ? null : "账号已停用");
    }

    public IamDtos.SwitchTenantResponse switchTenant(String tenantId, String ip) {
        String userId = TenantContext.userId();
        if (userId == null) {
            throw ApiException.unauthorized("登录态缺失");
        }
        IamRepository.UserRow user = repository.findUserById(userId)
                .filter(u -> "ACTIVE".equals(u.status()))
                .orElseThrow(() -> ApiException.unauthorized("账号不可用"));
        IamRepository.Membership membership = repository.membership(userId, tenantId)
                .orElseThrow(() -> ApiException.forbidden("不属于该租户，禁止切换"));
        Set<String> permissions = repository.permissions(membership.roles());
        String token = jwtService.issue(new JwtClaims(userId, TenantContext.userName(), tenantId,
                TenantContext.clientId(), membership.roles(), List.copyOf(permissions),
                user.tokenVersion()));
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

    private Set<String> allRoles(String userId) {
        Set<String> roles = new LinkedHashSet<>();
        repository.memberships(userId).forEach(m -> roles.addAll(m.roles()));
        return roles;
    }

    /**
     * 三员职责分离：同一账号同时持有授权/策略变更与审计读取权限时拒绝进入管理端。
     */
    private void requireSeparationOfDuties(IamRepository.UserRow user, Set<String> platformRoles,
                                           String clientId, String ip) {
        if (platformRoles.isEmpty()) {
            return;
        }
        Set<String> roles = allRoles(user.id());
        Set<String> permissions = repository.permissions(List.copyOf(roles));
        String violation = PlatformRoles.separationViolation(permissions);
        if (violation != null) {
            audit(null, user.id(), user.displayName(), clientId, "ADMIN_SOD_VIOLATION", "FAILURE",
                    violation, ip);
            throw ApiException.forbidden(violation);
        }
    }

    private IamDtos.LoginResponse challenge(IamRepository.UserRow user, String clientId,
                                            boolean enrollmentRequired) {
        String mfaToken = jwtService.issueMfaChallenge(user.id(), user.displayName(), clientId,
                mfaProperties.getChallengeTtlSeconds());
        return new IamDtos.LoginResponse(null, mfaProperties.getChallengeTtlSeconds(),
                new IamDtos.UserView(user.id(), user.username(), user.displayName()),
                List.of(), true, enrollmentRequired, mfaToken, false, null);
    }

    private IamDtos.LoginResponse issueAccessToken(IamRepository.UserRow user, String clientId,
                                                   String ip, String enrollmentToken) {
        List<IamRepository.Membership> memberships = repository.memberships(user.id());
        Set<String> allRoles = new LinkedHashSet<>();
        memberships.forEach(m -> allRoles.addAll(m.roles()));
        Set<String> adminRoles = new LinkedHashSet<>(PlatformRoles.platformRoles(allRoles));
        if (allRoles.contains(PlatformRoles.PLATFORM_ADMIN)) {
            adminRoles.add(PlatformRoles.PLATFORM_ADMIN);
        }
        if ("fl-admin".equals(clientId) && adminRoles.isEmpty()) {
            audit(null, user.id(), user.displayName(), clientId, "AUTH_LOGIN", "FAILURE",
                    "非平台管理员尝试登录管理端", ip);
            throw ApiException.forbidden("该账号无平台管理员权限");
        }

        List<String> roles = "fl-admin".equals(clientId) ? List.copyOf(adminRoles)
                : List.of();
        Set<String> permissions = roles.isEmpty() ? Set.of()
                : repository.permissions(roles);
        String token = jwtService.issue(new JwtClaims(user.id(), user.displayName(), null,
                clientId, roles, List.copyOf(permissions), user.tokenVersion()));

        List<IamDtos.TenantView> tenants = memberships.stream()
                .filter(m -> !"tnt_platform".equals(m.tenantId()))
                .map(m -> new IamDtos.TenantView(m.tenantId(), m.tenantName(), m.roles()))
                .toList();

        audit(null, user.id(), user.displayName(), clientId, "AUTH_LOGIN", "SUCCESS",
                "登录成功，平台角色=" + roles + "，可访问租户数=" + tenants.size(), ip);
        return new IamDtos.LoginResponse(token, jwtService.ttlSeconds(),
                new IamDtos.UserView(user.id(), user.username(), user.displayName()), tenants,
                false, false, enrollmentToken, false, null);
    }

    private void audit(String tenantId, String actorId, String actorName, String clientId,
                       String action, String result, String detail, String ip) {
        auditClient.record(new AuditEvent(null, tenantId, actorId, actorName, clientId,
                action, "session", null, result, detail, null, ip, Instant.now()));
    }
}
