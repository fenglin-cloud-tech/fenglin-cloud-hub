package com.fenglin.cloud.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Duration;
import java.util.List;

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

    @Scheduled(fixedDelayString = "${fl.events.relay.interval-ms:1000}",
            initialDelayString = "${fl.events.relay.initial-delay-ms:2000}")
    public void poll() {
        try {
            int recovered = store.recoverStale(staleThreshold);
            if (recovered > 0) {
                log.warn("outbox recovered {} stale SENDING rows", recovered);
            }
            List<OutboxMessage> messages = store.claim(batchSize);
            for (OutboxMessage message : messages) {
                dispatch(message);
            }
        } catch (Exception ex) {
            log.error("outbox relay poll failed", ex);
        }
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
