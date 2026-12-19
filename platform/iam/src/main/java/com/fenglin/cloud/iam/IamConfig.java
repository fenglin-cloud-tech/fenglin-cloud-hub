package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.security.JwtService;
import com.fenglin.cloud.iam.mfa.MfaProperties;
import com.fenglin.cloud.iam.mfa.TotpService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@EnableConfigurationProperties(MfaProperties.class)
public class IamConfig {

    @Bean
    public JwtService jwtService(@Value("${fl.jwt.secret:}") String secret,
                                 @Value("${fl.jwt.previous-secrets:}") String previousSecrets,
                                 @Value("${fl.jwt.ttl-seconds:1800}") long ttlSeconds) {
        return new JwtService(secret, ttlSeconds, splitSecrets(previousSecrets));
    }

    private static java.util.List<String> splitSecrets(String value) {
        if (value == null || value.isBlank()) {
            return java.util.List.of();
        }
        return java.util.Arrays.stream(value.split(","))
                .map(String::trim)
                .filter(item -> !item.isEmpty())
                .toList();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public TotpService totpService(MfaProperties properties) {
        return new TotpService(properties.getWindow());
    }
}
