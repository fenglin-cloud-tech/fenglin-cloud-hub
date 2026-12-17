package com.fenglin.cloud.eam;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 固定资产租户表 RLS 迁移契约：分类、地点、来源、资产、附属设备、时间线、折旧与盘点表均按租户隔离。
 */
class EamRlsPolicyMigrationTest {

    @Test
    void postgresMigrationEnablesRowLevelSecurityForAssetTables() throws Exception {
        String sql;
        try (var stream = getClass().getResourceAsStream(
                "/db/postgresql/V100__eam_rls.sql")) {
            sql = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }

        for (String table : new String[]{"eam_asset_category", "eam_location", "eam_asset_source",
                "eam_asset", "eam_asset_accessory", "eam_asset_event", "eam_depreciation_run",
                "eam_depreciation_detail", "eam_inventory_plan", "eam_inventory_task"}) {
            assertTrue(sql.contains("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY"), table);
            assertTrue(sql.contains("ON " + table), table);
        }
        assertTrue(sql.contains("current_setting('app.tenant_id', true)"), sql);
    }
}
