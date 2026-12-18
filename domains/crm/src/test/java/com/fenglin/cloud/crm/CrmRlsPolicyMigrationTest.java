package com.fenglin.cloud.crm;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 客户域租户表 RLS 迁移契约：全部业务表均按租户启用并强制行级安全。
 */
class CrmRlsPolicyMigrationTest {

    @Test
    void postgresMigrationEnablesRowLevelSecurityForAllCrmTables() throws Exception {
        String sql;
        try (var stream = getClass().getResourceAsStream("/db/postgresql/V100__crm_rls.sql")) {
            sql = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }

        for (String table : new String[]{"crm_account", "crm_contact", "crm_activity",
                "crm_account_invoice_snapshot", "crm_account_order_snapshot", "crm_lead",
                "crm_opportunity", "crm_quote", "crm_quote_line", "crm_sales_contract",
                "crm_contract_term", "crm_contract_installment"}) {
            assertTrue(sql.contains("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ON " + table), table);
        }
        assertTrue(sql.contains("current_setting('app.tenant_id', true)"), sql);
    }
}
