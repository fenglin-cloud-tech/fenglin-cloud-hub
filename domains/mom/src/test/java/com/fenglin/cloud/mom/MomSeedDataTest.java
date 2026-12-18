package com.fenglin.cloud.mom;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 种子数据：覆盖 2 层 BOM、工艺路线、MPS 与 MRP 运行结果、产能负荷/排程与工单，两个演示租户各一套。
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:mom_seed;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "fl.audit.base-url="
})
class MomSeedDataTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void seedCoversBomRoutingAndPlanningFlows() {
        assertEquals(8, count("SELECT COUNT(*) FROM mom_material"));
        assertEquals(3, count("SELECT COUNT(*) FROM mom_plant"));
        assertEquals(3, count("SELECT COUNT(*) FROM mom_workshop"));
        assertEquals(4, count("SELECT COUNT(*) FROM mom_work_center"));
        assertEquals(10, count("SELECT COUNT(*) FROM mom_work_center_calendar"));
        assertEquals(5, count("SELECT COUNT(*) FROM mom_inventory"));

        assertEquals(4, count("SELECT COUNT(*) FROM mom_bom"));
        assertEquals(9, count("SELECT COUNT(*) FROM mom_bom_line"));
        assertEquals(3, count("SELECT COUNT(*) FROM mom_routing"));
        assertEquals(6, count("SELECT COUNT(*) FROM mom_routing_operation"));
        assertEquals(5, count("SELECT COUNT(*) FROM mom_operation_parameter"));

        assertEquals(1, count("SELECT COUNT(*) FROM mom_ecn"));
        assertEquals(2, count("SELECT COUNT(*) FROM mom_mps"));
        assertEquals(3, count("SELECT COUNT(*) FROM mom_mps_line"));
        assertEquals(1, count("SELECT COUNT(*) FROM mom_mrp_run"));
        assertEquals(5, count("SELECT COUNT(*) FROM mom_mrp_demand"));
        assertEquals(5, count("SELECT COUNT(*) FROM mom_planned_order"));
        assertEquals(4, count("SELECT COUNT(*) FROM mom_capacity_load"));
        assertEquals(3, count("SELECT COUNT(*) FROM mom_schedule"));
        assertEquals(2, count("SELECT COUNT(*) FROM mom_production_order"));
        assertEquals(7, count("SELECT COUNT(*) FROM mom_production_order_line"));
    }

    @Test
    void seedBomHasTwoLevelsAndSubstituteDraft() {
        assertEquals(1, count("SELECT COUNT(*) FROM mom_bom c"
                + " WHERE c.tenant_id = 'tnt_demo' AND c.status = 'RELEASED'"
                + "   AND EXISTS (SELECT 1 FROM mom_bom_line l JOIN mom_bom b ON b.id = l.bom_id"
                + "                WHERE l.component_material_id = c.material_id"
                + "                  AND b.status = 'RELEASED'"
                + "                  AND b.material_id <> c.material_id)"));

        assertEquals(1, count("SELECT COUNT(*) FROM mom_bom_line"
                + " WHERE tenant_id = 'tnt_demo' AND substitute_rank = 1"));
        assertEquals(1, count("SELECT COUNT(*) FROM mom_bom"
                + " WHERE tenant_id = 'tnt_demo' AND status = 'DRAFT'"));

        BigDecimal net = jdbc.queryForObject("SELECT net_requirement FROM mom_mrp_demand"
                + " WHERE id = 'mrpd_demo_002'", BigDecimal.class);
        assertEquals(0, new BigDecimal("215.0000").compareTo(net));
        BigDecimal gross = jdbc.queryForObject("SELECT gross_requirement FROM mom_mrp_demand"
                + " WHERE id = 'mrpd_demo_003'", BigDecimal.class);
        assertEquals(0, new BigDecimal("408.0000").compareTo(gross));
    }

    private int count(String sql) {
        Integer value = jdbc.queryForObject(sql, Integer.class);
        return value == null ? 0 : value;
    }
}
