package com.fenglin.cloud.iam;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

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
                        SELECT id, username, password_hash, display_name, status
                        FROM app_user WHERE username = ?
                        """,
                (rs, i) -> new UserRow(rs.getString("id"), rs.getString("username"),
                        rs.getString("password_hash"), rs.getString("display_name"),
                        rs.getString("status")),
                username).stream().findFirst();
    }

    public Optional<UserRow> findUserById(String userId) {
        return jdbc.query("""
                        SELECT id, username, password_hash, display_name, status
                        FROM app_user WHERE id = ?
                        """,
                (rs, i) -> new UserRow(rs.getString("id"), rs.getString("username"),
                        rs.getString("password_hash"), rs.getString("display_name"),
                        rs.getString("status")),
                userId).stream().findFirst();
    }

    public List<Membership> memberships(String userId) {
        return jdbc.query("""
                        SELECT tenant_id, tenant_name, roles
                        FROM tenant_membership WHERE user_id = ? ORDER BY tenant_name
                        """,
                (rs, i) -> new Membership(rs.getString("tenant_id"), rs.getString("tenant_name"),
                        Arrays.stream(rs.getString("roles").split(","))
                                .map(String::trim).filter(s -> !s.isEmpty()).toList()),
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
                        SELECT u.id, u.username, u.password_hash, u.display_name, u.status
                        FROM app_user u
                        JOIN tenant_membership m ON m.user_id = u.id
                        WHERE m.tenant_id = ?
                        ORDER BY u.username
                        """,
                (rs, i) -> new UserRow(rs.getString("id"), rs.getString("username"),
                        rs.getString("password_hash"), rs.getString("display_name"),
                        rs.getString("status")),
                tenantId);
    }

    /**
     * 费用域审批回退候选：租户管理员优先，其次 HR 管理员；排除当前申请人，避免自审批。
     */
    public List<ApproverRow> findApprovers(String tenantId, String excludeUserId) {
        List<Object> params = new java.util.ArrayList<>();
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

    public record UserRow(String id, String username, String passwordHash,
                          String displayName, String status) {
    }

    public record Membership(String tenantId, String tenantName, List<String> roles) {
    }

    public record ApproverRow(String userId, String displayName, String role) {
    }
}
