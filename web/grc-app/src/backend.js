// 真实接口适配层：把 /api/grc/** 的契约出参转换为组件视图模型，并把表单字段翻译为契约入参。
// 契约文件 ecosystem/contracts/openapi/grc.yaml 由后端团队维护；本层对常见字段命名做兼容映射
// （contractNo/code、counterparty/customer、expireDate/endDate 等），路径保持 /api/grc/** 的 REST 布局。

import {
  AUDIT_CONTROL_STATUS_MAP,
  AUDIT_ISSUE_SEVERITY_MAP,
  AUDIT_ISSUE_STATUS_MAP,
  AUDIT_PLAN_STATUS_MAP,
  AUDIT_WORKPAPER_STATUS_MAP,
  CLAUSE_RISK_MAP,
  CONSULTATION_PRIORITY_MAP,
  CONSULTATION_STATUS_MAP,
  CONTRACT_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  IP_STATUS_MAP,
  IP_TYPE_LABELS,
  LAWYER_STATUS_MAP,
  LEGAL_CASE_STAGE_MAP,
  LEGAL_CASE_TYPE_LABELS,
  LEGAL_FEE_STATUS_MAP,
  LEGAL_FEE_TYPE_LABELS,
  LEGAL_RISK_STATUS_MAP,
  MILESTONE_STATUS_MAP,
  PARTY_TYPE_LABELS,
  RISK_LEVEL_MAP,
  WHISTLE_CHANNEL_LABELS,
  WHISTLE_STATUS_MAP
} from './constants'
import { daysUntil } from './format'

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function pickFirst(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '')
}

// 后端状态机以 SIGNED/PERFORMING 表示执行中，前端视图沿用 ACTIVE 统一展示与动作判断。
const STATUS_ALIASES = { SIGNED: 'ACTIVE', PERFORMING: 'ACTIVE' }

function normalizeStatus(value) {
  const status = value || 'DRAFT'
  return STATUS_ALIASES[status] || status
}

// 后端合同类型编码为 CTR-SALES / CTR-PURCHASE，视图层以分类 SALES / PURCHASE 展示。
function categoryOf(value) {
  const text = String(value || '').toUpperCase()
  return text.startsWith('CTR-') ? text.slice(4) : text
}

