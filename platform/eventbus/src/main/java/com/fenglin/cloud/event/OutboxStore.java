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

    /** RETURNING 子句里表别名前缀版本（与 {@link #SELECT_COLUMNS} 字段顺序一致）。 */
    private static final String RETURNING_COLUMNS = """
            o.id, o.topic, o.event_type, o.tenant_id, o.payload, o.attempts, o.created_at
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final int maxAttempts;
    private final Duration baseBackoff;
    private final Clock clock;
    /** 方言缓存：null=未探测。 */
    private volatile Boolean postgres;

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
     * 抢占一批待投递消息。
     *
     * <p>PostgreSQL：单条 {@code UPDATE ... FROM (SELECT ... FOR UPDATE SKIP LOCKED) RETURNING}
     * 完成「选行 + 置 SENDING」，原来「1 次 SELECT + N 次 UPDATE」在写压测里
     * （200 VU ≈ 340 rps，每批 200 条）等于每秒上千条抢占语句，是写链路最贵的后台开销；
     * SKIP LOCKED 还让多副本中继天然不互相阻塞（原实现靠条件 UPDATE 兜底，会空转）。</p>
     *
     * <p>排序键用 {@code next_attempt_at}（而不是 created_at）：既有索引
     * {@code idx_outbox_pending(status, next_attempt_at)} 能让「等值 + 范围」直接按序返回，
     * 不必对全部待投递行排序。压测证据：积压上万条时按 created_at 排序的单次抢占
     * 均值 428ms（BI 50 并发运行期间 pg_stat_statements 榜首），改后不再排序。
     * 投递顺序本来只保证「到期早的先投」，且批量/重试场景不保证全局有序，语义不变。
     * 其它数据库（H2 本地/测试）保留原逻辑，语义一致。</p>
     */
    public List<OutboxMessage> claim(int batchSize) {
        Instant now = Instant.now(clock);
        Timestamp nowTs = Timestamp.from(now);
        if (isPostgres()) {
            return jdbc.query("""
                            WITH candidate AS (
                                SELECT id FROM outbox_event
                                WHERE status = 'PENDING' AND next_attempt_at <= ?
                                ORDER BY next_attempt_at, id LIMIT ?
                                FOR UPDATE SKIP LOCKED
                            )
                            UPDATE outbox_event o SET status = 'SENDING', updated_at = ?
                            FROM candidate c WHERE o.id = c.id
                            RETURNING %s
                            """.formatted(RETURNING_COLUMNS),
                    (rs, i) -> map(rs), nowTs, batchSize, nowTs);
        }
        List<OutboxMessage> candidates = jdbc.query("""
                        SELECT %s FROM outbox_event
                        WHERE status = 'PENDING' AND next_attempt_at <= ?
                        ORDER BY created_at, id LIMIT ?
                        """.formatted(SELECT_COLUMNS),
                (rs, i) -> map(rs), nowTs, batchSize);
        List<OutboxMessage> claimed = new ArrayList<>(candidates.size());
        for (OutboxMessage candidate : candidates) {
            int updated = jdbc.update("""
                    UPDATE outbox_event SET status = 'SENDING', updated_at = ?
                    WHERE id = ? AND status = 'PENDING'
                    """, nowTs, candidate.id());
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

    /**
     * 方言判定（懒加载一次）：决定抢占语句用单条 RETURNING 还是逐条 UPDATE。
     * 只在首次抢占时探测一次连接元数据，之后走缓存，不进入每次投递的热路径。
     */
    private boolean isPostgres() {
        Boolean cached = postgres;
        if (cached == null) {
            boolean detected = false;
            try (java.sql.Connection connection = jdbc.getDataSource().getConnection()) {
                detected = connection.getMetaData().getDatabaseProductName().toLowerCase()
                        .contains("postgresql");
            } catch (Exception ignored) {
                // 探测失败按非 PostgreSQL 处理（保守：走通用逐条路径）
            }
            cached = detected;
            postgres = cached;
        }
        return cached;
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
