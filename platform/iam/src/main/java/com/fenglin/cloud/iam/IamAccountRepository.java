package com.fenglin.cloud.iam;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

/**
 * 员工账号绑定数据访问：绑定关系按 tenant_id 隔离，与 HCM 花名册的 employee_id 对应。
 */
@Repository
public class IamAccountRepository {

    private final JdbcTemplate jdbc;

    public IamAccountRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Binding> findBinding(String tenantId, String employeeId) {
        return jdbc.query("""
                        SELECT user_id, tenant_id, employee_id, department_id, position_id, status
                        FROM iam_employee_account WHERE tenant_id = ? AND employee_id = ?
                        """,
                (rs, i) -> new Binding(rs.getString("user_id"), rs.getString("tenant_id"),
                        rs.getString("employee_id"), rs.getString("department_id"),
                        rs.getString("position_id"), rs.getString("status")),
                tenantId, employeeId).stream().findFirst();
    }

    public Optional<Binding> findBindingByUser(String tenantId, String userId) {
        return jdbc.query("""
                        SELECT user_id, tenant_id, employee_id, department_id, position_id, status
                        FROM iam_employee_account WHERE tenant_id = ? AND user_id = ?
                        """,
                (rs, i) -> new Binding(rs.getString("user_id"), rs.getString("tenant_id"),
                        rs.getString("employee_id"), rs.getString("department_id"),
                        rs.getString("position_id"), rs.getString("status")),
                tenantId, userId).stream().findFirst();
    }

    public boolean usernameExists(String username) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM app_user WHERE username = ?", Integer.class, username);
        return count != null && count > 0;
    }

    public String tenantName(String tenantId) {
        return jdbc.query("SELECT tenant_name FROM tenant_membership WHERE tenant_id = ?",
                (rs, i) -> rs.getString("tenant_name"), tenantId).stream().findFirst()
                .orElse(tenantId);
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

    public void insertBinding(String userId, String tenantId, String employeeId,
                              String departmentId, String positionId, String status) {
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("""
                        INSERT INTO iam_employee_account (user_id, tenant_id, employee_id,
                            department_id, position_id, status, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, userId, tenantId, employeeId, departmentId, positionId, status, now, now);
    }

    public int updateUserStatus(String userId, String status) {
        return jdbc.update("UPDATE app_user SET status = ? WHERE id = ?", status, userId);
    }

    public int updateBindingStatus(String userId, String status) {
        return jdbc.update("""
                UPDATE iam_employee_account SET status = ?, updated_at = ? WHERE user_id = ?
                """, status, Timestamp.from(Instant.now()), userId);
    }

    public int updateBindingOrg(String userId, String departmentId, String positionId) {
        return jdbc.update("""
                UPDATE iam_employee_account SET department_id = ?, position_id = ?, updated_at = ?
                WHERE user_id = ?
                """, departmentId, positionId, Timestamp.from(Instant.now()), userId);
    }

    public record Binding(String userId, String tenantId, String employeeId, String departmentId,
                          String positionId, String status) {
    }
}
