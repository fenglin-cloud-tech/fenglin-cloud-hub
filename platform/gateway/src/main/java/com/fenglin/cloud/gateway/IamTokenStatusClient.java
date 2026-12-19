package com.fenglin.cloud.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fenglin.cloud.common.serviceauth.ServiceTokenService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;

/**
 * 通过 IAM 内部接口校验令牌状态：账号停用、口令重置、角色变更会自增 token_version，
 * 网关据此在缓存窗口内拒绝旧令牌，避免等待 JWT TTL 自然过期。
 *
 * <p>缓存窗口默认 0（每次请求实时校验）；生产高并发场景可设
 * {@code fl.gateway.token-status.cache-ttl-ms=1000} 在"接近即时"与吞吐间折中。</p>
 */
@Component
public class IamTokenStatusClient implements TokenStatusClient {

    private static final Logger log = LoggerFactory.getLogger(IamTokenStatusClient.class);

    private final WebClient webClient;
    private final ServiceTokenService serviceTokenService;
    private final long cacheTtlMillis;
    private final long timeoutMillis;
    private final Map<String, CachedStatus> cache = new ConcurrentHashMap<>();

    public IamTokenStatusClient(@Value("${fl.gateway.token-status.iam-uri:http://localhost:8081}")
                                String iamUri,
                                ServiceTokenService serviceTokenService,
                                @Value("${fl.gateway.token-status.cache-ttl-ms:0}")
                                long cacheTtlMillis,
                                @Value("${fl.gateway.token-status.timeout-ms:800}")
                                long timeoutMillis) {
        this.webClient = WebClient.builder().baseUrl(iamUri).build();
        this.serviceTokenService = serviceTokenService;
        this.cacheTtlMillis = Math.max(0, cacheTtlMillis);
        this.timeoutMillis = Math.max(100, timeoutMillis);
    }

    @Override
    public Mono<Boolean> isTokenActive(String userId, int tokenVersion) {
        if (userId == null || userId.isBlank()) {
            return Mono.just(false);
        }
        String cacheKey = userId + ":" + tokenVersion;
        CachedStatus cached = cache.get(cacheKey);
        long now = System.currentTimeMillis();
        if (cached != null && cached.expiresAt() > now) {
            return Mono.just(cached.active());
        }
        return webClient.get()
                .uri(uri -> uri.path("/api/internal/iam/token-status")
                        .queryParam("userId", userId)
                        .queryParam("tokenVersion", tokenVersion)
                        .build())
                .headers(headers -> {
                    String token = serviceTokenService.tokenOrNull();
                    if (token != null) {
                        headers.set(ServiceTokenService.HEADER, token);
                    }
                })
                .retrieve()
                .bodyToMono(JsonNode.class)
                .timeout(Duration.ofMillis(timeoutMillis))
                .map(body -> body.path("data").path("active").asBoolean(false))
                .doOnNext(active -> {
                    if (cacheTtlMillis > 0) {
                        cache.put(cacheKey, new CachedStatus(active,
                                System.currentTimeMillis() + cacheTtlMillis));
                    }
                })
                .onErrorResume(error -> {
                    log.warn("令牌状态校验失败（按 fail-closed 拒绝）：userId={}，原因={}",
                            userId, error.getMessage());
                    return Mono.just(false);
                });
    }

    private record CachedStatus(boolean active, long expiresAt) {
    }
}
