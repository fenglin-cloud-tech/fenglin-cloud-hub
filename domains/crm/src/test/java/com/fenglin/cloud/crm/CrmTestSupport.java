package com.fenglin.cloud.crm;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * 客户域测试用身份头与 JSON 构造器：字段与 crm.yaml 契约保持一致。
 */
final class CrmTestSupport {

    static final String ALL_PERMISSIONS = "crm:account:read,crm:account:write,"
            + "crm:lead:read,crm:lead:write,crm:opportunity:read,crm:opportunity:write,"
            + "crm:quote:read,crm:quote:write,crm:quote:approve,crm:contract:read,"
            + "crm:contract:write,crm:order:read,crm:order:write,crm:order:confirm,"
            + "crm:order:ship,crm:member:read,crm:member:write,crm:campaign:read,"
            + "crm:campaign:write";

    private CrmTestSupport() {
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, String tenantId,
                                            String userId, String role, String... permissions) {
        return builder
                .header("X-FL-User", userId)
                .header("X-FL-User-Name", "客户域测试用户")
                .header("X-FL-Tenant", tenantId)
                .header("X-FL-Roles", role)
                .header("X-FL-Perms", String.join(",", permissions));
    }

    static String accountBody(String code, String name, String level, String parentAccountId) {
        return """
                {"code":%s,"name":"%s","shortName":"测试客户","industry":"装备制造",
                 "scale":"LARGE","region":"华东","level":"%s","status":"ACTIVE",
                 "ownerId":"u_test_sales","ownerName":"测试销售","parentAccountId":%s,
                 "tags":["集成测试","重点客户"],"phone":"021-60009001",
                 "website":"https://crm-test.example.com","taxNo":"91310000TESTCRM01",
                 "province":"上海市","city":"上海市","address":"上海市测试路 1 号",
                 "bankName":"测试银行","bankAccount":"1000 0000 0000 0009","bankBranch":"测试支行",
                 "source":"WEBSITE","remark":"集成测试客户"}
                """.formatted(nullable(code), name, level, nullable(parentAccountId));
    }

    static String contactBody(String name, boolean primary) {
        return """
                {"name":"%s","title":"采购经理","department":"采购部","phone":"021-60009002",
                 "mobile":"13800009002","email":"crm-contact@example.com","wechat":"crm_test",
                 "primary":%s,"status":"ACTIVE","remark":"集成测试联系人"}
                """.formatted(name, primary);
    }

    static String activityBody(String type, String subject) {
        return """
                {"type":"%s","subject":"%s","content":"集成测试活动内容"}
                """.formatted(type, subject);
    }

    static String leadBody(String name, String source, String estimatedAmount) {
        return """
                {"name":"%s","contactName":"测试联系人","contactPhone":"13800009003",
                 "contactEmail":"crm-lead@example.com","source":"%s","ownerId":"u_test_sales",
                 "ownerName":"测试销售","industry":"新能源","region":"华东","scale":"MEDIUM",
                 "estimatedAmount":%s,"remark":"集成测试线索"}
                """.formatted(name, source, estimatedAmount);
    }

    static String convertBody(String accountId, String opportunityName, String amount) {
        return """
                {"accountId":%s,"opportunityName":"%s","amount":%s,"ownerId":"u_test_sales",
                 "ownerName":"测试销售","remark":"线索转化集成测试"}
                """.formatted(nullable(accountId), opportunityName, amount);
    }

    static String opportunityBody(String name, String accountId, String amount) {
        return """
                {"name":"%s","accountId":"%s","amount":%s,"expectedCloseDate":"2027-03-31",
                 "ownerId":"u_test_sales","ownerName":"测试销售","competitor":"测试竞争对手",
                 "remark":"集成测试商机"}
                """.formatted(name, accountId, amount);
    }

    static String quoteBody(String accountId, String opportunityId, String discountRate,
                            double quantity, double listPrice, double unitPrice) {
        return """
                {"name":"集成测试报价","accountId":"%s","opportunityId":%s,
                 "validUntil":"2027-01-31","discountRate":%s,"ownerId":"u_test_sales",
                 "ownerName":"测试销售","remark":"集成测试报价",
                 "lines":[{"productCode":"PRD-TEST-001","productName":"测试产品","spec":"标准版",
                 "unit":"套","quantity":%s,"listPrice":%s,"unitPrice":%s}]}
                """.formatted(accountId, nullable(opportunityId), discountRate, quantity, listPrice,
                unitPrice);
    }

    static String contractBody(String name, String accountId, String amount, double first,
                               double second) {
        return """
                {"name":"%s","accountId":"%s","amount":%s,"startDate":"2026-12-18",
                 "endDate":"2027-12-31","ownerId":"u_test_sales","ownerName":"测试销售",
                 "remark":"集成测试合同",
                 "terms":[{"title":"交付范围","content":"按合同约定交付测试产品与服务"},
                 {"title":"违约责任","content":"按未履约金额的 10%% 承担违约责任"}],
                 "installments":[{"name":"首期","amount":%s,"dueDate":"2027-01-31"},
                 {"name":"尾期","amount":%s,"dueDate":"2027-06-30"}]}
                """.formatted(name, accountId, amount, first, second);
    }

