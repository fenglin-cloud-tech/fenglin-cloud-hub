package com.fenglin.cloud.iam;

import com.fenglin.cloud.common.audit.AuditClient;
import com.fenglin.cloud.common.security.JwtService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class IamConfig {

    @Bean
    public JwtService jwtService(@Value("${fl.jwt.secret}") String secret,
                                 @Value("${fl.jwt.ttl-seconds:1800}") long ttlSeconds) {
        return new JwtService(secret, ttlSeconds);
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuditClient auditClient(@Value("${fl.audit.base-url:http://localhost:8084}") String baseUrl) {
        return new AuditClient(baseUrl);
    }
}
