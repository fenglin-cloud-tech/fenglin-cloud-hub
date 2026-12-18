package com.fenglin.cloud.mom;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * 制造域通用工具：租户上下文、ID 与单号生成、数量/工时精度、日期解析、状态与枚举标签。
 */
final class MomSupport {

    static final BigDecimal ZERO_QTY = new BigDecimal("0.0000");
    static final BigDecimal ZERO_MINUTE = new BigDecimal("0.00");

    static final Set<String> MATERIAL_CATEGORIES =
            Set.of("RAW", "SEMI_FINISHED", "FINISHED", "PACKAGING");
    static final Set<String> MATERIAL_TYPES = Set.of("MAKE", "BUY");
    static final Set<String> SOURCE_TYPES = Set.of("LOCAL", "SCM");
    static final Set<String> PLANNING_STRATEGIES = Set.of("MTS", "MTO");
    static final Set<String> ACTIVE_STATUSES = Set.of("ACTIVE", "DISABLED");
    static final Set<String> BOM_STATUSES = Set.of("DRAFT", "RELEASED", "OBSOLETE");
    static final Set<String> ROUTING_STATUSES = Set.of("DRAFT", "RELEASED", "OBSOLETE");
    static final Set<String> ECN_TYPES = Set.of("BOM", "ROUTING", "BOTH");
    static final Set<String> ECN_STATUSES =
            Set.of("DRAFT", "PENDING", "APPROVED", "REJECTED", "EFFECTIVE");
    static final Set<String> ECN_ACTIONS = Set.of("ADD", "UPDATE", "REMOVE");
    static final Set<String> MPS_STATUSES = Set.of("DRAFT", "RELEASED", "CLOSED");
    static final Set<String> MRP_STATUSES = Set.of("COMPLETED", "FAILED");
    static final Set<String> PLANNED_ORDER_STATUSES = Set.of("PLANNED", "CONVERTED", "CANCELLED");
    static final Set<String> ORDER_TYPES = Set.of("MAKE", "BUY");
    static final Set<String> ORDER_STATUSES =
            Set.of("DRAFT", "RELEASED", "IN_PROGRESS", "COMPLETED", "CLOSED", "CANCELLED");
    static final Set<String> PRIORITY_RULES = Set.of("DUE_DATE", "PRIORITY", "FIFO");
    static final Set<String> CALENDAR_STATUSES = Set.of("WORKING", "HOLIDAY");

    private MomSupport() {
    }

    static String requireTenant() {
        String tenantId = TenantContext.tenantId();
        if (tenantId == null || tenantId.isBlank()) {
            throw ApiException.unauthorized("尚未选择租户，请先完成租户选择");
        }
        return tenantId;
    }

    static String operatorId() {
        String userId = TenantContext.userId();
        return userId == null || userId.isBlank() ? "system" : userId;
    }

    static String operatorName() {
        String name = TenantContext.userName();
        return name == null || name.isBlank() ? operatorId() : name;
    }

    static String id(String prefix) {
        return prefix + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }

    static BigDecimal qty(BigDecimal value) {
        return (value == null ? ZERO_QTY : value).setScale(4, RoundingMode.HALF_UP);
    }

    static BigDecimal minutes(BigDecimal value) {
        return (value == null ? ZERO_MINUTE : value).setScale(2, RoundingMode.HALF_UP);
    }

    static BigDecimal percent(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }

    static BigDecimal positive(BigDecimal value, String field) {
        if (value == null || value.signum() <= 0) {
            throw ApiException.badRequest(field + "必须大于 0");
        }
        return qty(value);
    }

    static BigDecimal nonNegative(BigDecimal value, String field) {
        if (value == null) {
            return ZERO_QTY;
        }
        if (value.signum() < 0) {
            throw ApiException.badRequest(field + "不能为负数");
        }
        return qty(value);
    }

    static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String requireText(String value, String field) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            throw ApiException.badRequest(field + "不能为空");
        }
        return trimmed;
    }

    static LocalDate date(String value, String field, LocalDate fallback) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            return fallback;
        }
        try {
            return LocalDate.parse(trimmed);
        } catch (DateTimeParseException ex) {
            throw ApiException.badRequest(field + " 必须为 yyyy-MM-dd 格式：" + value);
        }
    }

    static String enumValue(String value, Set<String> allowed, String field, String fallback) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            if (fallback == null) {
                throw ApiException.badRequest(field + "不能为空");
            }
            return fallback;
        }
        String resolved = trimmed.toUpperCase();
        if (!allowed.contains(resolved)) {
            throw ApiException.badRequest(field + " 取值非法：" + value);
        }
        return resolved;
    }

    static int intValue(Integer value, int fallback, String field, int min, int max) {
        int resolved = value == null ? fallback : value;
        if (resolved < min || resolved > max) {
            throw ApiException.badRequest(field + " 取值范围为 " + min + "-" + max);
        }
        return resolved;
    }

    static int page(String value) {
        int page = parseInt(value, 1, "page");
        if (page < 1) {
            throw ApiException.badRequest("page 必须大于等于 1");
        }
        return page;
    }

    static int size(String value) {
        int size = parseInt(value, 20, "size");
        if (size < 1 || size > 200) {
            throw ApiException.badRequest("size 取值范围为 1-200");
        }
        return size;
    }

    private static int parseInt(String value, int fallback, String field) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException ex) {
            throw ApiException.badRequest(field + " 必须为整数：" + value);
        }
    }

    static String iso(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toInstant().toString();
    }

    static String iso(Instant instant) {
        return instant == null ? null : instant.toString();
    }

    static String dateText(LocalDate date) {
        return date == null ? null : date.toString();
    }

    static Timestamp now() {
        return Timestamp.from(Instant.now());
    }

    static String materialCategoryLabel(String category) {
        return switch (category == null ? "" : category) {
            case "RAW" -> "原材料";
            case "SEMI_FINISHED" -> "半成品";
            case "FINISHED" -> "成品";
            case "PACKAGING" -> "包装物";
            default -> category;
        };
    }

    static String materialTypeLabel(String type) {
        return "BUY".equals(type) ? "外购" : "自制";
    }

    static String statusLabel(String status) {
        return switch (status == null ? "" : status) {
            case "DRAFT" -> "草稿";
            case "RELEASED" -> "已发布";
            case "OBSOLETE" -> "已失效";
            case "PENDING" -> "待审批";
            case "APPROVED" -> "已审批";
            case "REJECTED" -> "已驳回";
            case "EFFECTIVE" -> "已生效";
            case "PLANNED" -> "已计划";
            case "CONVERTED" -> "已转工单";
            case "CANCELLED" -> "已取消";
            case "CLOSED" -> "已关闭";
            case "COMPLETED" -> "已完成";
            case "IN_PROGRESS" -> "执行中";
            case "ACTIVE" -> "启用";
            case "DISABLED" -> "停用";
            default -> status;
        };
    }

    static String orderStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case "DRAFT" -> "草稿";
            case "RELEASED" -> "已下达";
            case "IN_PROGRESS" -> "执行中";
            case "COMPLETED" -> "已完工";
            case "CLOSED" -> "已关闭";
            case "CANCELLED" -> "已取消";
            default -> status;
        };
    }

    static ApiException conflict(String message) {
        return new ApiException("FL100409", message, HttpStatus.CONFLICT);
    }

    static <T> List<T> emptyIfNull(List<T> items) {
        return items == null ? List.of() : items;
    }
}
