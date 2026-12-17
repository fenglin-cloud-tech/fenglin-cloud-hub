package com.fenglin.cloud.common.tenant;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * 全链路租户上下文。由 TenantContextFilter 写入，业务代码只读。
 * 异步线程与消息消费必须显式透传（P0 仅覆盖同步请求，见 README 待办）。
 */
public final class TenantContext {

    private static final ThreadLocal<Holder> HOLDER = new ThreadLocal<>();

    private TenantContext() {
    }

    public static void set(String requestId, String tenantId, String userId, String userName,
                           Set<String> roles, Set<String> permissions, String clientId) {
        HOLDER.set(new Holder(requestId, tenantId, userId, userName,
                roles == null ? Set.of() : roles,
                permissions == null ? Set.of() : permissions,
                clientId));
    }

    public static void clear() {
        HOLDER.remove();
    }

    /**
     * 登录等开放入口在通过口令校验后补写操作人，供 PostgreSQL RLS 的 app.user_id 会话变量使用。
     * 不改变已存在的租户信息。
     */
    public static void setActor(String userId, String userName, String clientId) {
        Holder h = HOLDER.get();
        if (h == null) {
            set("", null, userId, userName, Set.of(), Set.of(), clientId);
            return;
        }
        HOLDER.set(new Holder(h.requestId, h.tenantId, userId, userName,
                h.roles, h.permissions, clientId == null ? h.clientId : clientId));
    }

    public static String requestId() {
        Holder h = HOLDER.get();
        return h == null ? "" : h.requestId;
    }

    public static String tenantId() {
        Holder h = HOLDER.get();
        return h == null ? null : h.tenantId;
    }

    public static String requireTenantId() {
        String tid = tenantId();
        if (tid == null || tid.isBlank()) {
            throw new IllegalStateException("tenant context missing");
        }
        return tid;
    }

    public static String userId() {
        Holder h = HOLDER.get();
        return h == null ? null : h.userId;
    }

    public static String userName() {
        Holder h = HOLDER.get();
        return h == null ? null : h.userName;
    }

    public static String clientId() {
        Holder h = HOLDER.get();
        return h == null ? null : h.clientId;
    }

    public static Set<String> roles() {
        Holder h = HOLDER.get();
        return h == null ? Set.of() : Collections.unmodifiableSet(h.roles);
    }

    public static Set<String> permissions() {
        Holder h = HOLDER.get();
        return h == null ? Set.of() : Collections.unmodifiableSet(h.permissions);
    }

    public static boolean hasPermission(String permission) {
        return permissions().contains(permission);
    }

    public static boolean isPlatformAdmin() {
        return roles().contains("PLATFORM_ADMIN");
    }

    private record Holder(String requestId, String tenantId, String userId, String userName,
                          Set<String> roles, Set<String> permissions, String clientId) {
        private Holder {
            roles = new LinkedHashSet<>(roles);
            permissions = new LinkedHashSet<>(permissions);
        }
    }
}
