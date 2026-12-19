package com.fenglin.cloud.iam;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Repository
public class IamRepository {

    private final JdbcTemplate jdbc;

    public IamRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UserRow> findUser(String username) {
        return jdbc.query("""
                        SELECT id, username, password_hash, display_name, status, token_version,
                               must_change_password
                        FROM app_user WHERE username = ?
                        """,
                (rs, i) -> mapUser(rs), username).stream().findFirst();
    }

    public Optional<UserRow> findUserById(String userId) {
        return jdbc.query("""
                        SELECT id, username, password_hash, display_name, status, token_version,
                               must_change_password
                        FROM app_user WHERE id = ?
                        """,
                (rs, i) -> mapUser(rs), userId).stream().findFirst();
    }

    public List<Membership> memberships(String userId) {
        return jdbc.query("""
                        SELECT tenant_id, tenant_name, roles
                        FROM tenant_membership WHERE user_id = ? ORDER BY tenant_name
                        """,
                (rs, i) -> new Membership(rs.getString("tenant_id"), rs.getString("tenant_name"),
                        splitRoles(rs.getString("roles"))),
                userId);
    }

    public Optional<Membership> membership(String userId, String tenantId) {
        return memberships(userId).stream()
                .filter(m -> m.tenantId().equals(tenantId))
                .findFirst();
    }

    public Set<String> permissions(List<String> roles) {
        Set<String> result = new LinkedHashSet<>();
        for (String role : roles) {
            jdbc.query("SELECT permission FROM role_permission WHERE role = ?",
                    rs -> {
                        result.add(rs.getString("permission"));
                    }, role);
        }
        return result;
    }

    public List<UserRow> usersOfTenant(String tenantId) {
        return jdbc.query("""
                        SELECT u.id, u.username, u.password_hash, u.display_name, u.status,
                               u.token_version, u.must_change_password
                        FROM app_user u
                        JOIN tenant_membership m ON m.user_id = u.id
                        WHERE m.tenant_id = ?
                        ORDER BY u.username
                        """,
                (rs, i) -> mapUser(rs),
                tenantId);
    }

    /**
     * 平台控制台账号列表：按平台角色（含 PLATFORM_ADMIN）过滤，供三员管理页展示。
     */
    public List<PlatformUserRow> platformUsers(String keyword) {
        StringBuilder sql = new StringBuilder("""
                SELECT u.id, u.username, u.display_name, u.status, u.token_version,
                       m.tenant_id, m.roles
                FROM app_user u
                JOIN tenant_membership m ON m.user_id = u.id
                WHERE (m.roles LIKE '%PLATFORM_ADMIN%' OR m.roles LIKE '%SYSTEM_ADMIN%'
                       OR m.roles LIKE '%SECURITY_ADMIN%' OR m.roles LIKE '%SECURITY_AUDITOR%')
                """);
        List<Object> params = new ArrayList<>();
        if (keyword != null && !keyword.isBlank()) {
            sql.append(" AND (LOWER(u.username) LIKE ? OR LOWER(u.display_name) LIKE ?)");
            String like = "%" + keyword.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
        }
        sql.append(" ORDER BY u.username, m.tenant_id");
        return jdbc.query(sql.toString(), (rs, i) -> new PlatformUserRow(rs.getString("id"),
                rs.getString("username"), rs.getString("display_name"), rs.getString("status"),
                rs.getInt("token_version"), rs.getString("tenant_id"),
                splitRoles(rs.getString("roles"))), params.toArray());
    }

    public void insertUser(String id, String username, String passwordHash, String displayName,
                           String status) {
        jdbc.update("""
                INSERT INTO app_user (id, username, password_hash, display_name, status)
                VALUES (?, ?, ?, ?, ?)
                """, id, username, passwordHash, displayName, status);
    }

    public void insertMembership(String userId, String tenantId, String tenantName, String roles) {
        jdbc.update("""
                INSERT INTO tenant_membership (user_id, tenant_id, tenant_name, roles)
                VALUES (?, ?, ?, ?)
                """, userId, tenantId, tenantName, roles);
    }

    public void updateMembershipRoles(String userId, String tenantId, String roles) {
        jdbc.update("""
                UPDATE tenant_membership SET roles = ? WHERE user_id = ? AND tenant_id = ?
                """, roles, userId, tenantId);
    }

    public void updateStatus(String userId, String status) {
        jdbc.update("UPDATE app_user SET status = ? WHERE id = ?", status, userId);
    }

    public void updatePassword(String userId, String passwordHash, boolean mustChangePassword) {
        jdbc.update("""
                UPDATE app_user
                SET password_hash = ?, password_changed_at = ?, must_change_password = ?,
                    token_version = token_version + 1
                WHERE id = ?
                """, passwordHash, Timestamp.from(Instant.now()), mustChangePassword, userId);
    }

    public void bumpTokenVersion(String userId) {
        jdbc.update("UPDATE app_user SET token_version = token_version + 1 WHERE id = ?",
                userId);
    }

    public int tokenVersion(String userId) {
        Integer value = jdbc.queryForObject(
                "SELECT token_version FROM app_user WHERE id = ?", Integer.class, userId);
        return value == null ? 0 : value;
    }

    public String usernameOf(String userId) {
        return jdbc.query("SELECT username FROM app_user WHERE id = ?",
                (rs, i) -> rs.getString("username"), userId).stream().findFirst().orElse(null);
    }

    /**
     * 费用域审批回退候选：租户管理员优先，其次 HR 管理员；排除当前申请人，避免自审批。
     */
    public List<ApproverRow> findApprovers(String tenantId, String excludeUserId) {
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        StringBuilder sql = new StringBuilder("""
                SELECT u.id, u.display_name, m.roles
                FROM app_user u
                JOIN tenant_membership m ON m.user_id = u.id
                WHERE m.tenant_id = ? AND u.status = 'ACTIVE'
                  AND (m.roles LIKE '%TENANT_ADMIN%' OR m.roles LIKE '%HR_ADMIN%')
                """);
        if (excludeUserId != null && !excludeUserId.isBlank()) {
            sql.append(" AND u.id <> ?");
            params.add(excludeUserId);
        }
        sql.append(" ORDER BY CASE WHEN m.roles LIKE '%TENANT_ADMIN%' THEN 0 ELSE 1 END, u.username");
        return jdbc.query(sql.toString(), (rs, i) -> {
            String roles = rs.getString("roles");
            String role = roles != null && roles.contains("TENANT_ADMIN") ? "TENANT_ADMIN"
                    : "HR_ADMIN";
            return new ApproverRow(rs.getString("id"), rs.getString("display_name"), role);
        }, params.toArray());
    }

    private static UserRow mapUser(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new UserRow(rs.getString("id"), rs.getString("username"),
                rs.getString("password_hash"), rs.getString("display_name"),
                rs.getString("status"), rs.getInt("token_version"),
                rs.getBoolean("must_change_password"));
    }

    static List<String> splitRoles(String roles) {
        if (roles == null || roles.isBlank()) {
            return List.of();
        }
        return Arrays.stream(roles.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public record UserRow(String id, String username, String passwordHash,
                          String displayName, String status, int tokenVersion,
                          boolean mustChangePassword) {
    }

    public record Membership(String tenantId, String tenantName, List<String> roles) {
    }

    public record ApproverRow(String userId, String displayName, String role) {
    }

    public record PlatformUserRow(String userId, String username, String displayName, String status,
                                  int tokenVersion, String tenantId, List<String> roles) {
    }
}
