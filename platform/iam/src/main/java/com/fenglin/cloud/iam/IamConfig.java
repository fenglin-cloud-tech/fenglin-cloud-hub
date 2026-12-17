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
    public JwtService jwtService(@Value("${fl.jwt.secret}") String secret,
                                 @Value("${fl.jwt.ttl-seconds:1800}") long ttlSeconds) {
        return new JwtService(secret, ttlSeconds);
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
