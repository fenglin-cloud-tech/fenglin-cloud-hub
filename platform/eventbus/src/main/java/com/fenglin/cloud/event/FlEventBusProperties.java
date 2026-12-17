package com.fenglin.cloud.event;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

/**
 * 事件总线与 Outbox 配置。transport=logging 为本地默认（内存 + 日志），
 * transport=kafka 使用 Kafka 适配器，transport=http 使用内部事件端点投递；
 * 审计事件始终走高可靠 HTTP 投递。
 */
@ConfigurationProperties(prefix = "fl.events")
public class FlEventBusProperties {

    private boolean enabled = true;
    private String transport = "logging";
    private boolean inlineFlush = true;
    private final Relay relay = new Relay();
    private final Kafka kafka = new Kafka();
    private final Http http = new Http();
    private final Consumer consumer = new Consumer();

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getTransport() {
        return transport;
    }

    public void setTransport(String transport) {
        this.transport = transport;
    }

    public boolean isInlineFlush() {
        return inlineFlush;
    }

    public void setInlineFlush(boolean inlineFlush) {
        this.inlineFlush = inlineFlush;
    }

    public Relay getRelay() {
        return relay;
    }

    public Kafka getKafka() {
        return kafka;
    }

    public Http getHttp() {
        return http;
    }

    public Consumer getConsumer() {
        return consumer;
    }

    public static class Relay {
        private int batchSize = 50;
        private int maxAttempts = 8;
        private long backoffMillis = 1000;
        private long staleMillis = 300_000;
        private String source = "fl-platform";

        public int getBatchSize() {
            return batchSize;
        }

        public void setBatchSize(int batchSize) {
            this.batchSize = batchSize;
        }

        public int getMaxAttempts() {
            return maxAttempts;
        }

        public void setMaxAttempts(int maxAttempts) {
            this.maxAttempts = maxAttempts;
        }

        public long getBackoffMillis() {
            return backoffMillis;
        }

        public void setBackoffMillis(long backoffMillis) {
            this.backoffMillis = backoffMillis;
        }

        public long getStaleMillis() {
            return staleMillis;
        }

        public void setStaleMillis(long staleMillis) {
            this.staleMillis = staleMillis;
        }

        public String getSource() {
            return source;
        }

        public void setSource(String source) {
            this.source = source;
        }
    }

    public static class Kafka {
        private String bootstrapServers = "localhost:9092";
        private String clientId = "fl-eventbus";
        private long timeoutMillis = 5000;

        public String getBootstrapServers() {
            return bootstrapServers;
        }

        public void setBootstrapServers(String bootstrapServers) {
            this.bootstrapServers = bootstrapServers;
        }

        public String getClientId() {
            return clientId;
        }

        public void setClientId(String clientId) {
            this.clientId = clientId;
        }

        public long getTimeoutMillis() {
            return timeoutMillis;
        }

        public void setTimeoutMillis(long timeoutMillis) {
            this.timeoutMillis = timeoutMillis;
        }
    }

    /**
     * HTTP 事件投递配置：subscribers 为订阅方内部事件端点（如 http://localhost:8086/internal/events）。
     */
    public static class Http {
        private List<String> subscribers = new ArrayList<>();
        private long timeoutMillis = 3000;

        public List<String> getSubscribers() {
            return subscribers;
        }

        public void setSubscribers(List<String> subscribers) {
            this.subscribers = subscribers == null ? new ArrayList<>() : subscribers;
        }

        public long getTimeoutMillis() {
            return timeoutMillis;
        }

        public void setTimeoutMillis(long timeoutMillis) {
            this.timeoutMillis = timeoutMillis;
        }
    }

    public static class Consumer {
        private int maxAttempts = 3;
        private long backoffMillis = 100;

        public int getMaxAttempts() {
            return maxAttempts;
        }

        public void setMaxAttempts(int maxAttempts) {
            this.maxAttempts = maxAttempts;
        }

        public long getBackoffMillis() {
            return backoffMillis;
        }

        public void setBackoffMillis(long backoffMillis) {
            this.backoffMillis = backoffMillis;
        }
    }
}
