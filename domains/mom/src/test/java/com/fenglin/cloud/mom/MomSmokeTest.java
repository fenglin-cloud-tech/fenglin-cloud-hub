package com.fenglin.cloud.mom;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 冒烟：BOM → 工艺路线 → MPS → MRP → 产能负荷 → APS 排程 → 工单下达。
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:mom_smoke;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "fl.audit.base-url="
})
@AutoConfigureMockMvc
class MomSmokeTest {

    private static final String TENANT = "tnt_demo";
    private static final String USER = "u_mom_smoke";
    private static final String[] PERMS = MomTestSupport.ALL_PERMISSIONS.split(",");

    @Autowired
    private MockMvc mockMvc;

    @Test
    void bomRoutingMpsMrpScheduleAndWorkOrder() throws Exception {
        // 1. 工艺与 BOM：为半成品新增版本并发布
        MvcResult bom = mockMvc.perform(MomTestSupport.as(post("/api/mom/boms")
                                .contentType("application/json")
                                .content(MomTestSupport.bomBody("mat_demo_sf", "2026-01-01",
                                        MomTestSupport.bomLine("mat_demo_chip", 9, 0.5, null, 0),
                                        MomTestSupport.bomLine("mat_demo_box", 1, 0, null, 0))),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk()).andReturn();
        String bomId = MomTestSupport.readId(bom);
        mockMvc.perform(MomTestSupport.as(post("/api/mom/boms/" + bomId + "/release"),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"));

        // 2. 工艺路线：新增版本并发布
        MvcResult routing = mockMvc.perform(MomTestSupport.as(post("/api/mom/routings")
                                .contentType("application/json")
                                .content(MomTestSupport.routingBody("mat_demo_sf",
                                        MomTestSupport.operation(10, "OP10", "贴片", "wc_demo_cut",
                                                20, 0.9,
                                                MomTestSupport.parameter("SOLDER_TEMP", "250", "℃")),
                                        MomTestSupport.operation(20, "OP20", "组装", "wc_demo_assy",
                                                10, 2.6))),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.operations.length()").value(2))
                .andExpect(jsonPath("$.data.operations[0].parameters[0].key").value("SOLDER_TEMP"))
                .andReturn();
        String routingId = MomTestSupport.readId(routing);
        mockMvc.perform(MomTestSupport.as(post("/api/mom/routings/" + routingId + "/release"),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"));

        // 3. 主生产计划
        MvcResult mps = mockMvc.perform(MomTestSupport.as(post("/api/mom/mps")
                                .contentType("application/json")
                                .content(MomTestSupport.mpsBody("冒烟主生产计划", "plant_demo_001",
                                        "mat_demo_fg", "2026-12-28", 20)),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk()).andReturn();
        String mpsId = MomTestSupport.readId(mps);
        mockMvc.perform(MomTestSupport.as(post("/api/mom/mps/" + mpsId + "/release"),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"));

        // 4. MRP：逐层展开并生成计划订单
        MvcResult run = mockMvc.perform(MomTestSupport.as(post("/api/mom/mrp/runs")
                                .contentType("application/json")
                                .content(MomTestSupport.mrpBody(mpsId)),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.demands.length()").value(5))
                .andReturn();
        String runId = MomTestSupport.readPath(run, "run", "id");

        // 5. 产能负荷
        mockMvc.perform(MomTestSupport.as(post("/api/mom/capacity/loads")
                                .contentType("application/json")
                                .content(MomTestSupport.capacityBody(runId)),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3));
        mockMvc.perform(MomTestSupport.as(get("/api/mom/capacity/loads?runId=" + runId),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].loadRate").isNumber());

        // 6. APS 排程
        mockMvc.perform(MomTestSupport.as(post("/api/mom/schedules")
                                .contentType("application/json")
                                .content(MomTestSupport.scheduleBody(runId, "2026-12-21")),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.orderCount").value(2))
                .andExpect(jsonPath("$.data.operationCount").value(5));

        // 7. 工单下达
        String plannedOrderId = MomTestSupport.readPath(run, "plannedOrders", 0, "id");
        MvcResult order = mockMvc.perform(MomTestSupport.as(post("/api/mom/production-orders")
                                .contentType("application/json")
                                .content(MomTestSupport.workOrderFromPlanned(plannedOrderId)),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("DRAFT"))
                .andReturn();
        String orderId = MomTestSupport.readId(order);
        mockMvc.perform(MomTestSupport.as(post("/api/mom/production-orders/" + orderId + "/release"),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"));

        mockMvc.perform(MomTestSupport.as(get("/api/mom/production-orders?status=RELEASED"),
                        TENANT, USER, "PRODUCTION_PLANNER", PERMS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("RELEASED"));
    }
}
