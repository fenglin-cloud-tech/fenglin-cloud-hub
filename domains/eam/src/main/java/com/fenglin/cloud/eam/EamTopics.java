package com.fenglin.cloud.eam;

/**
 * 固定资产领域事件 topic：与 ecosystem/contracts/events 下的 v1 schema 一一对应。
 */
final class EamTopics {

    /** 月度折旧计提完成，由财务会计消费生成折旧凭证。 */
    static final String DEPRECIATION_RUN = "fl.eam.depreciation.run.v1";

    private EamTopics() {
    }
}
