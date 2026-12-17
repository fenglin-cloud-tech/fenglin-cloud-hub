package com.fenglin.cloud.grc;

/**
 * 合同领域事件 topic：与 ecosystem/contracts/events 下的 v1 schema 一一对应。
 */
final class GrcTopics {

    /** 合同起草完成。 */
    static final String CONTRACT_CREATED = "fl.grc.contract.created.v1";

    /** 合同审批通过。 */
    static final String CONTRACT_APPROVED = "fl.grc.contract.approved.v1";

    /** 合同签署完成。 */
    static final String CONTRACT_SIGNED = "fl.grc.contract.signed.v1";

    /** 合同即将到期，需要评估续签。 */
    static final String RENEWAL_DUE = "fl.grc.contract.renewal.due.v1";

    /** 合同终止。 */
    static final String CONTRACT_TERMINATED = "fl.grc.contract.terminated.v1";

    private GrcTopics() {
    }
}
