package com.fenglin.cloud.common.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;

/**
 * HS256 JWT 签发与校验。生产环境应替换为 KMS/HSM 托管的非对称密钥，
 * P0 使用共享密钥以便本地一键启动。
 */
public class JwtService {

    private final SecretKey key;
    private final long ttlSeconds;

    public JwtService(String secret, long ttlSeconds) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("FL_JWT_SECRET must be at least 32 bytes");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.ttlSeconds = ttlSeconds;
    }

    public String issue(JwtClaims claims) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(claims.userId())
                .claim("name", claims.userName())
                .claim("cid", claims.clientId())
                .claim("roles", claims.roles())
                .claim("perms", claims.permissions())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(ttlSeconds)));
        if (claims.tenantId() != null && !claims.tenantId().isBlank()) {
            builder.claim("tid", claims.tenantId());
        }
        return builder.signWith(key).compact();
    }

    public JwtClaims parse(String token) {
        Claims payload = Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
        return new JwtClaims(
                payload.getSubject(),
                payload.get("name", String.class),
                payload.get("tid", String.class),
                payload.get("cid", String.class),
                stringList(payload.get("roles")),
                stringList(payload.get("perms")));
    }

    /**
     * 签发 MFA 挑战令牌：只用于完成二次认证 / 绑定，不能访问业务接口。
     */
    public String issueMfaChallenge(String userId, String userName, String clientId,
                                    long challengeTtlSeconds) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId)
                .claim("name", userName)
                .claim("cid", clientId)
                .claim("scope", "mfa")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(challengeTtlSeconds)))
                .signWith(key)
                .compact();
    }

    public MfaChallenge parseMfaChallenge(String token) {
        Claims payload = Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
        if (!"mfa".equals(payload.get("scope", String.class))) {
            throw new IllegalArgumentException("不是 MFA 挑战令牌");
        }
        return new MfaChallenge(payload.getSubject(), payload.get("name", String.class),
                payload.get("cid", String.class));
    }

    public record MfaChallenge(String userId, String userName, String clientId) {
    }

    private static List<String> stringList(Object value) {
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return List.of();
    }

    public long ttlSeconds() {
        return ttlSeconds;
    }
}
