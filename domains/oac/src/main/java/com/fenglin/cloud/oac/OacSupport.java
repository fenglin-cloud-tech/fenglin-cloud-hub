package com.fenglin.cloud.oac;

import com.fenglin.cloud.common.api.ApiException;
import com.fenglin.cloud.common.tenant.TenantContext;
import org.springframework.http.HttpStatus;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Set;
import java.util.UUID;

/**
 * 协同办公域通用校验与工具方法：租户上下文、状态枚举、时间解析、分页与标签。
 */
final class OacSupport {

    static final String ANNOUNCEMENT_DRAFT = "DRAFT";
    static final String ANNOUNCEMENT_PUBLISHED = "PUBLISHED";
    static final String ANNOUNCEMENT_WITHDRAWN = "WITHDRAWN";
    static final Set<String> ANNOUNCEMENT_STATUSES = Set.of(ANNOUNCEMENT_DRAFT,
            ANNOUNCEMENT_PUBLISHED, ANNOUNCEMENT_WITHDRAWN);

    static final String VISIBILITY_PUBLIC = "PUBLIC";
    static final String VISIBILITY_DEPARTMENT = "DEPARTMENT";
    static final String VISIBILITY_PRIVATE = "PRIVATE";
    static final Set<String> VISIBILITIES = Set.of(VISIBILITY_PUBLIC, VISIBILITY_DEPARTMENT,
            VISIBILITY_PRIVATE);

    static final String MEETING_BOOKED = "BOOKED";
    static final String MEETING_CANCELLED = "CANCELLED";
    static final String MEETING_FINISHED = "FINISHED";
    static final Set<String> MEETING_STATUSES = Set.of(MEETING_BOOKED, MEETING_CANCELLED,
            MEETING_FINISHED);

    static final String TASK_TODO = "TODO";
    static final String TASK_IN_PROGRESS = "IN_PROGRESS";
    static final String TASK_REVIEW = "REVIEW";
    static final String TASK_DONE = "DONE";
    static final String TASK_CANCELLED = "CANCELLED";
    static final Set<String> TASK_STATUSES = Set.of(TASK_TODO, TASK_IN_PROGRESS, TASK_REVIEW,
            TASK_DONE, TASK_CANCELLED);

    static final Set<String> TASK_TYPES = Set.of("PERSONAL", "TEAM");
    static final Set<String> SCHEDULE_TYPES = Set.of("PERSONAL", "TEAM");
    static final Set<String> PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH");
    static final Set<String> ATTACHMENT_BIZ_TYPES = Set.of("ANNOUNCEMENT", "DOCUMENT", "MEETING",
            "TASK", "ARCHIVE_RECORD", "KNOWLEDGE_ARTICLE");

    static final String ARCHIVE_LEVEL_CASE_FILE = "CASE_FILE";
    static final String ARCHIVE_LEVEL_DOCUMENT = "DOCUMENT";
    static final Set<String> ARCHIVE_LEVELS = Set.of(ARCHIVE_LEVEL_CASE_FILE,
            ARCHIVE_LEVEL_DOCUMENT);

    static final String SECURITY_PUBLIC = "PUBLIC";
    static final String SECURITY_INTERNAL = "INTERNAL";
    static final String SECURITY_CONFIDENTIAL = "CONFIDENTIAL";
    static final Set<String> SECURITY_LEVELS = Set.of(SECURITY_PUBLIC, SECURITY_INTERNAL,
            SECURITY_CONFIDENTIAL);

    static final String ARCHIVE_DRAFT = "DRAFT";
    static final String ARCHIVE_ARCHIVED = "ARCHIVED";
    static final String ARCHIVE_DESTROYED = "DESTROYED";
    static final Set<String> ARCHIVE_STATUSES = Set.of(ARCHIVE_DRAFT, ARCHIVE_ARCHIVED,
            ARCHIVE_DESTROYED);

