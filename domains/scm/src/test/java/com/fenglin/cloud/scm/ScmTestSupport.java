package com.fenglin.cloud.scm;

import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.test.web.servlet.MvcResult;

/**
 * 供应链测试用身份头与 JSON 构造器：字段与 scm.yaml 契约保持一致。
 */
final class ScmTestSupport {

    static final String ALL_PERMISSIONS = "scm:supplier:read,scm:supplier:write,"
            + "scm:supplier:approve,scm:purchase:read,scm:purchase:write,scm:purchase:approve,"
            + "scm:inventory:read,scm:inventory:write,scm:inventory:adjust";

    private ScmTestSupport() {
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, String tenantId,
                                            String userId, String role, String... permissions) {
        return builder
                .header("X-FL-User", userId)
                .header("X-FL-User-Name", "供应链测试用户")
                .header("X-FL-Tenant", tenantId)
                .header("X-FL-Roles", role)
                .header("X-FL-Perms", String.join(",", permissions));
    }

    static String supplierBody(String code, String name, String categoryId, String level) {
        return """
                {"code":%s,"name":"%s","categoryId":%s,"level":"%s","taxNo":"91310000TESTSCM01",
                 "contactName":"测试联系人","contactPhone":"021-60009999",
                 "contactEmail":"scm-test@example.com","address":"测试地址",
                 "bankName":"测试银行","bankAccount":"1000 0000 0000 0001",
                 "paymentTerms":"月结 30 天","remark":"集成测试供应商"}
                """.formatted(nullable(code), name, nullable(categoryId), level);
    }

    static String evaluationBody(String periodNo, double delivery, double quality, double price,
                                 double service) {
        return """
                {"periodNo":"%s","deliveryScore":%s,"qualityScore":%s,"priceScore":%s,
                 "serviceScore":%s,"remark":"集成测试评估"}
                """.formatted(periodNo, delivery, quality, price, service);
    }

    static String requisitionBody(String title, String materialId, String materialCode,
                                 String materialName, String unit, double quantity,
                                 double estimatedPrice) {
        return """
                {"title":"%s","departmentId":"dept_test","departmentName":"测试部门",
                 "applicant":"测试申请人","requiredDate":"2026-12-28","currency":"CNY",
                 "remark":"集成测试请购","lines":[{"materialId":%s,"materialCode":"%s",
                 "materialName":"%s","spec":"测试规格","unit":"%s","quantity":%s,
                 "estimatedUnitPrice":%s}]}
                """.formatted(title, nullable(materialId), materialCode, materialName, unit,
                quantity, estimatedPrice);
    }

    static String rfqBody(String requisitionId, String title) {
        return """
                {"requisitionId":"%s","title":"%s","deadline":"2026-12-20","buyer":"测试采购员",
                 "remark":"集成测试询价"}
                """.formatted(requisitionId, title);
    }

    static String quoteBody(String supplierId, String materialId, String materialCode,
                            String materialName, double quantity, double unitPrice,
                            int leadDays) {
        return """
                {"supplierId":"%s","leadDays":%d,"validUntil":"2026-12-31","remark":"集成测试报价",
                 "lines":[{"materialId":%s,"materialCode":"%s","materialName":"%s","unit":"个",
                 "quantity":%s,"unitPrice":%s}]}
                """.formatted(supplierId, leadDays, nullable(materialId), materialCode,
                materialName, quantity, unitPrice);
    }

    static String orderBody(String supplierId, String contractId, String materialId,
                            String materialCode, String materialName, double quantity,
                            double unitPrice) {
        return """
                {"supplierId":"%s","contractId":%s,"orderDate":"2026-12-18",
                 "expectedDate":"2026-12-25","currency":"CNY","paymentTerms":"月结 30 天",
                 "remark":"集成测试直采订单","lines":[{"materialId":%s,"materialCode":"%s",
                 "materialName":"%s","spec":"测试规格","unit":"个","quantity":%s,
                 "unitPrice":%s}]}
                """.formatted(supplierId, nullable(contractId), nullable(materialId), materialCode,
                materialName, quantity, unitPrice);
    }

    static String receiptBody(String type, String warehouseId, String orderLineId, double quantity,
                              String batchNo, String locationId) {
        return """
                {"type":"%s","warehouseId":"%s","receiptDate":"2026-12-18","remark":"集成测试收货",
                 "lines":[{"orderLineId":"%s","quantity":%s,"batchNo":%s,"locationId":%s,
                 "remark":"测试到货"}]}
                """.formatted(type, warehouseId, orderLineId, quantity, nullable(batchNo),
                nullable(locationId));
    }

    static String materialBody(String sku, String name, String unit, double safetyStock) {
        return """
                {"sku":"%s","name":"%s","spec":"测试规格","unit":"%s","category":"测试物料",
                 "batchManaged":false,"safetyStock":%s,"status":"ACTIVE"}
                """.formatted(sku, name, unit, safetyStock);
    }

    static String warehouseBody(String code, String name) {
        return """
                {"code":"%s","name":"%s","address":"测试仓库地址","manager":"测试仓管",
                 "status":"ACTIVE"}
                """.formatted(code, name);
    }

    static String locationBody(String code, String name) {
        return """
                {"code":"%s","name":"%s","status":"ACTIVE"}
                """.formatted(code, name);
    }

    static String issueBody(String materialId, String warehouseId, String locationId,
                            double quantity) {
        return """
                {"materialId":"%s","warehouseId":"%s","locationId":%s,"quantity":%s,
                 "sourceType":"PRODUCTION","sourceRef":"wo_test_001","remark":"集成测试领用"}
                """.formatted(materialId, warehouseId, nullable(locationId), quantity);
    }

    static String transferBody(String materialId, String fromWarehouseId, String toWarehouseId,
                               String toLocationId, double quantity) {
        return """
                {"materialId":"%s","fromWarehouseId":"%s","toWarehouseId":"%s",
                 "toLocationId":%s,"quantity":%s,"remark":"集成测试调拨"}
                """.formatted(materialId, fromWarehouseId, toWarehouseId, nullable(toLocationId),
                quantity);
    }

    static String reserveBody(String materialId, String warehouseId, double quantity) {
        return """
                {"materialId":"%s","warehouseId":"%s","quantity":%s,"sourceType":"SALES_ORDER",
                 "sourceRef":"so_test_001","remark":"集成测试预留"}
                """.formatted(materialId, warehouseId, quantity);
    }

    static String stocktakeBody(String warehouseId, String name) {
        return """
                {"warehouseId":"%s","name":"%s","plannedDate":"2026-12-18","remark":"集成测试盘点"}
                """.formatted(warehouseId, name);
    }

    static String countBody(double countedQuantity) {
        return """
                {"countedQuantity":"%s","remark":"实盘录入"}
                """.formatted(countedQuantity);
    }

    static String actionBody(String reason) {
        return """
                {"comment":"集成测试意见","reason":"%s"}
                """.formatted(reason);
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
        var node = new ObjectMapper().readTree(result.getResponse().getContentAsString()).path("data");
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