    static String contractBodyWithTerms(String accountId, String amount) {
        return """
                {"name":"集成测试转合同","accountId":"%s","amount":%s,"startDate":"2026-12-18",
                 "endDate":"2027-12-31","terms":[{"title":"交付范围","content":"按报价单交付"}],
                 "installments":[{"name":"一次性","amount":%s,"dueDate":"2027-01-31"}]}
                """.formatted(accountId, amount, amount);
    }

    static String actionBody(String reason) {
        return """
                {"comment":"集成测试意见","reason":"%s"}
                """.formatted(reason);
    }

    // ---------------------------------------------------------------- 订单与履约

    static String orderBody(String name, String accountId, double quantity, double unitPrice) {
        return """
                {"name":"%s","accountId":"%s","orderDate":"2026-12-18","ownerId":"u_test_sales",
                 "ownerName":"测试销售","remark":"集成测试订单",
                 "lines":[{"productCode":"PRD-ORDER-001","productName":"测试订单产品",
                 "spec":"标准版","unit":"套","quantity":%s,"listPrice":%s,"unitPrice":%s}]}
                """.formatted(name, accountId, quantity, unitPrice, unitPrice);
    }

    static String allocateBody(String warehouseId) {
        return """
                {"warehouseId":"%s","warehouseName":"集成测试仓"}
                """.formatted(warehouseId);
    }

    static String shipBody(String warehouseId, String carrier) {
        return """
                {"warehouseId":"%s","warehouseName":"集成测试仓","carrier":"%s",
                 "trackingNo":"TRACK-0001","remark":"集成测试发货"}
                """.formatted(warehouseId, carrier);
    }

    static String receiveBody(String receiverName) {
        return """
                {"receiverName":"%s","remark":"集成测试签收"}
                """.formatted(receiverName);
    }

    static String returnBody(String orderLineId, double quantity, String reason) {
        return """
                {"reason":"%s","lines":[{"orderLineId":"%s","quantity":%s}]}
                """.formatted(reason, orderLineId, quantity);
    }

    static String paymentBody(double amount) {
        return """
                {"amount":%s,"method":"BANK_TRANSFER","remark":"集成测试回款"}
                """.formatted(amount);
    }

    static String invoiceBody(String invoiceNo, double amount) {
        return """
                {"invoiceNo":"%s","invoiceDate":"2026-12-18","amount":%s,"status":"ISSUED",
                 "remark":"集成测试发票"}
                """.formatted(invoiceNo, amount);
    }

    // ---------------------------------------------------------------- 会员与营销

    static String memberBody(String name, String mobile) {
        return """
                {"name":"%s","mobile":"%s","email":"crm-member@example.com","gender":"MALE",
                 "birthday":"1990-01-01","status":"ACTIVE","tags":["集成测试","新会员"],
                 "remark":"集成测试会员"}
                """.formatted(name, mobile);
    }

    static String pointsBody(String changeType, int points) {
        return """
                {"changeType":"%s","points":%s,"source":"TEST","businessNo":"BIZ-TEST-001",
                 "remark":"集成测试积分"}
                """.formatted(changeType, points);
    }

    static String levelBody(String levelCode, String reason) {
        return """
                {"levelCode":"%s","reason":"%s"}
                """.formatted(levelCode, reason);
    }

    static String couponBody(String name, String memberId, String validTo) {
        return """
                {"name":"%s","type":"AMOUNT","faceValue":100,"minAmount":500,"memberId":"%s",
                 "validFrom":"2026-12-01","validTo":"%s","remark":"集成测试优惠券"}
                """.formatted(name, memberId, validTo);
    }

    static String campaignBody(String name, String segmentId) {
        return """
                {"name":"%s","type":"PROMOTION","channel":"WECHAT","segmentId":%s,
                 "budget":30000,"startDate":"2026-12-18","endDate":"2027-01-31","goal":100,
                 "description":"集成测试营销活动"}
                """.formatted(name, nullable(segmentId));
    }

    static String campaignMemberBody(String memberId) {
        return """
                {"memberId":"%s","remark":"集成测试活动成员"}
                """.formatted(memberId);
    }

    static String metricBody(int impressions, int clicks, int leads, int conversions, double cost,
                             double revenue) {
        return """
                {"metricDate":"2026-12-18","impressions":%s,"clicks":%s,"leads":%s,
                 "conversions":%s,"cost":%s,"revenue":%s}
                """.formatted(impressions, clicks, leads, conversions, cost, revenue);
    }

    static String segmentBody(String name) {
        return """
                {"name":"%s","criteria":"total_points>=1000","memberCount":2,"status":"ACTIVE"}
                """.formatted(name);
    }

    static String marketingEventBody(String memberId, String campaignId) {
        return """
                {"memberId":"%s","campaignId":"%s","eventType":"CLICKED","channel":"WECHAT",
                 "occurredAt":"2026-12-18T10:00:00Z","payload":"{\\"link\\":\\"landing\\"}"}
                """.formatted(memberId, campaignId);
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
