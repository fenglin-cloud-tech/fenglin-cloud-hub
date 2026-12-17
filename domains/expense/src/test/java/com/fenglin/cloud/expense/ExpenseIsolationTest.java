package com.fenglin.cloud.expense;

import com.fenglin.cloud.common.audit.AuditClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ExpenseIsolationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AuditClient auditClient;

    @Test
    void reportsAreScopedByTenant() throws Exception {
        mockMvc.perform(get("/api/expense/reports")
                        .header("X-FL-User", "u_zhangsan")
                        .header("X-FL-Tenant", "tnt_demo")
                        .header("X-FL-Perms", "expense.report.read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4))
                .andExpect(jsonPath("$.data[0].reportNo").isNotEmpty());

        mockMvc.perform(get("/api/expense/reports")
                        .header("X-FL-User", "u_lisi")
                        .header("X-FL-Tenant", "tnt_second")
                        .header("X-FL-Perms", "expense.report.read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));
    }

    @Test
    void missingPermissionIsForbidden() throws Exception {
        mockMvc.perform(get("/api/expense/reports")
                        .header("X-FL-User", "u_zhangsan")
                        .header("X-FL-Tenant", "tnt_demo")
                        .header("X-FL-Perms", "workbench.access"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FL100403"));
    }

    @Test
    void missingIdentityIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/expense/reports"))
                .andExpect(status().isUnauthorized());
    }
}