    static final String BORROW_PENDING = "PENDING";
    static final String BORROW_APPROVED = "APPROVED";
    static final String BORROW_REJECTED = "REJECTED";
    static final String BORROW_RETURNED = "RETURNED";
    static final Set<String> BORROW_STATUSES = Set.of(BORROW_PENDING, BORROW_APPROVED,
            BORROW_REJECTED, BORROW_RETURNED);

    static final String RETENTION_ACTIVE = "ACTIVE";
    static final String RETENTION_EXPIRING = "EXPIRING";
    static final String RETENTION_EXPIRED = "EXPIRED";
    static final int RETENTION_WARNING_DAYS = 90;

    static final String KNOWLEDGE_DRAFT = "DRAFT";
    static final String KNOWLEDGE_IN_REVIEW = "IN_REVIEW";
    static final String KNOWLEDGE_PUBLISHED = "PUBLISHED";
    static final String KNOWLEDGE_REJECTED = "REJECTED";
    static final Set<String> KNOWLEDGE_STATUSES = Set.of(KNOWLEDGE_DRAFT, KNOWLEDGE_IN_REVIEW,
            KNOWLEDGE_PUBLISHED, KNOWLEDGE_REJECTED);
    static final Set<String> KNOWLEDGE_SPACE_STATUSES = Set.of("ACTIVE", "ARCHIVED");

    private OacSupport() {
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
        if (name != null && !name.isBlank()) {
            return name;
        }
        return operatorId();
    }

    static boolean isPlatformAdmin() {
        return TenantContext.isPlatformAdmin();
    }

    static boolean canWrite(String permission) {
        return TenantContext.hasPermission(permission);
    }

    static String id(String prefix) {
        return prefix + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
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

    static String requireText(String value, String field, int maxLength) {
        String trimmed = requireText(value, field);
        if (trimmed.length() > maxLength) {
            throw ApiException.badRequest(field + " 长度不能超过 " + maxLength + " 个字符");
        }
        return trimmed;
    }

    static String optionalText(String value, int maxLength, String field) {
        String trimmed = trimToNull(value);
        if (trimmed != null && trimmed.length() > maxLength) {
            throw ApiException.badRequest(field + " 长度不能超过 " + maxLength + " 个字符");
        }
        return trimmed;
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

    static LocalDateTime dateTime(String value, String field) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            throw ApiException.badRequest(field + "不能为空");
        }
        try {
            return LocalDateTime.parse(trimmed);
        } catch (DateTimeParseException ignored) {
            // 继续尝试带时区偏移的 ISO-8601 写法
        }
        try {
            return OffsetDateTime.parse(trimmed).toLocalDateTime();
        } catch (DateTimeParseException ex) {
            throw ApiException.badRequest(field + " 必须为 ISO-8601 日期时间：" + value);
        }
    }

    static LocalDate dateOrNull(String value, String field) {
        String trimmed = trimToNull(value);
        if (trimmed == null) {
            return null;
        }
        try {
            return LocalDate.parse(trimmed);
        } catch (DateTimeParseException ex) {
            throw ApiException.badRequest(field + " 必须为 yyyy-MM-dd 格式：" + value);
        }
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
        if (size < 1 || size > 100) {
            throw ApiException.badRequest("size 取值范围为 1-100");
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

    static Timestamp timestamp(LocalDateTime value) {
        return value == null ? null : Timestamp.valueOf(value);
    }

    static LocalDateTime dateTime(Timestamp value) {
        return value == null ? null : value.toLocalDateTime();
    }

    static String iso(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toInstant().toString();
    }

    static String iso(LocalDateTime value) {
        return value == null ? null : value.toString();
    }

    static String text(LocalDate value) {
        return value == null ? null : value.toString();
    }

    static String announcementStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case ANNOUNCEMENT_DRAFT -> "草稿";
            case ANNOUNCEMENT_PUBLISHED -> "已发布";
            case ANNOUNCEMENT_WITHDRAWN -> "已撤回";
            default -> status;
        };
    }

