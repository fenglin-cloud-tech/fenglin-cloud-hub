package com.fenglin.cloud.mom;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/**
 * 制造域单号序列：按租户 + 前缀维护递增序号，输出形如 {@code BOM-2026-0001}。
 *
 * <p>并发安全：先 {@code INSERT ... ON CONFLICT DO NOTHING} 保证序列行存在，再
 * {@code SELECT ... FOR UPDATE} 锁定本租户本前缀的一行并原子递增。原实现
 * 「先 SELECT 再 UPDATE」在并发下会读到同一个值（压测中 MRP 批次号/计划订单号撞号 500）。
 * 序列行在调用方事务内更新，事务回滚则号段一并回滚。</p>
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
        jdbc.update("""
                INSERT INTO mom_code_sequence (tenant_id, prefix, next_value) VALUES (?, ?, 1)
                ON CONFLICT DO NOTHING
                """, tenantId, prefix);
        Integer current = jdbc.queryForObject("""
                SELECT next_value FROM mom_code_sequence
                WHERE tenant_id = ? AND prefix = ? FOR UPDATE
                """, Integer.class, tenantId, prefix);
        int value = current == null ? 1 : current;
        jdbc.update("UPDATE mom_code_sequence SET next_value = ? WHERE tenant_id = ? AND prefix = ?",
                value + 1, tenantId, prefix);
        return prefix + "-" + LocalDate.now().format(YEAR) + "-"
                + String.format("%04d", value);
    }
}
