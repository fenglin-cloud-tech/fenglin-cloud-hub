package com.fenglin.cloud.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * 本地事务性 Outbox 存储：业务写入与事件写入同库同事务，
 * 提交后由 OutboxRelay 投递，失败按指数退避重试并保留重放能力。
 */
public class OutboxStore {

    private static final String INSERT = """
            INSERT INTO outbox_event (id, topic, event_type, tenant_id, payload, status,
                attempts, next_attempt_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'PENDING', 0, ?, ?, ?)
            """;

    private static final String SELECT_COLUMNS = """
            id, topic, event_type, tenant_id, payload, attempts, created_at
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final int maxAttempts;
    private final Duration baseBackoff;
    private final Clock clock;

    public OutboxStore(JdbcTemplate jdbc, ObjectMapper objectMapper,
                       ApplicationEventPublisher eventPublisher, int maxAttempts,
                       Duration baseBackoff) {
        this(jdbc, objectMapper, eventPublisher, maxAttempts, baseBackoff, Clock.systemUTC());
    }

    public OutboxStore(JdbcTemplate jdbc, ObjectMapper objectMapper,
                       ApplicationEventPublisher eventPublisher, int maxAttempts,
                       Duration baseBackoff, Clock clock) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.eventPublisher = eventPublisher;
        this.maxAttempts = maxAttempts;
        this.baseBackoff = baseBackoff;
        this.clock = clock;
    }

    public void append(String topic, EventEnvelope envelope) {
        Instant now = Instant.now(clock);
        jdbc.update(INSERT,
                envelope.eventId(), topic, envelope.eventType(), envelope.tenantId(),
                toJson(envelope), Timestamp.from(now), Timestamp.from(now), Timestamp.from(now));
        eventPublisher.publishEvent(new OutboxAppendedEvent(envelope.eventId(), topic));
    }

    /**
     * 抢占一批待投递消息：先按时间取出候选，再逐条条件更新为 SENDING，
     * 多实例部署时同一行只会被一个实例投递。
     */
    public List<OutboxMessage> claim(int batchSize) {
        Instant now = Instant.now(clock);
        List<OutboxMessage> candidates = jdbc.query("""
                        SELECT %s FROM outbox_event
                        WHERE status = 'PENDING' AND next_attempt_at <= ?
                        ORDER BY created_at, id LIMIT ?
                        """.formatted(SELECT_COLUMNS),
                (rs, i) -> map(rs), Timestamp.from(now), batchSize);
        List<OutboxMessage> claimed = new ArrayList<>(candidates.size());
        for (OutboxMessage candidate : candidates) {
            int updated = jdbc.update("""
                    UPDATE outbox_event SET status = 'SENDING', updated_at = ?
                    WHERE id = ? AND status = 'PENDING'
                    """, Timestamp.from(now), candidate.id());
            if (updated == 1) {
                claimed.add(candidate);
            }
        }
        return claimed;
    }

    public Optional<OutboxMessage> findPending(String id) {
        return jdbc.query("SELECT " + SELECT_COLUMNS
                                + " FROM outbox_event WHERE id = ? AND status = 'PENDING'",
                        (rs, i) -> map(rs), id).stream().findFirst();
    }

    public void markSent(String id) {
        jdbc.update("""
                UPDATE outbox_event SET status = 'SENT', updated_at = ?, last_error = NULL
                WHERE id = ?
                """, Timestamp.from(Instant.now(clock)), id);
    }

    /**
     * 记录一次投递失败：未达上限回到 PENDING 并设置指数退避时间，超过上限置为 DEAD 保留人工重放。
     */
    public void markFailed(String id, int previousAttempts, String error) {
        Instant now = Instant.now(clock);
        int attempts = previousAttempts + 1;
        boolean dead = attempts >= maxAttempts;
        Instant nextAttempt = dead ? now : now.plus(backoff(attempts));
        jdbc.update("""
                UPDATE outbox_event SET status = ?, attempts = ?, next_attempt_at = ?,
                    updated_at = ?, last_error = ?
                WHERE id = ?
                """,
                dead ? "DEAD" : "PENDING", attempts, Timestamp.from(nextAttempt),
                Timestamp.from(now), truncate(error), id);
    }

    /**
     * 节点崩溃会把行留在 SENDING，超过 stale 阈值后回收为 PENDING 重新投递。
     */
    public int recoverStale(Duration stale) {
        Instant now = Instant.now(clock);
        return jdbc.update("""
                UPDATE outbox_event SET status = 'PENDING', updated_at = ?
                WHERE status = 'SENDING' AND updated_at < ?
                """, Timestamp.from(now), Timestamp.from(now.minus(stale)));
    }

    public long countByStatus(String status) {
        Long count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM outbox_event WHERE status = ?", Long.class, status);
        return count == null ? 0 : count;
    }

    private Duration backoff(int attempts) {
        long millis = baseBackoff.toMillis() * (1L << Math.min(attempts - 1, 6));
        return Duration.ofMillis(Math.min(millis, 300_000L));
    }

    private OutboxMessage map(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new OutboxMessage(rs.getString("id"), rs.getString("topic"),
                rs.getString("event_type"), rs.getString("tenant_id"), rs.getString("payload"),
                rs.getInt("attempts"), rs.getTimestamp("created_at").toInstant());
    }

    private String toJson(EventEnvelope envelope) {
        try {
            return objectMapper.writeValueAsString(envelope);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("事件序列化失败：" + envelope.eventId(), ex);
        }
    }

    private static String truncate(String error) {
        if (error == null) {
            return null;
        }
        return error.length() <= 500 ? error : error.substring(0, 500);
    }
}
