package com.fenglin.cloud.event;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Timestamp;
import java.time.Instant;

/**
 * 消费幂等存储：按 (consumer, event_id) 去重，重复投递直接跳过。
 */
public class ProcessedEventStore {

    private final JdbcTemplate jdbc;

    public ProcessedEventStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean exists(String consumer, String eventId) {
        Long count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM consumed_event WHERE consumer = ? AND event_id = ?
                """, Long.class, consumer, eventId);
        return count != null && count > 0;
    }

    public void mark(String consumer, String eventId) {
        try {
            jdbc.update("""
                    INSERT INTO consumed_event (consumer, event_id, processed_at) VALUES (?, ?, ?)
                    """, consumer, eventId, Timestamp.from(Instant.now()));
        } catch (DuplicateKeyException ignored) {
            // 并发消费同一事件时由主键兜底，视为已处理。
        }
    }
}
