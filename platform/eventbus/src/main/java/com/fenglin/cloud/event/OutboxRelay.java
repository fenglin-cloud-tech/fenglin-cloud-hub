package com.fenglin.cloud.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Outbox 中继：轮询 + 提交后内联触发双通道。
 * 内联触发只做一次尽力投递，失败仍留在 Outbox 由轮询重试，兼顾实时性与可靠性。
 */
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final OutboxStore store;
    private final OutboxDispatcher dispatcher;
    private final boolean inlineFlush;
    private final int batchSize;
    private final Duration staleThreshold;

    public OutboxRelay(OutboxStore store, OutboxDispatcher dispatcher, boolean inlineFlush,
                       int batchSize, Duration staleThreshold) {
        this.store = store;
        this.dispatcher = dispatcher;
        this.inlineFlush = inlineFlush;
        this.batchSize = batchSize;
        this.staleThreshold = staleThreshold;
    }

    // 200ms 轮询：inline-flush 关闭后，审计/领域事件的可见延迟上限就是本周期
    // （原 1000ms + 批 50 条会成为写吞吐的硬顶，见 FlEventBusProperties.Relay 注释）。
    @Scheduled(fixedDelayString = "${fl.events.relay.interval-ms:200}",
            initialDelayString = "${fl.events.relay.initial-delay-ms:2000}")
    public void poll() {
        try {
            int recovered = store.recoverStale(staleThreshold);
            if (recovered > 0) {
                log.warn("outbox recovered {} stale SENDING rows", recovered);
            }
            List<OutboxMessage> messages = store.claim(batchSize);
            dispatchBatch(messages);
        } catch (Exception ex) {
            log.error("outbox relay poll failed", ex);
        }
    }

    /**
     * 批内投递：**按 topic 分组后并行**，同 topic 内严格串行。
     *
     * <p>为什么不是整批并行：领域事件在同一聚合上有先后语义（如「提交」必须先于「审批」被消费），
     * 整批并行会打乱同 topic 内的顺序。按 topic 分组后：
     * 同一 topic 的消费顺序不变，不同 topic（审计 / 领域事件 / 通知）之间互不阻塞——
     * 这是把「串行 HTTP 往返 × 每条消息 × 每个订阅方」的投递墙时间摊掉的最小改动。</p>
     *
     * <p>证据（docs/perf/09 §3.3、§7.1）：200 VU 报销提交 ⇒ 约 2,900 条事件/s，
     * 单线程串行投递的墙时间几乎全部是订阅方 HTTP 往返。按 topic 并行后抢占/投递能力提升，
     * 但**本机实测排空只有 ~483 条/s**——瓶颈转移到订阅方写库（工作台投影 + 审计链），
     * 说明单实例中继无法消化生产级写入，生产必须换 Kafka/分片消费（见 05 §2.4）。
     * 这条注释刻意保留负结论，避免后来者误以为调大 batch 就能线性扩容。</p>
     */
    private void dispatchBatch(List<OutboxMessage> messages) {
        if (messages.isEmpty()) {
            return;
        }
        if (messages.size() == 1) {
            dispatch(messages.get(0));
            return;
        }
        Map<String, List<OutboxMessage>> byTopic = new LinkedHashMap<>();
        for (OutboxMessage message : messages) {
            byTopic.computeIfAbsent(message.topic() == null ? "" : message.topic(),
                    key -> new ArrayList<>()).add(message);
        }
        if (byTopic.size() == 1) {
            byTopic.values().iterator().next().forEach(this::dispatch);
            return;
        }
        byTopic.values().parallelStream().forEach(group -> group.forEach(this::dispatch));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onAppended(OutboxAppendedEvent event) {
        if (!inlineFlush) {
            return;
        }
        try {
            store.findPending(event.id()).ifPresent(this::dispatch);
        } catch (Exception ex) {
            log.warn("outbox inline flush failed: id={}", event.id(), ex);
        }
    }

    public void dispatch(OutboxMessage message) {
        try {
            dispatcher.dispatch(message);
            store.markSent(message.id());
        } catch (Exception ex) {
            log.warn("outbox delivery failed: id={}, topic={}, attempts={}",
                    message.id(), message.topic(), message.attempts() + 1, ex);
            store.markFailed(message.id(), message.attempts(), rootMessage(ex));
        }
    }

    private static String rootMessage(Throwable error) {
        Throwable current = error;
        while (current.getCause() != null && current.getCause() != current) {
            current = current.getCause();
        }
        String message = current.getMessage();
        return current.getClass().getSimpleName() + (message == null ? "" : ": " + message);
    }
}
