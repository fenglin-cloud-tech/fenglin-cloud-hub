package com.fenglin.cloud.mom;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/**
 * 制造域单号序列：按租户 + 前缀维护递增序号，输出形如 {@code BOM-2026-0001}。
 * 序列行在调用方事务内更新，保证同一租户内单号不重复。
 */
@Component
class MomSequence {

    private static final DateTimeFormatter YEAR = DateTimeFormatter.ofPattern("yyyy");

    private final JdbcTemplate jdbc;

    MomSequence(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    String next(String tenantId, String prefix) {
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM mom_code_sequence WHERE tenant_id = ? AND prefix = ?",
                Integer.class, tenantId, prefix);
        int current;
        if (existing == null || existing == 0) {
            try {
                jdbc.update("INSERT INTO mom_code_sequence (tenant_id, prefix, next_value)"
                        + " VALUES (?, ?, ?)", tenantId, prefix, 2);
                current = 1;
            } catch (DuplicateKeyException ex) {
                current = bump(tenantId, prefix);
            }
        } else {
            current = bump(tenantId, prefix);
        }
        return prefix + "-" + LocalDate.now().format(YEAR) + "-"
                + String.format("%04d", current);
    }

    private int bump(String tenantId, String prefix) {
        Integer current = jdbc.queryForObject(
                "SELECT next_value FROM mom_code_sequence WHERE tenant_id = ? AND prefix = ?",
                Integer.class, tenantId, prefix);
        int value = current == null ? 1 : current;
        jdbc.update("UPDATE mom_code_sequence SET next_value = ? WHERE tenant_id = ? AND prefix = ?",
                value + 1, tenantId, prefix);
        return value;
    }
}
