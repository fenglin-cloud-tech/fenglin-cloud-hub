package com.fenglin.cloud.expense;

import com.fenglin.cloud.common.audit.AuditClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ExpenseConfig {

    @Bean
    public AuditClient auditClient(@Value("${fl.audit.base-url:http://localhost:8084}") String baseUrl) {
        return new AuditClient(baseUrl);
    }
}