    static String visibilityLabel(String visibility) {
        return switch (visibility == null ? "" : visibility) {
            case VISIBILITY_PUBLIC -> "公开";
            case VISIBILITY_DEPARTMENT -> "部门可见";
            case VISIBILITY_PRIVATE -> "私有";
            default -> visibility;
        };
    }

    static String meetingStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case MEETING_BOOKED -> "已预约";
            case MEETING_CANCELLED -> "已取消";
            case MEETING_FINISHED -> "已结束";
            default -> status;
        };
    }

    static String taskStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case TASK_TODO -> "待处理";
            case TASK_IN_PROGRESS -> "进行中";
            case TASK_REVIEW -> "待验收";
            case TASK_DONE -> "已完成";
            case TASK_CANCELLED -> "已取消";
            default -> status;
        };
    }

    static String archiveLevelLabel(String level) {
        return switch (level == null ? "" : level) {
            case ARCHIVE_LEVEL_CASE_FILE -> "案卷";
            case ARCHIVE_LEVEL_DOCUMENT -> "文件";
            default -> level;
        };
    }

    static String securityLevelLabel(String level) {
        return switch (level == null ? "" : level) {
            case SECURITY_PUBLIC -> "公开";
            case SECURITY_INTERNAL -> "内部";
            case SECURITY_CONFIDENTIAL -> "机密";
            default -> level;
        };
    }

    static String archiveStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case ARCHIVE_DRAFT -> "待归档";
            case ARCHIVE_ARCHIVED -> "已归档";
            case ARCHIVE_DESTROYED -> "已销毁";
            default -> status;
        };
    }

    static String borrowStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case BORROW_PENDING -> "待审批";
            case BORROW_APPROVED -> "借阅中";
            case BORROW_REJECTED -> "已驳回";
            case BORROW_RETURNED -> "已归还";
            default -> status;
        };
    }

    static String retentionStateLabel(String state) {
        return switch (state == null ? "" : state) {
            case RETENTION_ACTIVE -> "保管中";
            case RETENTION_EXPIRING -> "临近到期";
            case RETENTION_EXPIRED -> "已到期";
            default -> state;
        };
    }

    static String knowledgeStatusLabel(String status) {
        return switch (status == null ? "" : status) {
            case KNOWLEDGE_DRAFT -> "草稿";
            case KNOWLEDGE_IN_REVIEW -> "审核中";
            case KNOWLEDGE_PUBLISHED -> "已发布";
            case KNOWLEDGE_REJECTED -> "已驳回";
            default -> status;
        };
    }

    static String accessActionLabel(String action) {
        return switch (action == null ? "" : action) {
            case "VIEW" -> "查看";
            case "CREATE" -> "建档";
            case "UPDATE" -> "更新";
            case "ARCHIVE" -> "归档";
            case "BORROW_REQUEST" -> "借阅申请";
            case "BORROW_APPROVE" -> "借阅审批通过";
            case "BORROW_REJECT" -> "借阅驳回";
            case "RETURN" -> "归还";
            case "RENEW" -> "续期";
            default -> action;
        };
    }

    /**
     * 保管期状态：未归档返回 null；到期日早于今天为已到期，落在预警窗口内为临近到期。
     */
    static String retentionState(String status, LocalDate retentionUntil, LocalDate today,
                                 int warningDays) {
        if (!ARCHIVE_ARCHIVED.equals(status) || retentionUntil == null) {
            return null;
        }
        if (retentionUntil.isBefore(today)) {
            return RETENTION_EXPIRED;
        }
        if (!retentionUntil.isAfter(today.plusDays(warningDays))) {
            return RETENTION_EXPIRING;
        }
        return RETENTION_ACTIVE;
    }

    static long daysUntil(LocalDate target, LocalDate today) {
        return target == null ? 0 : java.time.temporal.ChronoUnit.DAYS.between(today, target);
    }

    static ApiException conflict(String message) {
        return new ApiException("FL100409", message, HttpStatus.CONFLICT);
    }
}
