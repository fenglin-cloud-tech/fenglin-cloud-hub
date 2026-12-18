package com.fenglin.cloud.mom;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 制造域租户表 RLS 迁移契约：全部业务表均按租户启用并强制行级安全。
 */
class MomRlsPolicyMigrationTest {

    @Test
    void postgresMigrationEnablesRowLevelSecurityForAllMomTables() throws Exception {
        String sql;
        try (var stream = getClass().getResourceAsStream("/db/postgresql/V100__mom_rls.sql")) {
            sql = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }

        for (String table : new String[]{"mom_plant", "mom_workshop", "mom_work_center",
                "mom_work_center_calendar", "mom_material", "mom_inventory", "mom_code_sequence",
                "mom_bom", "mom_bom_line", "mom_routing", "mom_routing_operation",
                "mom_operation_parameter", "mom_ecn", "mom_ecn_line", "mom_mps", "mom_mps_line",
                "mom_mrp_run", "mom_mrp_demand", "mom_planned_order", "mom_capacity_load",
                "mom_schedule", "mom_production_order", "mom_production_order_line"}) {
            assertTrue(sql.contains("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ON " + table), table);
        }
        assertTrue(sql.contains("current_setting('app.tenant_id', true)"), sql);
    }

    @Test
    void everyBusinessTableCarriesTenantId() throws Exception {
        String init;
        try (var stream = getClass().getResourceAsStream("/db/migration/V1__init.sql")) {
            init = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }
        String[] tables = {"mom_plant", "mom_workshop", "mom_work_center",
                "mom_work_center_calendar", "mom_material", "mom_inventory", "mom_code_sequence",
                "mom_bom", "mom_bom_line", "mom_routing", "mom_routing_operation",
                "mom_operation_parameter", "mom_ecn", "mom_ecn_line", "mom_mps", "mom_mps_line",
                "mom_mrp_run", "mom_mrp_demand", "mom_planned_order", "mom_capacity_load",
                "mom_schedule", "mom_production_order", "mom_production_order_line"};
        for (String table : tables) {
            int start = init.indexOf("CREATE TABLE " + table + " (");
            assertTrue(start >= 0, table);
            int end = init.indexOf(");", start);
            String ddl = init.substring(start, end);
            assertTrue(ddl.contains("tenant_id"), table + " 缺少 tenant_id");
        }
    }
}
