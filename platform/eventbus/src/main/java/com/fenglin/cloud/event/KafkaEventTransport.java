package com.fenglin.cloud.event;

import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringSerializer;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Kafka 事件总线适配器。同步等待 broker ack，失败抛出异常交给 Outbox 重试，
 * 开启幂等生产者（enable.idempotence）避免重试导致 broker 端重复写入。
 */
public class KafkaEventTransport implements EventTransport, AutoCloseable {

    private final KafkaProducer<String, String> producer;
    private final long timeoutMillis;

    public KafkaEventTransport(String bootstrapServers, String clientId, long timeoutMillis) {
        this.timeoutMillis = timeoutMillis;
        this.producer = new KafkaProducer<>(producerConfig(bootstrapServers, clientId));
    }

    static Map<String, Object> producerConfig(String bootstrapServers, String clientId) {
        Map<String, Object> config = new HashMap<>();
        config.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
        config.put(ProducerConfig.CLIENT_ID_CONFIG, clientId);
        config.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        config.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        config.put(ProducerConfig.ACKS_CONFIG, "all");
        config.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, true);
        config.put(ProducerConfig.RETRIES_CONFIG, 3);
        config.put(ProducerConfig.MAX_BLOCK_MS_CONFIG, 2000);
        config.put(ProducerConfig.DELIVERY_TIMEOUT_MS_CONFIG, 5000);
        config.put(ProducerConfig.REQUEST_TIMEOUT_MS_CONFIG, 3000);
        return config;
    }

    @Override
    public void send(OutboxMessage message) throws Exception {
        producer.send(new ProducerRecord<>(message.topic(), message.tenantId(), message.payload()))
                .get(timeoutMillis, TimeUnit.MILLISECONDS);
    }

    @Override
    public void close() {
        producer.close();
    }
}
