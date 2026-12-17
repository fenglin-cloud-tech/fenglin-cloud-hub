package com.fenglin.cloud.oac;

/**
 * 协同办公领域事件 topic：与 ecosystem/contracts/events 下的 v1 schema 一一对应。
 */
final class OacTopics {

    /** 公告首次发布，工作台与消息中心据此生成通知。 */
    static final String ANNOUNCEMENT_PUBLISHED = "fl.oac.announcement.published.v1";

    /** 会议预约创建，参会人与会议室看板据此生成日程与提醒。 */
    static final String MEETING_CREATED = "fl.oac.meeting.created.v1";

    /** 任务指派，工作台统一待办据此生成待办项。 */
    static final String TASK_ASSIGNED = "fl.oac.task.assigned.v1";

    private OacTopics() {
    }
}
