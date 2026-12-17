package com.fenglin.cloud.grc;

import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * 合同测试用身份头：模拟网关完成认证后注入的受信头。
 */
final class GrcTestSupport {

    static final String ALL_PERMISSIONS = "grc:read,grc:contract:write,grc:contract:approve,"
            + "grc:contract:sign,grc:contract:archive";

    private GrcTestSupport() {
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder builder, String tenantId,
                                            String userId, String role, String... permissions) {
        return builder
                .header("X-FL-User", userId)
                .header("X-FL-User-Name", "合同测试用户")
                .header("X-FL-Tenant", tenantId)
                .header("X-FL-Roles", role)
                .header("X-FL-Perms", String.join(",", permissions));
    }
}
