// 真实接口适配层：把 /api/grc/** 的契约出参转换为组件视图模型，并把表单字段翻译为契约入参。
// 契约文件 ecosystem/contracts/openapi/grc.yaml 由后端团队维护；本层对常见字段命名做兼容映射
// （contractNo/code、counterparty/customer、expireDate/endDate 等），路径保持 /api/grc/** 的 REST 布局。

import {
  CLAUSE_RISK_MAP,
  CONTRACT_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  MILESTONE_STATUS_MAP,
  PARTY_TYPE_LABELS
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
    riskLabel: item.riskLabel || CLAUSE_RISK_MAP[risk]?.label || '低风险',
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
  return {
    id: item.id || `ap_${index}`,
    node: text(pickFirst(item.node, item.step, item.nodeName, '审批节点')),
    approver: text(pickFirst(item.approver, item.approverName, item.operator)),
    status: item.status || 'PENDING',
    comment: text(item.comment || item.opinion || item.remark),
    at: text(pickFirst(item.at, item.approvedAt, item.createdAt))
  }
}

export function toSignature(item, index = 0) {
  return {
    id: item.id || `sg_${index}`,
    party: text(pickFirst(item.party, item.partyName, item.signerParty, '签署方')),
    signer: text(pickFirst(item.signer, item.signerName, item.operator)),
    method: item.method || item.signMethod || 'ESIGN',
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
  const type = raw.type || raw.contractType || 'SALES'
  const status = raw.status || 'DRAFT'
  const expireDate = text(pickFirst(raw.expireDate, raw.endDate, raw.expiryDate))
  const daysRemaining = daysUntil(expireDate)
  return {
    id: raw.id || raw.contractId || '',
    contractNo: text(pickFirst(raw.contractNo, raw.code, raw.number, raw.no)),
    name: text(pickFirst(raw.name, raw.title, '未命名合同')),
    type,
    typeLabel: raw.typeLabel || CONTRACT_TYPE_LABELS[type] || type,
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
  const expireDate = text(pickFirst(item.expireDate, item.endDate))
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
    status: item.status || 'ACTIVE'
  }
}

export function toReminders(payload) {
  return listItems(payload).map(toReminderItem)
}

export function toTemplate(raw) {
  const clauses = (raw.clauses || []).map(toClause)
  const type = raw.type || raw.contractType || 'SALES'
  return {
    id: raw.id || '',
    code: text(pickFirst(raw.code, raw.templateNo, raw.id)),
    name: text(pickFirst(raw.name, raw.title, '合同模板')),
    type,
    typeLabel: raw.typeLabel || CONTRACT_TYPE_LABELS[type] || type,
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
    types: optionsOf(data.types || data.contractTypes),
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
  return {
    name: text(body.name).trim(),
    type: body.type || 'SALES',
    counterpartyId: body.counterpartyId || null,
    counterpartyName: body.counterpartyName || null,
    amount: Number(body.amount) || 0,
    currency: body.currency || 'CNY',
    owner: body.owner || null,
    department: body.department || null,
    signDate: body.signDate || null,
    effectiveDate: body.effectiveDate || null,
    expireDate: body.expireDate || null,
    autoRenew: Boolean(body.autoRenew),
    templateId: body.templateId || null,
    clauseIds: body.clauseIds || [],
    remark: body.remark || null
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
    case 'sign':
      return {
        signer: body.signer || null,
        method: body.method || 'ESIGN',
        date: body.date || null,
        remark: body.remark || null
      }
    case 'change':
      return {
        summary: body.summary || body.remark || null,
        amount: body.amount === '' || body.amount === undefined ? null : Number(body.amount),
        expireDate: body.expireDate || null,
        remark: body.remark || null
      }
    case 'renew':
      return {
        expireDate: body.expireDate || null,
        amount: body.amount === '' || body.amount === undefined ? null : Number(body.amount),
        remark: body.remark || null
      }
    case 'terminate':
      return {
        terminateDate: body.terminateDate || body.date || null,
        reason: body.reason || body.remark || null
      }
    case 'archive':
      return { remark: body.remark || null }
    default:
      return { ...body }
  }
}
