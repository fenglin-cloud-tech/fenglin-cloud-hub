package com.fenglin.cloud.crm;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 客户域租户表 RLS 迁移契约：客户主数据、订单与履约、会员与营销全部业务表
 * 均按租户启用并强制行级安全。
 */
class CrmRlsPolicyMigrationTest {

    @Test
    void postgresMigrationEnablesRowLevelSecurityForAllCrmTables() throws Exception {
        String sql = read("/db/postgresql/V100__crm_rls.sql")
                + read("/db/postgresql/V101__crm_order_member_rls.sql");

        for (String table : new String[]{"crm_account", "crm_contact", "crm_activity",
                "crm_account_invoice_snapshot", "crm_account_order_snapshot", "crm_lead",
                "crm_opportunity", "crm_quote", "crm_quote_line", "crm_sales_contract",
                "crm_contract_term", "crm_contract_installment", "crm_sales_order",
                "crm_sales_order_line", "crm_order_shipment", "crm_order_shipment_line",
                "crm_order_return", "crm_order_return_line", "crm_order_payment",
                "crm_order_invoice", "crm_member_level", "crm_member",
                "crm_member_points_ledger", "crm_coupon", "crm_member_segment", "crm_campaign",
                "crm_campaign_member", "crm_campaign_metric", "crm_marketing_event"}) {
            assertTrue(sql.contains("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ON " + table), table);
        }
        assertTrue(sql.contains("current_setting('app.tenant_id', true)"), sql);
    }

    private String read(String path) throws Exception {
        try (var stream = getClass().getResourceAsStream(path)) {
            return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
