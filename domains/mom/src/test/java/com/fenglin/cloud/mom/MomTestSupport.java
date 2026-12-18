package com.fenglin.cloud.mom;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * 制造域测试用身份头与 JSON 构造器：字段与 mom.yaml 契约保持一致。
 */
final class MomTestSupport {

    static final String ALL_PERMISSIONS = "mom:bom:read,mom:bom:write,mom:bom:release,"
            + "mom:plan:read,mom:plan:write,mom:plan:run";

    private MomTestSupport() {
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, String tenantId,
                                            String userId, String role, String... permissions) {
        return builder
                .header("X-FL-User", userId)
                .header("X-FL-User-Name", "制造域测试用户")
                .header("X-FL-Tenant", tenantId)
                .header("X-FL-Roles", role)
                .header("X-FL-Perms", String.join(",", permissions));
    }

    static String bomLine(String componentMaterialId, double quantity, double lossRate,
                          String substituteGroup, int substituteRank) {
        return """
                {"componentMaterialId":"%s","quantity":%s,"lossRate":%s,
                 "substituteGroup":%s,"substituteRank":%d}
                """.formatted(componentMaterialId, quantity, lossRate, nullable(substituteGroup),
                substituteRank);
    }

    static String bomBody(String materialId, String effectiveFrom, String... lines) {
        return """
                {"materialId":"%s","baseQty":1,"plantId":"plant_demo_001",
                 "effectiveFrom":"%s","description":"集成测试 BOM","lines":[%s]}
                """.formatted(materialId, effectiveFrom, String.join(",", lines));
    }

    static String routingBody(String materialId, String... operations) {
        return """
                {"materialId":"%s","plantId":"plant_demo_001","effectiveFrom":"2026-01-01",
                 "description":"集成测试工艺路线","operations":[%s]}
                """.formatted(materialId, String.join(",", operations));
    }

    static String operation(int seqNo, String code, String name, String workCenterId,
                            double setup, double runPerUnit, String... parameters) {
        return """
                {"seqNo":%d,"operationCode":"%s","name":"%s","workCenterId":"%s",
                 "setupMinutes":%s,"runMinutesPerUnit":%s,"queueMinutes":0,
                 "parameters":[%s]}
                """.formatted(seqNo, code, name, workCenterId, setup, runPerUnit,
                String.join(",", parameters));
    }

    static String parameter(String key, String value, String unit) {
        return """
                {"key":"%s","value":"%s","unit":%s}
                """.formatted(key, value, nullable(unit));
    }

    static String mpsBody(String name, String plantId, String materialId, String demandDate,
                          double quantity) {
        return """
                {"name":"%s","plantId":"%s","period":"2026-12","remark":"集成测试主生产计划",
                 "lines":[{"materialId":"%s","demandDate":"%s","quantity":%s,"priority":1}]}
                """.formatted(name, plantId, materialId, demandDate, quantity);
    }

    static String mpsLine(String materialId, String demandDate, double quantity) {
        return """
                {"materialId":"%s","demandDate":"%s","quantity":%s,"priority":2}
                """.formatted(materialId, demandDate, quantity);
    }

    static String ecnBody(String title, String materialId, String targetBomId, String... lines) {
        return """
                {"title":"%s","changeReason":"集成测试设计变更","changeType":"BOM",
                 "materialId":"%s","targetBomId":"%s","effectiveDate":"2027-01-01","lines":[%s]}
                """.formatted(title, materialId, targetBomId, String.join(",", lines));
    }

    static String ecnAddLine(String componentMaterialId, double quantity) {
        return """
                {"changeAction":"ADD","componentMaterialId":"%s","quantity":%s,"lossRate":0}
                """.formatted(componentMaterialId, quantity);
    }

    static String ecnUpdateLine(String bomLineId, double quantity) {
        return """
                {"changeAction":"UPDATE","bomLineId":"%s","componentMaterialId":"mat_demo_steel",
                 "quantity":%s,"lossRate":2}
                """.formatted(bomLineId, quantity);
    }

    static String ecnRemoveLine(String bomLineId) {
        return """
                {"changeAction":"REMOVE","bomLineId":"%s"}
                """.formatted(bomLineId);
    }

    static String mrpBody(String mpsId) {
        return """
                {"mpsId":"%s","remark":"集成测试 MRP 运行"}
                """.formatted(mpsId);
    }

    static String workOrderFromPlanned(String plannedOrderId) {
        return """
                {"plannedOrderId":"%s","remark":"集成测试工单"}
                """.formatted(plannedOrderId);
    }

    static String manualWorkOrder(String materialId, String plantId, double quantity,
                                  String startDate, String endDate) {
        return """
                {"materialId":"%s","plantId":"%s","quantity":%s,"plannedStartDate":"%s",
                 "plannedEndDate":"%s","remark":"集成测试手工工单"}
                """.formatted(materialId, plantId, quantity, startDate, endDate);
    }

    static String scheduleBody(String runId, String startDate) {
        return """
                {"runId":"%s","priorityRule":"DUE_DATE","startDate":"%s","horizonDays":30}
                """.formatted(runId, startDate);
    }

    static String capacityBody(String runId) {
        return """
                {"runId":"%s"}
                """.formatted(runId);
    }

    static String readId(MvcResult result) throws Exception {
        return new ObjectMapper().readTree(result.getResponse().getContentAsString())
                .path("data").path("id").asText();
    }

    static String readField(MvcResult result, String field) throws Exception {
        return new ObjectMapper().readTree(result.getResponse().getContentAsString())
                .path("data").path(field).asText();
    }

    static String readPath(MvcResult result, Object... path) throws Exception {
        var node = new ObjectMapper().readTree(result.getResponse().getContentAsString())
                .path("data");
        for (Object segment : path) {
            node = segment instanceof Integer index ? node.path(index)
                    : node.path(String.valueOf(segment));
        }
        return node.asText();
    }

    private static String nullable(String value) {
        return value == null ? "null" : '"' + value + '"';
    }
}