function toIsoDateTime(value) {
  const text = String(value || '').trim()
  if (!text) {
    return null
  }
  if (text.length === 10) {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`
    // 当天日期取当前时刻，历史/未来日期按本地中午落库，保证同日动作的时间线顺序正确
    if (text === today) {
      return now.toISOString()
    }
    const local = new Date(`${text}T12:00:00`)
    return Number.isNaN(local.getTime()) ? `${text}T00:00:00Z` : local.toISOString()
  }
  return text
}

const APPROVAL_NODE_LABELS = { SUBMIT: '提交审批', APPROVE: '审批通过', REJECT: '审批驳回' }
const APPROVAL_STATUS = { APPROVE: 'APPROVED', REJECT: 'REJECTED', SUBMIT: 'APPROVED' }
const SIGN_METHODS = { INTERNAL: 'ESIGN', SCAN: 'PAPER', ESIGN: 'ESIGN', PAPER: 'PAPER' }

function pageOf(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length, page: 1, size: payload.length }
  }
  return payload || {}
}

function listItems(payload) {
  if (Array.isArray(payload)) {
    return payload
  }
  const page = pageOf(payload)
  return page.items || page.records || []
}

export function toClause(item, index = 0) {
  const risk = item.risk || item.riskLevel || 'LOW'
  return {
    id: item.id || item.clauseId || `cl_${index}`,
    code: text(pickFirst(item.code, item.clauseNo, item.id)),
    title: text(pickFirst(item.title, item.name, '合同条款')),
    category: text(pickFirst(item.category, item.clauseType, '通用条款')),
    risk,
    riskLabel: item.riskLabel || item.riskLevelLabel || CLAUSE_RISK_MAP[risk]?.label || '低风险',
    content: text(pickFirst(item.content, item.text, item.summary)),
    required: Boolean(item.required),
    usageCount: num(item.usageCount)
  }
}

export function toAttachment(item, index = 0) {
  return {
    id: item.id || `att_${index}`,
    name: item.name || item.fileName || '附件',
    size: item.size || item.fileSize || '—',
    type: item.type || text(item.name || item.fileName).split('.').pop(),
    uploadedAt: item.uploadedAt || item.createdAt || '',
    placeholder: item.placeholder !== false
  }
}

export function toApproval(item, index = 0) {
  const action = item.action || item.type
  const status =
    item.status ||
    APPROVAL_STATUS[action] ||
    (item.decision === 'APPROVE' ? 'APPROVED' : item.decision === 'REJECT' ? 'REJECTED' : 'PENDING')
  return {
    id: item.id || `ap_${index}`,
    node: text(pickFirst(item.node, item.step, item.nodeName, APPROVAL_NODE_LABELS[action], '审批节点')),
    approver: text(pickFirst(item.approver, item.approverName, item.operator)),
    status,
    comment: text(item.comment || item.opinion || item.remark),
    at: text(pickFirst(item.at, item.approvedAt, item.createdAt))
  }
}

export function toSignature(item, index = 0) {
  return {
    id: item.id || `sg_${index}`,
    party: text(pickFirst(item.party, item.partyName, item.signerParty, '签署方')),
    signer: text(pickFirst(item.signer, item.signerName, item.operator)),
    method: SIGN_METHODS[item.signType || item.method || item.signMethod] || 'ESIGN',
    status: item.status || 'SIGNED',
    signedAt: text(pickFirst(item.signedAt, item.at, item.createdAt))
  }
}

export function toMilestone(item, index = 0) {
  const status = item.status || 'PENDING'
  return {
    id: item.id || `ms_${index}`,
    name: text(pickFirst(item.name, item.title, '履约里程碑')),
    plannedDate: text(pickFirst(item.plannedDate, item.dueDate, item.planDate)),
    actualDate: text(pickFirst(item.actualDate, item.completedAt)),
    status,
    statusLabel: item.statusLabel || MILESTONE_STATUS_MAP[status]?.label || status,
    owner: text(pickFirst(item.owner, item.ownerName)),
    amount: num(pickFirst(item.amount, item.value)),
    remark: text(item.remark)
  }
}

export function toTimelineItem(item, index = 0) {
  return {
    id: item.id || `tl_${index}`,
    at: text(pickFirst(item.at, item.occurredAt, item.createdAt, item.eventDate)),
    type: item.type || item.eventType || item.action || 'EVENT',
    title: text(pickFirst(item.title, item.eventLabel, item.actionLabel, '合同动态')),
    operator: text(pickFirst(item.operator, item.operatorName)),
    detail: text(pickFirst(item.detail, item.remark, item.comment))
  }
}

export function toChange(item, index = 0) {
  return {
    id: item.id || `chg_${index}`,
    type: item.type || item.changeType || 'CHANGE',
    summary: text(pickFirst(item.summary, item.title, item.reason, '合同变更')),
    oldAmount: num(pickFirst(item.oldAmount, item.amountBefore)),
    newAmount: num(pickFirst(item.newAmount, item.amountAfter)),
    oldExpireDate: text(pickFirst(item.oldExpireDate, item.expireDateBefore)),
    newExpireDate: text(pickFirst(item.newExpireDate, item.expireDateAfter)),
    operator: text(pickFirst(item.operator, item.operatorName)),
    at: text(pickFirst(item.at, item.occurredAt, item.createdAt)),
    remark: text(item.remark)
  }
}

export function toContract(raw) {
  if (!raw) {
    return null
  }
  const counterparty = raw.counterparty || raw.party || {}
  const type = categoryOf(raw.typeCode || raw.type || raw.contractType) || 'SALES'
  const status = normalizeStatus(raw.status)
  const expireDate = text(pickFirst(raw.expireDate, raw.endDate, raw.expiryDate))
  const daysRemaining = daysUntil(expireDate)
  return {
    id: raw.id || raw.contractId || '',
    contractNo: text(pickFirst(raw.contractNo, raw.code, raw.number, raw.no)),
    name: text(pickFirst(raw.name, raw.title, '未命名合同')),
    typeId: text(raw.typeId),
    type,
    typeLabel: raw.typeLabel || raw.typeName || CONTRACT_TYPE_LABELS[type] || type,
    status,
    statusLabel: raw.statusLabel || CONTRACT_STATUS_LABELS[status] || status,
    owner: text(pickFirst(raw.owner, raw.ownerName)),
    ownerId: text(raw.ownerId),
    department: text(pickFirst(raw.department, raw.departmentName, raw.ownerDepartment)),
    counterpartyId: text(pickFirst(raw.counterpartyId, counterparty.id, raw.partyId)),
    counterpartyName: text(
      pickFirst(raw.counterpartyName, counterparty.name, raw.partyName, raw.customerName)
    ),
    amount: num(pickFirst(raw.amount, raw.totalAmount, raw.contractAmount)),
    currency: raw.currency || 'CNY',
    signDate: text(pickFirst(raw.signDate, raw.signedAt)),
    effectiveDate: text(pickFirst(raw.effectiveDate, raw.startDate, raw.beginDate)),
    expireDate,
    autoRenew: Boolean(raw.autoRenew),
    templateId: text(pickFirst(raw.templateId, raw.template?.id)),
    templateName: text(pickFirst(raw.templateName, raw.template?.name)),
    clauseIds: raw.clauseIds || (raw.clauses || []).map(item => item.id).filter(Boolean),
    clauses: (raw.clauses || raw.terms || []).map(toClause),
    attachments: (raw.attachments || raw.files || []).map(toAttachment),
    approvals: (raw.approvals || raw.approvalRecords || []).map(toApproval),
    signatures: (raw.signatures || raw.signRecords || []).map(toSignature),
    milestones: (raw.milestones || raw.performances || []).map(toMilestone),
    timeline: (raw.timeline || raw.events || []).map(toTimelineItem),
    changes: (raw.changes || raw.amendments || []).map(toChange),
    createdAt: text(pickFirst(raw.createdAt, raw.draftedAt)),
    updatedAt: text(raw.updatedAt),
    archivedAt: text(raw.archivedAt),
    terminateDate: text(pickFirst(raw.terminateDate, raw.terminatedAt)),
    terminateReason: text(pickFirst(raw.terminateReason, raw.reason)),
    remark: text(raw.remark),
    daysRemaining
  }
}

/** 详情接口返回 { contract, timeline }；兼容直接返回合同卡片的实现 */
export function toContractDetail(raw) {
  if (!raw) {
    return null
  }
  const contract = toContract(raw.contract || raw)
  if (!contract) {
    return null
  }
  const timeline = raw.timeline || contract.timeline || []
  return { ...contract, timeline: timeline.map(toTimelineItem) }
}

export function toContractPage(payload) {
  const page = pageOf(payload)
  return {
    items: (page.items || page.records || []).map(toContract),
    total: num(page.total),
    page: num(page.page) || 1,
    size: num(page.size) || 10,
    summary: page.summary
      ? {
          count: num(page.summary.count),
          amount: num(pickFirst(page.summary.amount, page.summary.totalAmount))
        }
      : null
  }
}

export function toOverview(raw) {
  if (!raw) {
    return null
  }
  const totals = raw.totals || {}
  return {
    totals: {
      count: num(pickFirst(totals.count, totals.contractCount)),
      activeCount: num(pickFirst(totals.activeCount, totals.inProgressCount)),
      pendingApprovalCount: num(pickFirst(totals.pendingApprovalCount, totals.pendingCount)),
      expiringCount: num(totals.expiringCount),
      amount: num(pickFirst(totals.amount, totals.totalAmount, totals.contractAmount)),
      signPendingCount: num(totals.signPendingCount),
      archivedCount: num(totals.archivedCount)
    },
    byType: (raw.byType || raw.types || []).map(item => ({
      type: item.type || item.value,
      name: text(pickFirst(item.name, item.label, CONTRACT_TYPE_LABELS[item.type])),
      count: num(item.count),
      amount: num(pickFirst(item.amount, item.totalAmount)),
      ratio: num(item.ratio)
    })),
    byStatus: (raw.byStatus || raw.statuses || []).map(item => ({
      status: item.status || item.value,
      name: text(pickFirst(item.name, item.label, CONTRACT_STATUS_LABELS[item.status])),
      count: num(item.count),
      ratio: num(item.ratio)
    })),
    expiringContracts: (raw.expiringContracts || raw.expiring || raw.reminders || []).map(toReminderItem),
    recentActivities: (raw.recentActivities || raw.activities || []).map((item, index) => ({
      id: item.id || `act_${index}`,
      contractId: text(pickFirst(item.contractId, item.sourceId)),
      contractNo: text(item.contractNo),
      contractName: text(pickFirst(item.contractName, item.name)),
      at: text(pickFirst(item.at, item.occurredAt, item.createdAt)),
      type: item.type || item.action || 'EVENT',
      title: text(pickFirst(item.title, item.actionLabel, '合同动态')),
      operator: text(pickFirst(item.operator, item.operatorName)),
      detail: text(item.detail)
    }))
  }
}

function toReminderItem(item, index = 0) {
  const expireDate = text(pickFirst(item.expireDate, item.endDate, item.dueDate))
  const status = normalizeStatus(item.status || 'PENDING')
  return {
    id: item.id || item.contractId || `rm_${index}`,
    contractId: text(pickFirst(item.contractId, item.id)),
    contractNo: text(item.contractNo),
    name: text(pickFirst(item.name, item.contractName)),
    counterpartyName: text(pickFirst(item.counterpartyName, item.partyName)),
    owner: text(pickFirst(item.owner, item.ownerName)),
    amount: num(pickFirst(item.amount, item.totalAmount)),
    expireDate,
    daysRemaining: item.daysRemaining === undefined ? daysUntil(expireDate) : num(item.daysRemaining),
    status,
    statusLabel: item.statusLabel || (status === 'PENDING' ? '待处理' : status === 'READ' ? '已读' : '已忽略'),
    statusTone: status === 'PENDING' ? 'warn' : status === 'READ' ? 'ok' : 'gray',
    reminderType: item.reminderType || '',
    reminderTypeLabel: item.reminderTypeLabel || '',
    message: text(item.message)
  }
}

export function toReminders(payload) {
  return listItems(payload).map(toReminderItem)
}

export function toTemplate(raw) {
  const clauses = (raw.clauses || []).map(toClause)
  const type = categoryOf(raw.typeCode || raw.type || raw.contractType) || 'SALES'
  return {
    id: raw.id || '',
    code: text(pickFirst(raw.code, raw.templateNo, raw.id)),
    name: text(pickFirst(raw.name, raw.title, '合同模板')),
    typeId: text(raw.typeId),
    type,
    typeLabel: raw.typeLabel || raw.typeName || CONTRACT_TYPE_LABELS[type] || type,
    version: text(pickFirst(raw.version, raw.versionNo)) || 'v1.0',
    status: raw.status || 'PUBLISHED',
    description: text(raw.description),
    owner: text(pickFirst(raw.owner, raw.ownerName)),
    usageCount: num(pickFirst(raw.usageCount, raw.usedCount)),
    updatedAt: text(pickFirst(raw.updatedAt, raw.createdAt)),
    clauseCount: num(pickFirst(raw.clauseCount, clauses.length)),
    clauses
  }
}

export function toTemplates(payload) {
  return listItems(payload).map(toTemplate)
}

export function toClauses(payload) {
  return listItems(payload).map(toClause)
}

export function toParty(raw) {
  const status = raw.status || 'ACTIVE'
  return {
    id: raw.id || '',
    code: text(pickFirst(raw.code, raw.partyNo, raw.id)),
    name: text(pickFirst(raw.name, raw.partyName, '相对方')),
    shortName: text(raw.shortName),
    type: raw.type || raw.partyType || 'CUSTOMER',
    typeLabel: raw.typeLabel || PARTY_TYPE_LABELS[raw.type || raw.partyType] || '客户',
    creditCode: text(pickFirst(raw.creditCode, raw.unifiedSocialCreditCode, raw.taxNo)),
    contact: text(pickFirst(raw.contact, raw.contactName)),
    phone: text(raw.phone || raw.mobile),
    email: text(raw.email),
    address: text(raw.address),
    status,
    level: text(pickFirst(raw.level, raw.rating)) || 'A',
    contractCount: num(raw.contractCount),
    activeContractCount: num(pickFirst(raw.activeContractCount, raw.executingCount)),
    totalAmount: num(pickFirst(raw.totalAmount, raw.contractAmount)),
    lastContractAt: text(pickFirst(raw.lastContractAt, raw.updatedAt)),
    remark: text(raw.remark)
  }
}

export function toParties(payload) {
  return listItems(payload).map(toParty)
}

export function toMeta(raw) {
  const data = raw || {}
  const optionsOf = (list = []) =>
    list.map(item => ({
      value: item.code || item.value || item.type || '',
      label: item.name || item.label || item.code || ''
    }))
  return {
    types: (data.types || data.contractTypes || []).map(item => ({
      id: text(item.id || item.typeId),
      code: text(item.code),
      name: text(pickFirst(item.name, item.label)),
      category: categoryOf(item.category || item.code || item.value),
      label: text(pickFirst(item.label, item.name))
    })),
    statuses: optionsOf(data.statuses || data.contractStatuses),
    departments: (data.departments || []).map(item => ({
      id: item.id || item.code,
      name: text(item.name)
    })),
    owners: (data.owners || []).map(item => ({
      id: item.id || item.code,
      name: text(pickFirst(item.name, item.displayName)),
      department: text(item.department)
    })),
    parties: (data.parties || data.counterparties || []).map(toParty),
    templates: (data.templates || []).map(toTemplate),
    clauses: (data.clauses || []).map(toClause)
  }
}

/** 起草/编辑入参：契约 CreateContractRequest / UpdateContractRequest */
export function toContractRequest(body = {}) {
  const type = body.typeId || body.type || 'SALES'
  return {
    contractNo: body.contractNo || null,
    name: text(body.name).trim(),
    // 契约字段
    typeId: type,
    counterpartyId: body.counterpartyId || null,
    amount: Number(body.amount) || 0,
    currency: body.currency || 'CNY',
    startDate: body.startDate || body.effectiveDate || null,
    endDate: body.endDate || body.expireDate || null,
    ownerId: body.ownerId || null,
    ownerName: body.ownerName || body.owner || null,
    departmentId: body.departmentId || null,
    departmentName: body.departmentName || body.department || null,
    remark: body.remark || null,
    // 演示数据兼容字段（真实接口忽略未声明字段）
    type: body.type || null,
    effectiveDate: body.effectiveDate || null,
    expireDate: body.expireDate || null,
    owner: body.owner || null,
    department: body.department || null,
    signDate: body.signDate || null,
    autoRenew: Boolean(body.autoRenew),
    templateId: body.templateId || null,
    clauseIds: body.clauseIds || []
  }
}

/** 动作入参：与 /api/grc/contracts/{id}/{action} 的请求体一致 */
export function toActionRequest(action, body = {}) {
  switch (action) {
    case 'submit':
      return { comment: body.comment || body.remark || null }
    case 'approve':
      return {
        decision: body.decision || 'APPROVE',
        comment: body.comment || body.remark || null
      }
    case 'sign': {
      const rawMethod = String(body.signType || body.method || 'INTERNAL').toUpperCase()
      const signType = ['SCAN', 'PAPER'].includes(rawMethod) ? 'SCAN' : 'INTERNAL'
      return {
        signType,
        signerName: body.signerName || body.signer || null,
        signedAt: toIsoDateTime(body.signedAt || body.date),
        fileName: body.fileName || (signType === 'SCAN' ? '纸质合同扫描件.pdf' : null),
        fileRef: body.fileRef || null,
        fileHash: body.fileHash || null,
        remark: body.remark || null,
        // 演示数据兼容字段
        signer: body.signer || body.signerName || null,
        method: body.method || 'ESIGN',
        date: body.date || null
      }
    }
    case 'change': {
      const amount =
        body.amount === '' || body.amount === undefined || body.amount === null
          ? null
          : Number(body.amount)
      const currentAmount = Number(body.currentAmount)
      const amountDelta =
        amount !== null && Number.isFinite(currentAmount) ? amount - currentAmount : null
      return {
        changeType: body.changeType || 'CHANGE',
        title: body.summary || body.title || body.remark || null,
        description: body.description || body.remark || null,
        amountDelta,
        effectiveDate: body.effectiveDate || null,
        endDate: body.endDate || body.expireDate || null,
        remark: body.remark || null,
        // 演示数据兼容字段
        summary: body.summary || null,
        amount: amount,
        expireDate: body.expireDate || null
      }
    }
    case 'renew':
      return {
        newStartDate: body.newStartDate || null,
        newEndDate: body.newEndDate || body.expireDate || null,
        amount:
          body.amount === '' || body.amount === undefined || body.amount === null
            ? null
            : Number(body.amount),
        remark: body.remark || null,
        // 演示数据兼容字段
        expireDate: body.expireDate || null
      }
    case 'terminate':
      return {
        reason: body.reason || body.remark || null,
        terminatedAt: toIsoDateTime(body.terminatedAt || body.terminateDate || body.date),
        // 演示数据兼容字段
        terminateDate: body.terminateDate || body.date || null
      }
    case 'archive':
      return { remark: body.remark || null }
    default:
      return { ...body }
  }
}

/* ---------- 法务与诉讼适配 ---------- */
/*
 * 后端契约 ecosystem/contracts/openapi/grc.yaml 当前仅覆盖合同全生命周期；
 * 法务与诉讼、内控与审计按 /api/grc/legal/**、/api/grc/audit/** 的 REST 约定先行实现，
 * 字段差异集中在以下适配函数，契约定稿后仅需收敛本段映射。
 */

const LEGAL_ROLE_LABELS = { PLAINTIFF: '原告', DEFENDANT: '被告', THIRD: '第三人' }
const CONSULTATION_CATEGORY_LABELS = {
  合同审查: '合同审查',
  数据合规: '数据合规',
  劳动用工: '劳动用工',
  知识产权: '知识产权',
  合规审查: '合规审查'
}
const WHISTLE_CATEGORY_LABELS = {
  FRAUD: '舞弊',
  BRIBE: '商业贿赂',
  CONFLICT: '利益冲突',
  MISCONDUCT: '违规违纪',
  OTHER: '其他'
}
const AUDIT_SOURCE_LABELS = { AUDIT: '审计发现', SELF_ASSESSMENT: '内控自评', WHISTLE: '举报线索' }
const AUDIT_CONTROL_TYPE_LABELS = { PREVENTIVE: '预防性', DETECTIVE: '检查性' }
const AUDIT_PLAN_TYPE_LABELS = { ANNUAL: '年度计划', SPECIAL: '专项审计', FOLLOW_UP: '后续审计' }

function listOf(payload) {
  return listItems(payload).slice()
}

export function toLegalCase(raw) {
  if (!raw) {
    return null
  }
  const stage = raw.stage || raw.status || 'INTAKE'
  const type = raw.type || raw.caseType || 'CONTRACT'
  const risk = raw.risk || raw.riskLevel || 'MEDIUM'
  return {
    id: raw.id || raw.caseId || '',
    caseNo: text(pickFirst(raw.caseNo, raw.code, raw.no)),
    title: text(pickFirst(raw.title, raw.name, '未命名案件')),
    type,
    typeLabel: raw.typeLabel || LEGAL_CASE_TYPE_LABELS[type] || type,
    role: raw.role || raw.caseRole || 'PLAINTIFF',
    roleLabel: raw.roleLabel || LEGAL_ROLE_LABELS[raw.role || raw.caseRole] || '原告',
    counterparty: text(pickFirst(raw.counterparty, raw.counterpartyName, raw.opponent, raw.partyName)),
    court: text(pickFirst(raw.court, raw.courtName, raw.arbitrationCommission)),
    courtCaseNo: text(pickFirst(raw.courtCaseNo, raw.caseNumber, raw.docketNo)),
    amount: num(pickFirst(raw.amount, raw.disputeAmount, raw.claimAmount)),
    owner: text(pickFirst(raw.owner, raw.ownerName, raw.manager)),
    lawyerId: text(raw.lawyerId),
    lawyerName: text(pickFirst(raw.lawyerName, raw.agentLawyer)),
    stage,
    stageLabel: raw.stageLabel || LEGAL_CASE_STAGE_MAP[stage]?.label || stage,
    risk,
    riskLabel: raw.riskLabel || RISK_LEVEL_MAP[risk]?.label || risk,
    filedDate: text(pickFirst(raw.filedDate, raw.acceptedAt, raw.filingDate)),
    nextHearingDate: text(pickFirst(raw.nextHearingDate, raw.hearingDate)),
    summary: text(pickFirst(raw.summary, raw.description, raw.remark)),
    timeline: (raw.timeline || raw.events || []).map((item, index) => ({
      id: item.id || `lt_${index}`,
      at: text(pickFirst(item.at, item.occurredAt, item.createdAt)),
      type: item.type || item.stage || 'EVENT',
      title: text(pickFirst(item.title, item.label, item.stageLabel, '案件动态')),
      operator: text(pickFirst(item.operator, item.operatorName)),
      detail: text(pickFirst(item.detail, item.comment, item.remark))
    })),
    evidence: (raw.evidence || raw.evidences || []).map((item, index) => ({
      id: item.id || `ev_${index}`,
      name: text(pickFirst(item.name, item.fileName, '证据材料')),
      type: text(item.type || item.fileType || 'pdf'),
      submittedAt: text(pickFirst(item.submittedAt, item.createdAt))
    })),
    updatedAt: text(raw.updatedAt)
  }
}

export function toLegalCases(payload) {
  return listOf(payload).map(toLegalCase)
}

export function toLawyer(raw) {
  const status = raw.status || 'ACTIVE'
  const specialty = Array.isArray(raw.specialty)
    ? raw.specialty
    : String(raw.specialty || raw.specialties || '')
        .split(/[;,，、]/)
        .map(item => item.trim())
        .filter(Boolean)
  return {
    id: raw.id || raw.lawyerId || '',
    name: text(pickFirst(raw.name, raw.lawyerName, '承办律师')),
    firm: text(pickFirst(raw.firm, raw.lawFirm, raw.organization)),
    licenseNo: text(pickFirst(raw.licenseNo, raw.practiceNo, raw.licenseCode)),
    specialty,
    phone: text(raw.phone || raw.mobile),
    email: text(raw.email),
    rating: num(pickFirst(raw.rating, raw.score)),
    status,
    statusLabel: raw.statusLabel || LAWYER_STATUS_MAP[status]?.label || status,
    caseCount: num(pickFirst(raw.caseCount, raw.activeCases)),
    hourlyRate: num(pickFirst(raw.hourlyRate, raw.rate)),
    partner: text(pickFirst(raw.partner, raw.owner, raw.contact)),
    since: text(pickFirst(raw.since, raw.cooperatedAt, raw.createdAt)),
    remark: text(raw.remark)
  }
}

export function toLawyers(payload) {
  return listOf(payload).map(toLawyer)
}

export function toConsultation(raw) {
  const status = raw.status || 'OPEN'
  const priority = raw.priority || 'MEDIUM'
  const category = text(pickFirst(raw.category, raw.consultType, '合同审查'))
  return {
    id: raw.id || raw.ticketId || '',
    ticketNo: text(pickFirst(raw.ticketNo, raw.code, raw.no)),
    title: text(pickFirst(raw.title, raw.subject, '法律咨询')),
    department: text(pickFirst(raw.department, raw.departmentName)),
    requester: text(pickFirst(raw.requester, raw.requesterName, raw.createdBy)),
    category: CONSULTATION_CATEGORY_LABELS[category] || category,
    priority,
    priorityLabel: raw.priorityLabel || CONSULTATION_PRIORITY_MAP[priority]?.label || priority,
    status,
    statusLabel: raw.statusLabel || CONSULTATION_STATUS_MAP[status]?.label || status,
    assignee: text(pickFirst(raw.assignee, raw.assigneeName, raw.owner)),
    question: text(pickFirst(raw.question, raw.content, raw.description)),
    answer: text(pickFirst(raw.answer, raw.reply, raw.resolution)),
    createdAt: text(pickFirst(raw.createdAt, raw.submittedAt)),
    dueDate: text(raw.dueDate),
    answeredAt: text(pickFirst(raw.answeredAt, raw.repliedAt))
  }
}

export function toConsultations(payload) {
  return listOf(payload).map(toConsultation)
}

export function toIpAsset(raw) {
  const type = raw.type || raw.ipType || 'PATENT'
  const status = raw.status || 'DRAFT'
  const risk = raw.risk || raw.riskLevel || 'LOW'
  return {
    id: raw.id || raw.ipId || '',
    ipNo: text(pickFirst(raw.ipNo, raw.code, raw.no)),
    name: text(pickFirst(raw.name, raw.title, '知识产权')),
    type,
    typeLabel: raw.typeLabel || IP_TYPE_LABELS[type] || type,
    ownerDept: text(pickFirst(raw.ownerDept, raw.department, raw.ownerDepartment)),
    inventors: text(pickFirst(raw.inventors, raw.inventor, raw.authors)),
    applicationNo: text(pickFirst(raw.applicationNo, raw.appNo, raw.registrationNo)),
    applicationDate: text(pickFirst(raw.applicationDate, raw.filedAt)),
    grantedDate: text(pickFirst(raw.grantedDate, raw.grantedAt)),
    expireDate: text(pickFirst(raw.expireDate, raw.expiryDate)),
    status,
    statusLabel: raw.statusLabel || IP_STATUS_MAP[status]?.label || status,
    risk,
    riskLabel: raw.riskLabel || RISK_LEVEL_MAP[risk]?.label || risk,
    annualFee: num(pickFirst(raw.annualFee, raw.annuity)),
    jurisdiction: text(pickFirst(raw.jurisdiction, raw.region, '中国'))
  }
}

export function toIpAssets(payload) {
  return listOf(payload).map(toIpAsset)
}

export function toLegalRisk(raw) {
  const probability = num(raw.probability || raw.likelihood)
  const impact = num(raw.impact)
  const score = num(raw.score || probability * impact)
  const level = raw.level || raw.riskLevel || (score >= 20 ? 'CRITICAL' : score >= 12 ? 'HIGH' : score >= 6 ? 'MEDIUM' : 'LOW')
  const status = raw.status || 'OPEN'
  return {
    id: raw.id || raw.riskId || '',
    riskNo: text(pickFirst(raw.riskNo, raw.code, raw.no)),
    title: text(pickFirst(raw.title, raw.name, '法律风险')),
    category: text(pickFirst(raw.category, raw.riskType)),
    source: text(pickFirst(raw.source, raw.channel)),
    department: text(pickFirst(raw.department, raw.departmentName)),
    probability,
    impact,
    score,
    level,
    levelLabel: raw.levelLabel || RISK_LEVEL_MAP[level]?.label || level,
    trend: raw.trend || 'FLAT',
    status,
    statusLabel: raw.statusLabel || LEGAL_RISK_STATUS_MAP[status]?.label || status,
    owner: text(pickFirst(raw.owner, raw.ownerName)),
    identifiedDate: text(pickFirst(raw.identifiedDate, raw.identifiedAt, raw.createdAt)),
    dueDate: text(raw.dueDate),
    mitigation: text(pickFirst(raw.mitigation, raw.measure, raw.strategy)),
    linkedCaseNo: text(pickFirst(raw.linkedCaseNo, raw.caseNo))
  }
}

export function toLegalRisks(payload) {
  return listOf(payload).map(toLegalRisk)
}

export function toLegalFee(raw) {
  const type = raw.type || raw.feeType || 'OTHER'
  const status = raw.status || 'PLANNED'
  return {
    id: raw.id || raw.feeId || '',
    feeNo: text(pickFirst(raw.feeNo, raw.code, raw.no)),
    caseNo: text(pickFirst(raw.caseNo, raw.caseCode)),
    type,
    typeLabel: raw.typeLabel || LEGAL_FEE_TYPE_LABELS[type] || type,
    payee: text(pickFirst(raw.payee, raw.payeeName, raw.vendor)),
    amount: num(raw.amount),
    currency: raw.currency || 'CNY',
    status,
    statusLabel: raw.statusLabel || LEGAL_FEE_STATUS_MAP[status]?.label || status,
    invoiceNo: text(pickFirst(raw.invoiceNo, raw.invoiceNumber)),
    incurredDate: text(pickFirst(raw.incurredDate, raw.occurredAt, raw.paidAt)),
    applicant: text(pickFirst(raw.applicant, raw.applicantName)),
    remark: text(raw.remark)
  }
}

export function toLegalFees(payload) {
  const page = pageOf(payload)
  return {
    items: (page.items || page.records || []).map(toLegalFee),
    total: num(page.total) || listItems(payload).length,
    summary: page.summary
      ? {
          amount: num(page.summary.amount),
          paid: num(page.summary.paid),
          pending: num(pickFirst(page.summary.pending, page.summary.unpaid))
        }
      : null
  }
}

/* ---------- 内控与审计适配 ---------- */

export function toAuditRisk(raw) {
  const inherent = num(pickFirst(raw.inherentScore, raw.grossScore, raw.score))
  const residual = num(pickFirst(raw.residualScore, raw.netScore, raw.residual))
  const level = raw.level || raw.riskLevel || (residual >= 20 ? 'CRITICAL' : residual >= 12 ? 'HIGH' : residual >= 6 ? 'MEDIUM' : 'LOW')
  return {
    id: raw.id || raw.code || '',
    code: text(pickFirst(raw.code, raw.riskNo, raw.id)),
    name: text(pickFirst(raw.name, raw.title, '风险事项')),
    process: text(pickFirst(raw.process, raw.processName)),
    department: text(pickFirst(raw.department, raw.departmentName)),
    likelihood: num(pickFirst(raw.likelihood, raw.probability)),
    impact: num(raw.impact),
    inherentScore: inherent,
    residualScore: residual,
    level,
    levelLabel: raw.levelLabel || RISK_LEVEL_MAP[level]?.label || level,
    owner: text(pickFirst(raw.owner, raw.ownerName)),
    controlCount: num(pickFirst(raw.controlCount, raw.controls)),
    trend: raw.trend || 'FLAT'
  }
}

export function toAuditRisks(payload) {
  return listOf(payload).map(toAuditRisk)
}

export function toAuditControl(raw) {
  const status = raw.status || 'PENDING'
  const type = raw.type || raw.controlType || 'PREVENTIVE'
  return {
    id: raw.id || raw.controlId || '',
    controlNo: text(pickFirst(raw.controlNo, raw.code, raw.no)),
    name: text(pickFirst(raw.name, raw.title, '关键控制点')),
    process: text(pickFirst(raw.process, raw.processName)),
    objective: text(pickFirst(raw.objective, raw.controlObjective, raw.description)),
    type,
    typeLabel: raw.typeLabel || AUDIT_CONTROL_TYPE_LABELS[type] || type,
    frequency: text(pickFirst(raw.frequency, raw.frequencyLabel)),
    owner: text(pickFirst(raw.owner, raw.ownerName, raw.responsible)),
    keyControl: Boolean(pickFirst(raw.keyControl, raw.isKey)),
    status,
    statusLabel: raw.statusLabel || AUDIT_CONTROL_STATUS_MAP[status]?.label || status,
    lastTestedAt: text(pickFirst(raw.lastTestedAt, raw.testedAt)),
    evidenceCount: num(pickFirst(raw.evidenceCount, raw.sampleCount)),
    deficiency: text(pickFirst(raw.deficiency, raw.weakness, raw.remark))
  }
}

export function toAuditControls(payload) {
  return listOf(payload).map(toAuditControl)
}

function toAuditProject(item, index = 0) {
  const status = item.status || 'DRAFT'
  return {
    code: text(pickFirst(item.code, item.projectNo, item.id, `P_${index}`)),
    name: text(pickFirst(item.name, item.title, '审计项目')),
    scope: text(item.scope),
    lead: text(pickFirst(item.lead, item.owner, item.leader)),
    status,
    statusLabel: item.statusLabel || AUDIT_PLAN_STATUS_MAP[status]?.label || status,
    progress: num(item.progress),
    startDate: text(item.startDate),
    endDate: text(item.endDate)
  }
}

export function toAuditPlan(raw) {
  if (!raw) {
    return null
  }
  const status = raw.status || 'DRAFT'
  const type = raw.type || raw.planType || 'ANNUAL'
  return {
    id: raw.id || raw.planId || '',
    planNo: text(pickFirst(raw.planNo, raw.code, raw.no)),
    name: text(pickFirst(raw.name, raw.title, '审计计划')),
    type,
    typeLabel: raw.typeLabel || AUDIT_PLAN_TYPE_LABELS[type] || type,
    year: num(raw.year),
    scope: text(raw.scope),
    lead: text(pickFirst(raw.lead, raw.owner, raw.leader)),
    team: Array.isArray(raw.team) ? raw.team : String(raw.team || '').split(/[;,，、]/).filter(Boolean),
    startDate: text(raw.startDate),
    endDate: text(raw.endDate),
    status,
    statusLabel: raw.statusLabel || AUDIT_PLAN_STATUS_MAP[status]?.label || status,
    progress: num(raw.progress),
    findings: num(raw.findings),
    projects: (raw.projects || raw.items || []).map(toAuditProject)
  }
}

export function toAuditPlans(payload) {
  return listOf(payload).map(toAuditPlan)
}

export function toWorkpaper(raw) {
  const status = raw.status || 'DRAFT'
  return {
    id: raw.id || raw.paperId || '',
    paperNo: text(pickFirst(raw.paperNo, raw.code, raw.no)),
    planNo: text(pickFirst(raw.planNo, raw.auditNo, raw.planCode)),
    title: text(pickFirst(raw.title, raw.name, '审计底稿')),
    procedure: text(pickFirst(raw.procedure, raw.procedureDesc, raw.description)),
    preparer: text(pickFirst(raw.preparer, raw.preparerName, raw.owner)),
    reviewer: text(pickFirst(raw.reviewer, raw.reviewerName)),
    preparedAt: text(pickFirst(raw.preparedAt, raw.createdAt)),
    status,
    statusLabel: raw.statusLabel || AUDIT_WORKPAPER_STATUS_MAP[status]?.label || status,
    conclusion: text(pickFirst(raw.conclusion, raw.result, raw.remark)),
    evidenceCount: num(pickFirst(raw.evidenceCount, raw.attachmentCount)),
    index: text(pickFirst(raw.index, raw.indexNo, raw.ref))
  }
}

export function toWorkpapers(payload) {
  return listOf(payload).map(toWorkpaper)
}

export function toAuditIssue(raw) {
  const status = raw.status || 'OPEN'
  const severity = raw.severity || raw.level || 'MEDIUM'
  const source = raw.source || 'AUDIT'
  return {
    id: raw.id || raw.issueId || '',
    issueNo: text(pickFirst(raw.issueNo, raw.code, raw.no)),
    title: text(pickFirst(raw.title, raw.name, '审计问题')),
    source,
    sourceLabel: raw.sourceLabel || AUDIT_SOURCE_LABELS[source] || source,
    severity,
    severityLabel: raw.severityLabel || AUDIT_ISSUE_SEVERITY_MAP[severity]?.label || severity,
    department: text(pickFirst(raw.department, raw.departmentName)),
    owner: text(pickFirst(raw.owner, raw.ownerName, raw.responsible)),
    foundDate: text(pickFirst(raw.foundDate, raw.foundAt)),
    dueDate: text(raw.dueDate),
    status,
    statusLabel: raw.statusLabel || AUDIT_ISSUE_STATUS_MAP[status]?.label || status,
    progress: num(raw.progress),
    rectification: text(pickFirst(raw.rectification, raw.action, raw.measure)),
    verifier: text(pickFirst(raw.verifier, raw.verifierName)),
    linkedPlan: text(pickFirst(raw.linkedPlan, raw.planNo)),
    closedAt: text(raw.closedAt)
  }
}

export function toAuditIssues(payload) {
  const page = pageOf(payload)
  const items = (page.items || page.records || []).map(toAuditIssue)
  return {
    items,
    total: num(page.total) || items.length,
    summary: page.summary
      ? {
          open: num(page.summary.open),
          overdue: num(page.summary.overdue),
          closed: num(page.summary.closed)
        }
      : null
  }
}

export function toWhistleCase(raw) {
  const status = raw.status || 'RECEIVED'
  const channel = raw.channel || 'HOTLINE'
  const category = raw.category || 'OTHER'
  const severity = raw.severity || raw.level || 'MEDIUM'
  return {
    id: raw.id || raw.caseId || '',
    caseNo: text(pickFirst(raw.caseNo, raw.code, raw.no)),
    channel,
    channelLabel: raw.channelLabel || WHISTLE_CHANNEL_LABELS[channel] || channel,
    category,
    categoryLabel: raw.categoryLabel || WHISTLE_CATEGORY_LABELS[category] || category,
    severity,
    severityLabel: raw.severityLabel || AUDIT_ISSUE_SEVERITY_MAP[severity]?.label || severity,
    anonymous: Boolean(raw.anonymous),
    reportedAt: text(pickFirst(raw.reportedAt, raw.receivedAt, raw.createdAt)),
    status,
    statusLabel: raw.statusLabel || WHISTLE_STATUS_MAP[status]?.label || status,
    investigator: text(pickFirst(raw.investigator, raw.investigatorName)),
    department: text(pickFirst(raw.department, raw.departmentName)),
    summary: text(pickFirst(raw.summary, raw.content, raw.description)),
    findings: text(pickFirst(raw.findings, raw.conclusion, raw.result)),
    protection: text(pickFirst(raw.protection, raw.protectionMeasure))
  }
}

export function toWhistleCases(payload) {
  return listOf(payload).map(toWhistleCase)
}

/* ---------- 法务与审计动作入参 ---------- */

export function toAdvanceCaseRequest(body = {}) {
  return { stage: body.stage || null, comment: body.comment || null, operator: body.operator || null }
}

export function toConsultationRequest(body = {}) {
  return {
    title: text(body.title).trim(),
    question: text(body.question).trim(),
    department: body.department || null,
    requester: body.requester || null,
    category: body.category || '合同审查',
    priority: body.priority || 'MEDIUM',
    dueDate: body.dueDate || null
  }
}

export function toLegalRiskRequest(body = {}) {
  return {
    title: text(body.title).trim(),
    category: body.category || '合同履约',
    source: body.source || '人工登记',
    department: body.department || null,
    probability: Number(body.probability) || 1,
    impact: Number(body.impact) || 1,
    owner: body.owner || null,
    dueDate: body.dueDate || null,
    mitigation: body.mitigation || null,
    linkedCaseNo: body.linkedCaseNo || null
  }
}

export function toLegalFeeRequest(body = {}) {
  return {
    caseNo: body.caseNo || null,
    type: body.type || 'OTHER',
    payee: text(body.payee).trim(),
    amount: Number(body.amount) || 0,
    incurredDate: body.incurredDate || null,
    applicant: body.applicant || null,
    remark: body.remark || null
  }
}

export function toAuditAdvanceRequest(body = {}) {
  return { status: body.status || null, comment: body.comment || null }
}

export function toIssueRectifyRequest(body = {}) {
  return {
    progress: Number(body.progress) || 0,
    rectification: body.rectification || null
  }
}

export function toWhistleAdvanceRequest(body = {}) {
  return { status: body.status || null, findings: body.findings || null }
}
