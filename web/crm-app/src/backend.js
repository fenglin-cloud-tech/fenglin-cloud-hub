// 真实接口适配层：/api/crm/** 响应 → 微应用视图模型
// 契约文件 ecosystem/contracts/openapi/crm.yaml 由后端产出；未就绪前按 REST 约定实现，
// 所有字段差异（camelCase / snake_case、金额单位、嵌套结构）只在此文件消化，组件层不感知。

function pick(source, keys, fallback = undefined) {
  for (const key of keys) {
    if (source && source[key] !== undefined && source[key] !== null) {
      return source[key]
    }
  }
  return fallback
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

/** 概率兼容 0-1 小数与 0-100 整数 */
function probabilityOf(value) {
  const number = num(value)
  if (!number) {
    return 0
  }
  return number > 1 ? number / 100 : number
}

// ---------------------------------------------------------------- 枚举映射
// 契约（ecosystem/contracts/openapi/crm.yaml）与视图枚举的差异只在此文件消化：
// 账户状态 契约 ACTIVE/INACTIVE ↔ 视图 ACTIVE/POTENTIAL/INACTIVE/CHURNED
// 账户等级 契约 KA/A/B/C ↔ 视图 A/B/C/D
// 线索状态 契约 NEW/QUALIFIED/CONVERTED/INVALID ↔ 视图 NEW/CONTACTED/QUALIFIED/CONVERTED/LOST
// 线索来源 契约 WEBSITE/PHONE/… ↔ 视图 WEB/OUTBOUND/AD/…
// 商机阶段 契约 QUALIFICATION/SOLUTION ↔ 视图 QUALIFY/PROPOSAL
// 报价状态 契约 DRAFT/PENDING/APPROVED/REJECTED ↔ 视图 DRAFT/PENDING_APPROVAL/APPROVED/REJECTED（已转合同由 convertedContractId 推导 CONVERTED）
// 合同状态 契约 DRAFT/PENDING/SIGNED/PERFORMING/COMPLETED/TERMINATED ↔ 视图 DRAFT/PENDING_SIGN/SIGNED/ACTIVE/CLOSED

const ACCOUNT_STATUS_TO_API = {
  ACTIVE: 'ACTIVE',
  POTENTIAL: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  CHURNED: 'INACTIVE'
}

const ACCOUNT_LEVEL_TO_API = { A: 'KA', B: 'A', C: 'B', D: 'C' }
const ACCOUNT_LEVEL_TO_VIEW = { KA: 'A', A: 'B', B: 'C', C: 'D' }

const LEAD_STATUS_TO_API = {
  NEW: 'NEW',
  CONTACTED: 'QUALIFIED',
  QUALIFIED: 'QUALIFIED',
  CONVERTED: 'CONVERTED',
  LOST: 'INVALID'
}
const LEAD_STATUS_TO_VIEW = {
  NEW: 'NEW',
  QUALIFIED: 'QUALIFIED',
  CONVERTED: 'CONVERTED',
  INVALID: 'LOST'
}

const LEAD_SOURCE_TO_API = {
  WEB: 'WEBSITE',
  WEBSITE: 'WEBSITE',
  EXHIBITION: 'EXHIBITION',
  REFERRAL: 'REFERRAL',
  PARTNER: 'PARTNER',
  AD: 'ADVERTISEMENT',
  ADVERTISEMENT: 'ADVERTISEMENT',
  OUTBOUND: 'OTHER',
  PHONE: 'PHONE',
  OTHER: 'OTHER'
}
const LEAD_SOURCE_TO_VIEW = {
  WEBSITE: 'WEB',
  PHONE: 'PHONE',
  EXHIBITION: 'EXHIBITION',
  REFERRAL: 'REFERRAL',
  PARTNER: 'PARTNER',
  ADVERTISEMENT: 'AD',
  OTHER: 'OTHER'
}

const STAGE_TO_API = {
  QUALIFY: 'QUALIFICATION',
  QUALIFICATION: 'QUALIFICATION',
  PROPOSAL: 'SOLUTION',
  SOLUTION: 'SOLUTION',
  NEGOTIATION: 'NEGOTIATION',
  WON: 'WON',
  LOST: 'LOST'
}
const STAGE_TO_VIEW = {
  QUALIFICATION: 'QUALIFY',
  SOLUTION: 'PROPOSAL',
  NEGOTIATION: 'NEGOTIATION',
  WON: 'WON',
  LOST: 'LOST'
}

const QUOTE_STATUS_TO_API = {
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING',
  APPROVED: 'APPROVED',
  CONVERTED: 'APPROVED',
  REJECTED: 'REJECTED'
}
const QUOTE_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
}

const CONTRACT_STATUS_TO_API = {
  DRAFT: 'DRAFT',
  PENDING_SIGN: 'PENDING',
  SIGNED: 'SIGNED',
  ACTIVE: 'PERFORMING',
  CLOSED: 'COMPLETED'
}
const CONTRACT_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING_SIGN',
  SIGNED: 'SIGNED',
  PERFORMING: 'ACTIVE',
  COMPLETED: 'CLOSED',
  TERMINATED: 'CLOSED'
}

function mapEnum(table, value, fallback = '') {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  return table[String(value).toUpperCase()] || String(value)
}

/** 列表查询参数：视图枚举 → 契约枚举，ALL/空值不下发 */
export function toAccountQuery(params = {}) {
  return {
    ...params,
    status: params.status && params.status !== 'ALL'
      ? mapEnum(ACCOUNT_STATUS_TO_API, params.status) : undefined,
    level: params.level && params.level !== 'ALL'
      ? mapEnum(ACCOUNT_LEVEL_TO_API, params.level) : undefined
  }
}

export function toLeadQuery(params = {}) {
  return {
    ...params,
    status: params.status && params.status !== 'ALL'
      ? mapEnum(LEAD_STATUS_TO_API, params.status) : undefined,
    source: params.source && params.source !== 'ALL'
      ? mapEnum(LEAD_SOURCE_TO_API, params.source) : undefined
  }
}

export function toOpportunityQuery(params = {}) {
  return {
    ...params,
    stage: params.stage && params.stage !== 'ALL'
      ? mapEnum(STAGE_TO_API, params.stage) : undefined
  }
}

/** 阶段推进请求：视图阶段 → 契约阶段 */
export function toAdvanceRequest(stage) {
  return { stage: mapEnum(STAGE_TO_API, stage) }
}

export function toQuoteQuery(params = {}) {
  return {
    ...params,
    status: params.status && params.status !== 'ALL'
      ? mapEnum(QUOTE_STATUS_TO_API, params.status) : undefined
  }
}

export function toContractQuery(params = {}) {
  return {
    ...params,
    status: params.status && params.status !== 'ALL'
      ? mapEnum(CONTRACT_STATUS_TO_API, params.status) : undefined
  }
}

export function toMeta(payload) {
  return {
    owners: pick(payload, ['owners', 'salesOwners'], []) || [],
    industries: pick(payload, ['industries'], []) || [],
    taxRates: pick(payload, ['taxRates', 'tax_rates'], [0.13, 0.09, 0.06, 0.03]) || []
  }
}

export function toContact(payload = {}) {
  return {
    id: String(pick(payload, ['id', 'contactId', 'contact_id'], '')),
    name: pick(payload, ['name', 'contactName', 'contact_name'], ''),
    title: pick(payload, ['title', 'position', 'jobTitle', 'job_title'], ''),
    phone: pick(payload, ['phone', 'mobile'], ''),
    email: pick(payload, ['email'], ''),
    primary: Boolean(pick(payload, ['primary', 'isPrimary', 'is_primary'], false))
  }
}

export function toAccount(payload = {}) {
  const contacts = pick(payload, ['contacts'], [])
  const tags = pick(payload, ['tags'], [])
  return {
    id: String(pick(payload, ['id', 'accountId', 'account_id'], '')),
    no: pick(payload, ['no', 'code', 'accountNo', 'account_no'], ''),
    name: pick(payload, ['name', 'accountName', 'account_name'], ''),
    shortName: pick(payload, ['shortName', 'short_name'], ''),
    industry: pick(payload, ['industry'], 'IT'),
    scale: pick(payload, ['scale', 'companySize', 'company_size'], 'MEDIUM'),
    level: mapEnum(ACCOUNT_LEVEL_TO_VIEW, pick(payload, ['level', 'grade'], 'C'), 'C'),
    status: pick(payload, ['status'], 'ACTIVE'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    region: pick(payload, ['region'], ''),
    website: pick(payload, ['website'], ''),
    phone: pick(payload, ['phone'], ''),
    email: pick(payload, ['email'], ''),
    address: pick(payload, ['address'], ''),
    taxNo: pick(payload, ['taxNo', 'tax_no'], ''),
    creditLimit: num(pick(payload, ['creditLimit', 'credit_limit'], 0)),
    annualRevenue: num(pick(payload, ['annualRevenue', 'annual_revenue'], 0)),
    employees: num(pick(payload, ['employees', 'employeeCount', 'employee_count'], 0)),
    healthScore: num(pick(payload, ['healthScore', 'health_score'], 0)),
    source: pick(payload, ['source'], ''),
    tags: Array.isArray(tags) ? tags.map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean) : [],
    contacts: (Array.isArray(contacts) ? contacts : []).map(toContact),
    contactCount: num(pick(payload, ['contactCount', 'contact_count'], (contacts || []).length)),
    primaryContact: pick(payload, ['primaryContact', 'primary_contact'], ''),
    opportunityCount: num(pick(payload, ['opportunityCount', 'opportunity_count'], 0)),
    openOpportunityCount: num(pick(payload, ['openOpportunityCount', 'open_opportunity_count'], 0)),
    pipelineAmount: num(pick(payload, ['pipelineAmount', 'pipeline_amount'], 0)),
    contractCount: num(pick(payload, ['contractCount', 'contract_count'], 0)),
    contractAmount: num(pick(payload, ['contractAmount', 'contract_amount'], 0)),
    invoiceAmount: num(pick(payload, ['invoiceAmount', 'invoice_amount'], 0)),
    unpaidAmount: num(pick(payload, ['unpaidAmount', 'unpaid_amount'], 0)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    lastActivityAt: pick(payload, ['lastActivityAt', 'last_activity_at'], ''),
    remark: pick(payload, ['remark', 'note', 'description'], '')
  }
}

export function toAccountPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  return {
    items: items.map(toAccount),
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], items.length)) || items.length,
    summary: payload.summary ? {
      total: num(payload.summary.total),
      active: num(payload.summary.active),
      potential: num(payload.summary.potential),
      churned: num(payload.summary.churned),
      pipelineAmount: num(pick(payload.summary, ['pipelineAmount', 'pipeline_amount'], 0)),
      contractAmount: num(pick(payload.summary, ['contractAmount', 'contract_amount'], 0)),
      unpaidAmount: num(pick(payload.summary, ['unpaidAmount', 'unpaid_amount'], 0)),
      highValue: num(pick(payload.summary, ['highValue', 'high_value'], 0))
    } : null
  }
}

function toTimelineItem(item = {}) {
  return {
    id: String(pick(item, ['id', 'activityId', 'activity_id'], '')),
    accountId: String(pick(item, ['accountId', 'account_id'], '')),
    accountName: pick(item, ['accountName', 'account_name'], ''),
    type: pick(item, ['type', 'activityType', 'activity_type'], 'NOTE'),
    typeLabel: pick(item, ['typeLabel', 'type_label'], ''),
    title: pick(item, ['title', 'subject'], ''),
    content: pick(item, ['content', 'description', 'detail'], ''),
    actor: pick(item, ['actor', 'operator', 'createdBy', 'created_by'], ''),
    at: pick(item, ['at', 'occurredAt', 'occurred_at', 'createdAt', 'created_at'], '')
  }
}

export function toTimeline(payload = {}) {
  const items = Array.isArray(payload) ? payload : (pick(payload, ['items', 'records', 'list'], []) || [])
  return items.map(toTimelineItem)
}

export function toAggregate(payload = {}) {
  // 契约 /accounts/{id}/360 返回 { account, contacts, timeline, stats, opportunities, quotes, contracts, invoices, orders }
  const stats = payload.stats || payload.summary || payload
  const timeline = Array.isArray(payload.timeline) ? payload.timeline.map(toTimelineItem) : []
  const opportunities = (payload.opportunities || []).map(toOpportunity)
  const quotes = (payload.quotes || []).map(toQuote)
  const contracts = (payload.contracts || []).map(toContract)
  const invoices = (payload.invoices || []).map(item => ({
    id: String(pick(item, ['id', 'invoiceId', 'invoice_id'], '')),
    no: pick(item, ['no', 'invoiceNo', 'invoice_no'], ''),
    contractId: String(pick(item, ['contractId', 'contract_id'], '')),
    accountId: String(pick(item, ['accountId', 'account_id'], '')),
    amount: num(pick(item, ['amount', 'totalAmount', 'total_amount'], 0)),
    paidAmount: num(pick(item, ['paidAmount', 'paid_amount'], 0)),
    status: pick(item, ['status'], 'ISSUED'),
    issuedAt: pick(item, ['issuedAt', 'issued_at', 'issueDate', 'issue_date', 'invoiceDate',
      'invoice_date'], ''),
    dueAt: pick(item, ['dueAt', 'due_at', 'dueDate', 'due_date'], '')
  }))
  const round = value => Math.round(value * 100) / 100
  const weightedAmount = opportunities.reduce((total, item) => total + item.weightedAmount, 0)
  const invoicedAmount = invoices.reduce((total, item) => total + item.amount, 0)
  const unpaidAmount = invoices.reduce((total, item) => total + (item.amount - item.paidAmount), 0)
  return {
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    account: payload.account ? toAccount(payload.account) : null,
    contacts: (payload.contacts || []).map(toContact),
    timeline,
    summary: {
      opportunityCount: num(pick(stats, ['opportunityCount', 'opportunity_count'],
        opportunities.length)),
      openOpportunityCount: num(pick(stats, ['openOpportunityCount', 'open_opportunity_count'],
        opportunities.filter(item => item.isOpen).length)),
      pipelineAmount: num(pick(stats, ['pipelineAmount', 'pipeline_amount', 'openOpportunityAmount',
        'open_opportunity_amount'], opportunities.filter(item => item.isOpen)
        .reduce((total, item) => total + item.amount, 0))),
      weightedAmount: num(pick(stats, ['weightedAmount', 'weighted_amount'], round(weightedAmount))),
      quoteCount: num(pick(stats, ['quoteCount', 'quote_count'], quotes.length)),
      quoteAmount: num(pick(stats, ['quoteAmount', 'quote_amount', 'approvedQuoteAmount',
        'approved_quote_amount'], quotes.reduce((total, item) => total + item.amount, 0))),
      contractCount: num(pick(stats, ['contractCount', 'contract_count'], contracts.length)),
      contractAmount: num(pick(stats, ['contractAmount', 'contract_amount',
        'signedContractAmount', 'signed_contract_amount'], contracts
        .reduce((total, item) => total + item.amount, 0))),
      invoiceCount: num(pick(stats, ['invoiceCount', 'invoice_count'], invoices.length)),
      invoicedAmount: num(pick(stats, ['invoicedAmount', 'invoiced_amount'], round(invoicedAmount))),
      unpaidAmount: num(pick(stats, ['unpaidAmount', 'unpaid_amount'], round(unpaidAmount))),
      overdueCount: num(pick(stats, ['overdueCount', 'overdue_count'],
        invoices.filter(item => item.status === 'OVERDUE').length)),
      lastActivityAt: pick(stats, ['lastActivityAt', 'last_activity_at'], timeline[0]?.at || '')
    },
    opportunities,
    quotes,
    contracts,
    invoices
  }
}

export function toLead(payload = {}) {
  const leadNo = pick(payload, ['no', 'code', 'leadNo', 'lead_no'], '')
  const source = mapEnum(LEAD_SOURCE_TO_VIEW, pick(payload, ['source'], 'OTHER'), 'OTHER')
  return {
    id: String(pick(payload, ['id', 'leadId', 'lead_id'], '')),
    no: leadNo,
    name: pick(payload, ['name', 'leadName', 'lead_name'], ''),
    company: pick(payload, ['company', 'companyName', 'company_name', 'name'], ''),
    contactName: pick(payload, ['contactName', 'contact_name'], ''),
    title: pick(payload, ['title'], ''),
    phone: pick(payload, ['phone', 'mobile', 'contactPhone', 'contact_phone'], ''),
    email: pick(payload, ['email', 'contactEmail', 'contact_email'], ''),
    source,
    status: mapEnum(LEAD_STATUS_TO_VIEW, pick(payload, ['status'], 'NEW'), 'NEW'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    industry: pick(payload, ['industry'], 'IT'),
    region: pick(payload, ['region'], ''),
    score: num(pick(payload, ['score'], 0)),
    estimatedAmount: num(pick(payload, ['estimatedAmount', 'estimated_amount'], 0)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    remark: pick(payload, ['remark', 'note'], ''),
    lostReason: pick(payload, ['lostReason', 'lost_reason', 'invalidReason', 'invalid_reason'], ''),
    convertedAccountId: String(pick(payload, ['convertedAccountId', 'converted_account_id',
      'accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    opportunities: (payload.opportunities || []).map(toOpportunity)
  }
}

export function toLeadPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  return {
    items: items.map(toLead),
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], items.length)) || items.length,
    summary: payload.summary ? {
      total: num(payload.summary.total),
      newCount: num(pick(payload.summary, ['newCount', 'new_count'], 0)),
      qualified: num(payload.summary.qualified),
      converted: num(payload.summary.converted),
      lost: num(payload.summary.lost),
      estimatedAmount: num(pick(payload.summary, ['estimatedAmount', 'estimated_amount'], 0))
    } : null
  }
}

export function toOpportunity(payload = {}) {
  const amountValue = num(pick(payload, ['amount', 'expectedAmount', 'expected_amount', 'totalAmount', 'total_amount'], 0))
  const probability = probabilityOf(pick(payload, ['probability', 'winRate', 'win_rate'], 0))
  const competitors = pick(payload, ['competitors'], []) || []
  const stage = mapEnum(STAGE_TO_VIEW, pick(payload, ['stage'], 'QUALIFICATION'), 'QUALIFY')
  const competitorText = pick(payload, ['competitor'], '')
  return {
    id: String(pick(payload, ['id', 'opportunityId', 'opportunity_id'], '')),
    no: pick(payload, ['no', 'code', 'opportunityNo', 'opportunity_no'], ''),
    name: pick(payload, ['name', 'opportunityName', 'opportunity_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    accountLevel: pick(payload, ['accountLevel', 'account_level'], ''),
    stage,
    amount: amountValue,
    probability,
    weightedAmount: num(pick(payload, ['weightedAmount', 'weighted_amount', 'forecastAmount',
      'forecast_amount'], amountValue * probability)),
    expectedCloseDate: pick(payload, ['expectedCloseDate', 'expected_close_date'], ''),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    source: pick(payload, ['source'], ''),
    competitor: competitorText,
    competitors: (Array.isArray(competitors) ? competitors : []).map(item => ({
      name: pick(item, ['name', 'competitorName', 'competitor_name'], ''),
      threat: pick(item, ['threat', 'level'], 'MEDIUM'),
      note: pick(item, ['note', 'remark', 'description'], '')
    })),
    competitorCount: num(pick(payload, ['competitorCount', 'competitor_count'],
      (competitors || []).length || (competitorText ? 1 : 0))),
    winReason: pick(payload, ['winReason', 'win_reason'], ''),
    lossReason: pick(payload, ['lossReason', 'loss_reason'], ''),
    closeNote: pick(payload, ['closeNote', 'close_note'], ''),
    isOpen: pick(payload, ['isOpen', 'is_open'], !['WON', 'LOST'].includes(stage)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    account: payload.account ? toAccount(payload.account) : null
  }
}

export function toOpportunityPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  return {
    items: items.map(toOpportunity),
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    summary: payload.summary ? {
      total: num(payload.summary.total),
      open: num(payload.summary.open),
      pipelineAmount: num(pick(payload.summary, ['pipelineAmount', 'pipeline_amount'], 0)),
      weightedAmount: num(pick(payload.summary, ['weightedAmount', 'weighted_amount'], 0)),
      wonAmount: num(pick(payload.summary, ['wonAmount', 'won_amount'], 0)),
      wonCount: num(pick(payload.summary, ['wonCount', 'won_count'], 0)),
      lostCount: num(pick(payload.summary, ['lostCount', 'lost_count'], 0)),
      expectedCloseSoon: num(pick(payload.summary, ['expectedCloseSoon', 'expected_close_soon'], 0))
    } : null
  }
}

function toQuoteLine(payload = {}, index = 0) {
  const quantityValue = num(pick(payload, ['quantity', 'qty'], 1))
  const unitPrice = num(pick(payload, ['unitPrice', 'unit_price', 'price'], 0))
  const discountRate = num(pick(payload, ['discountRate', 'discount_rate', 'discount'], 0))
  return {
    id: String(pick(payload, ['id', 'lineId', 'line_id'], `line_${index}`)),
    itemName: pick(payload, ['itemName', 'item_name', 'name', 'productName', 'product_name'], ''),
    spec: pick(payload, ['spec', 'specification'], ''),
    unit: pick(payload, ['unit'], '项'),
    quantity: quantityValue,
    unitPrice,
    discountRate: discountRate > 1 ? discountRate / 100 : discountRate
  }
}

export function toQuote(payload = {}) {
  const lines = (pick(payload, ['lines', 'items'], []) || []).map(toQuoteLine)
  const computedGross = lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0)
  const gross = num(pick(payload, ['subtotalAmount', 'subtotal_amount'], computedGross))
  const discountRate = num(pick(payload, ['discountRate', 'discount_rate'], 0))
  const totalAmount = num(pick(payload, ['totalAmount', 'total_amount', 'amount'],
    gross * (1 - discountRate)))
  const convertedContractId = String(pick(payload, ['convertedContractId', 'converted_contract_id'], ''))
  const status = convertedContractId
    ? 'CONVERTED'
    : mapEnum(QUOTE_STATUS_TO_VIEW, pick(payload, ['status'], 'DRAFT'), 'DRAFT')
  const version = num(pick(payload, ['version'], 1)) || 1
  const rawVersions = pick(payload, ['versions'], []) || []
  const versions = (rawVersions.length ? rawVersions : [{
    version,
    amount: totalAmount,
    discountRate,
    status,
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    note: pick(payload, ['remark'], '')
  }]).map(item => ({
    version: num(pick(item, ['version'], version)),
    amount: num(pick(item, ['amount', 'totalAmount', 'total_amount'], totalAmount)),
    discountRate: num(pick(item, ['discountRate', 'discount_rate'], discountRate)),
    status: mapEnum(QUOTE_STATUS_TO_VIEW, pick(item, ['status'], status), status),
    createdAt: pick(item, ['createdAt', 'created_at'], ''),
    note: pick(item, ['note', 'remark'], '')
  }))
  const approval = payload.approval || {
    approver: pick(payload, ['approvedBy', 'approved_by'], ''),
    at: pick(payload, ['approvedAt', 'approved_at'], ''),
    comment: pick(payload, ['approvalNote', 'approval_note'], ''),
    decision: pick(payload, ['status'], '') === 'APPROVED' ? 'APPROVED'
      : (pick(payload, ['status'], '') === 'REJECTED' ? 'REJECTED' : '')
  }
  const taxRate = num(pick(payload, ['taxRate', 'tax_rate'], 0))
  return {
    id: String(pick(payload, ['id', 'quoteId', 'quote_id'], '')),
    no: pick(payload, ['no', 'code', 'quoteNo', 'quote_no'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    opportunityId: String(pick(payload, ['opportunityId', 'opportunity_id'], '')),
    opportunityName: pick(payload, ['opportunityName', 'opportunity_name'], ''),
    status,
    latest: pick(payload, ['latest'], true),
    version,
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    validUntil: pick(payload, ['validUntil', 'valid_until'], ''),
    taxRate,
    discountRate,
    currency: pick(payload, ['currency'], 'CNY'),
    lines,
    lineCount: lines.length,
    versions,
    versionCount: versions.length || 1,
    amount: totalAmount,
    gross,
    net: totalAmount,
    taxAmount: 0,
    approval: {
      approver: pick(approval, ['approver'], ''),
      at: pick(approval, ['at', 'approvedAt', 'approved_at'], ''),
      comment: pick(approval, ['comment'], ''),
      decision: pick(approval, ['decision'], '')
    },
    contractId: convertedContractId,
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    remark: pick(payload, ['remark', 'note'], '')
  }
}

export function toQuotePage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  return {
    items: items.map(toQuote),
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], items.length)) || items.length,
    summary: payload.summary ? {
      total: num(payload.summary.total),
      pendingApproval: num(pick(payload.summary, ['pendingApproval', 'pending_approval'], 0)),
      approved: num(payload.summary.approved),
      converted: num(payload.summary.converted),
      totalAmount: num(pick(payload.summary, ['totalAmount', 'total_amount'], 0))
    } : null
  }
}

export function toContract(payload = {}) {
  const amountValue = num(pick(payload, ['amount', 'totalAmount', 'total_amount'], 0))
  const endDate = pick(payload, ['endDate', 'end_date'], '')
  const daysToEnd = endDate ? Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000) : 0
  return {
    id: String(pick(payload, ['id', 'contractId', 'contract_id'], '')),
    no: pick(payload, ['no', 'code', 'contractNo', 'contract_no'], ''),
    name: pick(payload, ['name', 'title', 'contractName', 'contract_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    opportunityId: String(pick(payload, ['opportunityId', 'opportunity_id'], '')),
    quoteId: String(pick(payload, ['quoteId', 'quote_id'], '')),
    grcContractId: String(pick(payload, ['grcContractId', 'grc_contract_id'], '')),
    amount: amountValue,
    status: mapEnum(CONTRACT_STATUS_TO_VIEW, pick(payload, ['status'], 'DRAFT'), 'DRAFT'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    paymentTerms: pick(payload, ['paymentTerms', 'payment_terms'], ''),
    startDate: pick(payload, ['startDate', 'start_date'], ''),
    endDate,
    signAt: pick(payload, ['signAt', 'sign_at', 'signedAt', 'signed_at'], ''),
    signedBy: pick(payload, ['signedBy', 'signed_by'], ''),
    clientSigner: pick(payload, ['clientSigner', 'client_signer'], ''),
    invoiceCount: num(pick(payload, ['invoiceCount', 'invoice_count'], 0)),
    invoicedAmount: num(pick(payload, ['invoicedAmount', 'invoiced_amount'], 0)),
    paidAmount: num(pick(payload, ['paidAmount', 'paid_amount'], 0)),
    daysToEnd: num(pick(payload, ['daysToEnd', 'days_to_end'], daysToEnd)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    remark: pick(payload, ['remark', 'note'], ''),
    terms: payload.terms || [],
    installments: payload.installments || [],
    invoices: (payload.invoices || []).map(item => ({
      id: String(pick(item, ['id'], '')),
      no: pick(item, ['no', 'invoiceNo', 'invoice_no'], ''),
      amount: num(pick(item, ['amount'], 0)),
      paidAmount: num(pick(item, ['paidAmount', 'paid_amount'], 0)),
      status: pick(item, ['status'], 'ISSUED'),
      issuedAt: pick(item, ['issuedAt', 'issued_at'], ''),
      dueAt: pick(item, ['dueAt', 'due_at'], '')
    })),
    account: payload.account ? toAccount(payload.account) : null,
    quote: payload.quote ? toQuote(payload.quote) : null
  }
}

export function toContractPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  return {
    items: items.map(toContract),
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], items.length)) || items.length,
    summary: payload.summary ? {
      total: num(payload.summary.total),
      pendingSign: num(pick(payload.summary, ['pendingSign', 'pending_sign'], 0)),
      active: num(payload.summary.active),
      totalAmount: num(pick(payload.summary, ['totalAmount', 'total_amount'], 0)),
      expiring: num(payload.summary.expiring)
    } : null
  }
}

/** 请求体：统一转契约 camelCase 字段（契约缺口字段在此裁剪） */
export function toAccountRequest(body = {}) {
  return {
    name: body.name,
    shortName: body.shortName,
    industry: body.industry,
    scale: body.scale,
    level: body.level ? mapEnum(ACCOUNT_LEVEL_TO_API, body.level) : undefined,
    status: body.status ? mapEnum(ACCOUNT_STATUS_TO_API, body.status) : undefined,
    ownerName: body.owner,
    region: body.region,
    website: body.website,
    phone: body.phone,
    address: body.address,
    taxNo: body.taxNo,
    source: body.source,
    tags: body.tags,
    remark: body.remark
  }
}

export function toActivityRequest(body = {}) {
  return {
    contactId: body.contactId,
    opportunityId: body.opportunityId,
    type: body.type,
    subject: body.title || body.subject,
    content: body.content,
    occurredAt: body.occurredAt
  }
}

export function toContactRequest(body = {}) {  return {
    name: body.name,
    title: body.title,
    department: body.department,
    phone: body.phone,
    mobile: body.mobile,
    email: body.email,
    wechat: body.wechat,
    primary: Boolean(body.primary),
    remark: body.remark
  }
}

export function toLeadRequest(body = {}) {
  return {
    name: body.name,
    contactName: body.contactName,
    contactPhone: body.phone,
    contactEmail: body.email,
    source: body.source ? mapEnum(LEAD_SOURCE_TO_API, body.source) : undefined,
    ownerName: body.owner,
    industry: body.industry,
    region: body.region,
    scale: body.scale,
    estimatedAmount: body.estimatedAmount,
    remark: body.remark
  }
}

export function toConvertRequest(body = {}) {
  return {
    accountId: body.accountId,
    accountName: body.name,
    opportunityName: body.opportunityName,
    amount: body.amount,
    ownerName: body.owner,
    remark: body.remark
  }
}

export function toOpportunityRequest(body = {}) {
  const probability = Number(body.probability)
  return {
    name: body.name,
    accountId: body.accountId,
    leadId: body.leadId,
    amount: body.amount,
    // 视图赢率为 0-1 小数，契约为 0-100 整数
    probability: Number.isFinite(probability)
      ? Math.round(probability <= 1 ? probability * 100 : probability) : undefined,
    expectedCloseDate: body.expectedCloseDate,
    ownerName: body.owner,
    competitor: body.competitor,
    remark: body.remark
  }
}

export function toQuoteRequest(body = {}) {
  const lines = body.lines || []
  const gross = lines.reduce((total, line) => total + num(line.quantity) * num(line.unitPrice), 0)
  const net = lines.reduce(
    (total, line) => total + num(line.quantity) * num(line.unitPrice) * (1 - num(line.discountRate)), 0)
  const discountRate = gross > 0 ? Math.round(((gross - net) / gross) * 10000) / 10000 : 0
  return {
    accountId: body.accountId,
    opportunityId: body.opportunityId,
    validUntil: body.validUntil,
    discountRate,
    ownerName: body.owner,
    remark: body.remark,
    lines: lines.map((line, index) => ({
      productCode: line.productCode || `SKU-${String(index + 1).padStart(3, '0')}`,
      productName: line.itemName || line.productName,
      spec: line.spec,
      unit: line.unit || '项',
      quantity: num(line.quantity),
      listPrice: num(line.unitPrice),
      unitPrice: num(line.unitPrice)
    }))
  }
}

export function toContractRequest(body = {}) {
  return {
    name: body.name,
    accountId: body.accountId,
    opportunityId: body.opportunityId,
    quoteId: body.quoteId,
    amount: body.amount,
    currency: body.currency,
    startDate: body.startDate,
    endDate: body.endDate,
    ownerName: body.owner,
    remark: body.remark,
    terms: body.terms,
    installments: body.installments
  }
}

// ---------------------------------------------------------------- 订单与履约
const ORDER_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING_CONFIRM',
  PENDING_CONFIRM: 'PENDING_CONFIRM',
  CONFIRMED: 'CONFIRMED',
  PARTIALLY_SHIPPED: 'PARTIALLY_SHIPPED',
  PARTIAL_SHIPPED: 'PARTIALLY_SHIPPED',
  SHIPPED: 'SHIPPED',
  RECEIVED: 'RECEIVED',
  COMPLETED: 'COMPLETED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED'
}

const ORDER_STATUS_TO_API = {
  DRAFT: 'DRAFT',
  PENDING_CONFIRM: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  PARTIALLY_SHIPPED: 'PARTIALLY_SHIPPED',
  SHIPPED: 'SHIPPED',
  RECEIVED: 'RECEIVED',
  COMPLETED: 'COMPLETED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED'
}

export function toOrderQuery(params = {}) {
  return {
    ...params,
    status: params.status && params.status !== 'ALL'
      ? mapEnum(ORDER_STATUS_TO_API, params.status) : undefined,
    paymentStatus: params.paymentStatus && params.paymentStatus !== 'ALL'
      ? params.paymentStatus : undefined
  }
}

export function toInvoiceBrief(item = {}) {
  return {
    id: String(pick(item, ['id', 'invoiceId', 'invoice_id'], '')),
    no: pick(item, ['no', 'invoiceNo', 'invoice_no'], ''),
    contractId: String(pick(item, ['contractId', 'contract_id'], '')),
    accountId: String(pick(item, ['accountId', 'account_id'], '')),
    amount: num(pick(item, ['amount', 'totalAmount', 'total_amount'], 0)),
    paidAmount: num(pick(item, ['paidAmount', 'paid_amount'], 0)),
    status: pick(item, ['status'], 'ISSUED'),
    issuedAt: pick(item, ['issuedAt', 'issued_at', 'invoiceDate', 'invoice_date'], ''),
    dueAt: pick(item, ['dueAt', 'due_at', 'dueDate', 'due_date'], '')
  }
}

function toShipment(item = {}) {
  return {
    id: String(pick(item, ['id', 'shipmentId', 'shipment_id'], '')),
    no: pick(item, ['no', 'shipmentNo', 'shipment_no'], ''),
    carrier: pick(item, ['carrier', 'logisticsCompany', 'logistics_company'], ''),
    trackingNo: pick(item, ['trackingNo', 'tracking_no', 'waybillNo', 'waybill_no'], ''),
    quantity: num(pick(item, ['quantity'], 1)),
    receiver: pick(item, ['receiver', 'consignee'], ''),
    shippedAt: pick(item, ['shippedAt', 'shipped_at'], ''),
    signedAt: pick(item, ['signedAt', 'signed_at'], ''),
    status: pick(item, ['status'], 'IN_TRANSIT'),
    note: pick(item, ['note', 'remark'], '')
  }
}

function toReturn(item = {}) {
  return {
    id: String(pick(item, ['id', 'returnId', 'return_id'], '')),
    no: pick(item, ['no', 'returnNo', 'return_no'], ''),
    reason: pick(item, ['reason', 'returnReason', 'return_reason'], ''),
    quantity: num(pick(item, ['quantity'], 1)),
    amount: num(pick(item, ['amount', 'refundAmount', 'refund_amount'], 0)),
    status: pick(item, ['status'], 'PENDING'),
    at: pick(item, ['at', 'createdAt', 'created_at', 'returnedAt', 'returned_at'], ''),
    note: pick(item, ['note', 'remark'], '')
  }
}

export function toOrder(payload = {}) {
  const lines = asArray(pick(payload, ['lines', 'items', 'orderLines', 'order_lines'], [])).map((item, index) => ({
    id: String(pick(item, ['id', 'lineId', 'line_id'], `line_${index}`)),
    itemName: pick(item, ['itemName', 'item_name', 'productName', 'product_name', 'name'], ''),
    spec: pick(item, ['spec', 'specification'], ''),
    unit: pick(item, ['unit'], '项'),
    quantity: num(pick(item, ['quantity', 'qty'], 1)),
    unitPrice: num(pick(item, ['unitPrice', 'unit_price', 'price'], 0)),
    discountRate: num(pick(item, ['discountRate', 'discount_rate', 'discount'], 0))
  }))
  const amountValue = num(pick(payload, ['amount', 'totalAmount', 'total_amount', 'orderAmount', 'order_amount'], 0))
  const paidAmount = num(pick(payload, ['paidAmount', 'paid_amount', 'receivedAmount', 'received_amount'], 0))
  const shipments = asArray(pick(payload, ['shipments', 'shippingRecords', 'shipping_records'], [])).map(toShipment)
  const returns = asArray(pick(payload, ['returns', 'returnRecords', 'return_records'], [])).map(toReturn)
  const invoices = asArray(pick(payload, ['invoices'], [])).map(toInvoiceBrief)
  const sortedShipments = [...shipments].sort((a, b) => String(b.shippedAt).localeCompare(String(a.shippedAt)))
  const sortedReturns = [...returns].sort((a, b) => String(b.at).localeCompare(String(a.at)))
  return {
    id: String(pick(payload, ['id', 'orderId', 'order_id'], '')),
    no: pick(payload, ['no', 'code', 'orderNo', 'order_no'], ''),
    name: pick(payload, ['name', 'title', 'orderName', 'order_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id', 'customerId', 'customer_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name', 'customerName', 'customer_name'], ''),
    source: pick(payload, ['source', 'orderSource', 'order_source'], 'MANUAL'),
    quoteId: String(pick(payload, ['quoteId', 'quote_id'], '')),
    contractId: String(pick(payload, ['contractId', 'contract_id'], '')),
    status: mapEnum(ORDER_STATUS_TO_VIEW, pick(payload, ['status'], 'DRAFT'), 'DRAFT'),
    paymentStatus: pick(payload, ['paymentStatus', 'payment_status'], 'UNPAID'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    taxRate: num(pick(payload, ['taxRate', 'tax_rate'], 0.06)),
    amount: amountValue,
    paidAmount,
    outstandingAmount: num(pick(payload, ['outstandingAmount', 'outstanding_amount'],
      Math.max(0, amountValue - paidAmount))),
    orderDate: pick(payload, ['orderDate', 'order_date'], ''),
    expectedDeliveryDate: pick(payload, ['expectedDeliveryDate', 'expected_delivery_date',
      'deliveryDate', 'delivery_date'], ''),
    contactName: pick(payload, ['contactName', 'contact_name', 'receiver', 'consignee'], ''),
    contactPhone: pick(payload, ['contactPhone', 'contact_phone', 'receiverPhone', 'receiver_phone'], ''),
    shippingAddress: pick(payload, ['shippingAddress', 'shipping_address', 'deliveryAddress',
      'delivery_address', 'address'], ''),
    lines,
    lineCount: lines.length,
    shipments: sortedShipments,
    shipmentCount: shipments.length,
    latestShipment: sortedShipments[0] || null,
    returns: sortedReturns,
    returnCount: returns.length,
    latestReturn: sortedReturns[0] || null,
    invoices,
    invoiceCount: num(pick(payload, ['invoiceCount', 'invoice_count'], invoices.length)),
    invoicedAmount: num(pick(payload, ['invoicedAmount', 'invoiced_amount'],
      invoices.reduce((total, item) => total + item.amount, 0))),
    remark: pick(payload, ['remark', 'note'], ''),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    account: payload.account ? toAccount(payload.account) : null,
    quote: payload.quote ? toQuote(payload.quote) : null,
    contract: payload.contract ? toContract(payload.contract) : null
  }
}

export function toOrderPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toOrder)
  const computed = {
    total: rows.length,
    pendingConfirm: rows.filter(item => ['DRAFT', 'PENDING_CONFIRM'].includes(item.status)).length,
    confirmed: rows.filter(item => item.status === 'CONFIRMED').length,
    shipping: rows.filter(item => ['PARTIALLY_SHIPPED', 'SHIPPED'].includes(item.status)).length,
    received: rows.filter(item => item.status === 'RECEIVED').length,
    completed: rows.filter(item => item.status === 'COMPLETED').length,
    returned: rows.filter(item => item.status === 'RETURNED').length,
    open: rows.filter(item => !['COMPLETED', 'RETURNED', 'CANCELLED'].includes(item.status)).length,
    totalAmount: rows.reduce((total, item) => total + item.amount, 0),
    paidAmount: rows.reduce((total, item) => total + item.paidAmount, 0),
    outstandingAmount: rows.reduce((total, item) => total + item.outstandingAmount, 0),
    overdue: rows.filter(item => item.paymentStatus === 'OVERDUE').length
  }
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], rows.length)) || rows.length,
    summary: payload.summary ? {
      ...computed,
      ...Object.fromEntries(Object.entries(payload.summary).map(([key, value]) => [
        key,
        key.startsWith('total') || key.endsWith('Amount') ? num(value) : num(value)
      ]))
    } : computed
  }
}

export function toOrderRequest(body = {}) {
  return {
    accountId: body.accountId,
    name: body.name,
    taxRate: body.taxRate,
    expectedDeliveryDate: body.expectedDeliveryDate,
    contactName: body.contactName,
    contactPhone: body.contactPhone,
    shippingAddress: body.shippingAddress,
    ownerName: body.owner,
    remark: body.remark,
    lines: asArray(body.lines).map((line, index) => ({
      productCode: line.productCode || `SKU-${String(index + 1).padStart(3, '0')}`,
      itemName: line.itemName,
      spec: line.spec,
      unit: line.unit || '项',
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discountRate: num(line.discountRate)
    }))
  }
}

export function toOrderFromQuoteRequest(body = {}) {
  return {
    quoteId: body.quoteId,
    expectedDeliveryDate: body.expectedDeliveryDate,
    contactName: body.contactName,
    contactPhone: body.contactPhone,
    shippingAddress: body.shippingAddress,
    remark: body.remark
  }
}

export function toOrderFromContractRequest(body = {}) {
  return {
    contractId: body.contractId,
    expectedDeliveryDate: body.expectedDeliveryDate,
    contactName: body.contactName,
    contactPhone: body.contactPhone,
    shippingAddress: body.shippingAddress,
    remark: body.remark
  }
}

export function toShipmentRequest(body = {}) {
  return {
    carrier: body.carrier,
    trackingNo: body.trackingNo,
    quantity: num(body.quantity || 1),
    receiver: body.receiver,
    shippedAt: body.shippedAt,
    note: body.note
  }
}

export function toReturnRequest(body = {}) {
  return {
    reason: body.reason,
    quantity: num(body.quantity || 1),
    amount: num(body.amount),
    note: body.note
  }
}

// ---------------------------------------------------------------- 会员与营销
const MEMBER_LEVEL_TO_VIEW = { BASIC: 'NORMAL', NORMAL: 'NORMAL', SILVER: 'SILVER', GOLD: 'GOLD', PLATINUM: 'PLATINUM' }
const MEMBER_LEVEL_TO_API = { NORMAL: 'BASIC', SILVER: 'SILVER', GOLD: 'GOLD', PLATINUM: 'PLATINUM' }
const MEMBER_STATUS_TO_VIEW = { ACTIVE: 'ACTIVE', INACTIVE: 'INACTIVE', DORMANT: 'INACTIVE', FROZEN: 'FROZEN' }

export function toMember(payload = {}) {
  const points = num(pick(payload, ['points', 'pointsBalance', 'points_balance'], 0))
  const ledger = Array.isArray(payload.points) ? payload.points : asArray(payload.pointsLedger)
  return {
    id: String(pick(payload, ['id', 'memberId', 'member_id'], '')),
    no: pick(payload, ['no', 'code', 'memberNo', 'member_no'], ''),
    name: pick(payload, ['name', 'memberName', 'member_name'], ''),
    phone: pick(payload, ['phone', 'mobile'], ''),
    email: pick(payload, ['email'], ''),
    level: mapEnum(MEMBER_LEVEL_TO_VIEW, pick(payload, ['level', 'memberLevel', 'member_level'], 'NORMAL'), 'NORMAL'),
    status: mapEnum(MEMBER_STATUS_TO_VIEW, pick(payload, ['status'], 'ACTIVE'), 'ACTIVE'),
    points,
    pointsBalance: points,
    totalSpend: num(pick(payload, ['totalSpend', 'total_spend', 'consumptionAmount', 'consumption_amount'], 0)),
    orderCount: num(pick(payload, ['orderCount', 'order_count'], 0)),
    joinDate: pick(payload, ['joinDate', 'join_date', 'createdAt', 'created_at'], ''),
    birthday: pick(payload, ['birthday'], ''),
    region: pick(payload, ['region'], ''),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    tags: Array.isArray(payload.tags)
      ? payload.tags.map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
      : [],
    preferredChannel: pick(payload, ['preferredChannel', 'preferred_channel'], 'WECHAT'),
    lastActiveAt: pick(payload, ['lastActiveAt', 'last_active_at', 'lastActiveTime', 'last_active_time'], ''),
    campaignCount: num(pick(payload, ['campaignCount', 'campaign_count'], 0)),
    convertedCampaignCount: num(pick(payload, ['convertedCampaignCount', 'converted_campaign_count'], 0)),
    remark: pick(payload, ['remark', 'note'], ''),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    pointsLedger: ledger.map(toPointsEntry),
    campaigns: asArray(payload.campaigns).map(toCampaignMember),
    coupons: asArray(payload.coupons).map(toCoupon),
    account: payload.account ? toAccount(payload.account) : null
  }
}

function toPointsEntry(payload = {}) {
  return {
    id: String(pick(payload, ['id', 'ledgerId', 'ledger_id'], '')),
    memberId: String(pick(payload, ['memberId', 'member_id'], '')),
    memberName: pick(payload, ['memberName', 'member_name'], ''),
    type: pick(payload, ['type', 'changeType', 'change_type'], 'EARN'),
    points: num(pick(payload, ['points', 'changePoints', 'change_points', 'amount'], 0)),
    balance: num(pick(payload, ['balance', 'pointsBalance', 'points_balance'], 0)),
    source: pick(payload, ['source', 'reason'], ''),
    refNo: pick(payload, ['refNo', 'ref_no', 'referenceNo', 'reference_no'], ''),
    at: pick(payload, ['at', 'createdAt', 'created_at'], ''),
    note: pick(payload, ['note', 'remark'], '')
  }
}

export function toMemberPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toMember)
  const computed = {
    total: rows.length,
    active: rows.filter(item => item.status === 'ACTIVE').length,
    inactive: rows.filter(item => item.status === 'INACTIVE').length,
    frozen: rows.filter(item => item.status === 'FROZEN').length,
    highLevel: rows.filter(item => ['GOLD', 'PLATINUM'].includes(item.level)).length,
    points: rows.reduce((total, item) => total + item.points, 0),
    totalSpend: rows.reduce((total, item) => total + item.totalSpend, 0),
    avgSpend: rows.length ? rows.reduce((total, item) => total + item.totalSpend, 0) / rows.length : 0
  }
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], rows.length)) || rows.length,
    summary: payload.summary ? { ...computed, ...payload.summary } : computed
  }
}

export function toPointsPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toPointsEntry)
  const computed = {
    total: rows.length,
    earn: rows.filter(item => item.type === 'EARN').reduce((total, item) => total + Math.abs(item.points), 0),
    redeem: rows.filter(item => item.type === 'REDEEM').reduce((total, item) => total + Math.abs(item.points), 0),
    adjust: rows.filter(item => item.type === 'ADJUST').reduce((total, item) => total + item.points, 0),
    expire: rows.filter(item => item.type === 'EXPIRE').reduce((total, item) => total + Math.abs(item.points), 0),
    net: rows.reduce((total, item) => total + item.points, 0)
  }
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], rows.length)) || rows.length,
    summary: payload.summary ? { ...computed, ...payload.summary } : computed
  }
}

export function toMemberRequest(body = {}) {
  return {
    name: body.name,
    phone: body.phone,
    email: body.email,
    level: body.level ? mapEnum(MEMBER_LEVEL_TO_API, body.level) : undefined,
    status: body.status,
    birthday: body.birthday,
    region: body.region,
    ownerName: body.owner,
    preferredChannel: body.preferredChannel,
    tags: body.tags,
    remark: body.remark
  }
}

export function toPointsRequest(body = {}) {
  return {
    type: body.type,
    points: num(body.points),
    source: body.source,
    refNo: body.refNo,
    note: body.note
  }
}

export function toCoupon(payload = {}) {
  const issued = num(pick(payload, ['issued', 'issuedCount', 'issued_count'], 0))
  const used = num(pick(payload, ['used', 'usedCount', 'used_count'], 0))
  return {
    id: String(pick(payload, ['id', 'couponId', 'coupon_id'], '')),
    code: pick(payload, ['code', 'couponCode', 'coupon_code'], ''),
    name: pick(payload, ['name', 'couponName', 'coupon_name'], ''),
    type: pick(payload, ['type', 'couponType', 'coupon_type'], 'AMOUNT'),
    value: num(pick(payload, ['value', 'discountValue', 'discount_value'], 0)),
    threshold: num(pick(payload, ['threshold', 'minAmount', 'min_amount'], 0)),
    status: pick(payload, ['status'], 'ACTIVE'),
    issued,
    used,
    remaining: Math.max(0, issued - used),
    usedRate: issued > 0 ? used / issued : 0,
    validFrom: pick(payload, ['validFrom', 'valid_from', 'startDate', 'start_date'], ''),
    validTo: pick(payload, ['validTo', 'valid_to', 'endDate', 'end_date'], ''),
    memberLevel: mapEnum(MEMBER_LEVEL_TO_VIEW, pick(payload, ['memberLevel', 'member_level'], ''), ''),
    campaignId: String(pick(payload, ['campaignId', 'campaign_id'], '')),
    createdAt: pick(payload, ['createdAt', 'created_at'], '')
  }
}

export function toCouponPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toCoupon)
  const computed = {
    total: rows.length,
    active: rows.filter(item => item.status === 'ACTIVE').length,
    scheduled: rows.filter(item => item.status === 'SCHEDULED').length,
    issued: rows.reduce((total, item) => total + item.issued, 0),
    used: rows.reduce((total, item) => total + item.used, 0),
    expiring: 0
  }
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], rows.length)) || rows.length,
    summary: payload.summary ? { ...computed, ...payload.summary } : computed
  }
}

export function toCouponRequest(body = {}) {
  return {
    code: body.code,
    name: body.name,
    type: body.type,
    value: num(body.value),
    threshold: num(body.threshold),
    validFrom: body.validFrom,
    validTo: body.validTo,
    memberLevel: body.memberLevel ? mapEnum(MEMBER_LEVEL_TO_API, body.memberLevel) : '',
    campaignId: body.campaignId,
    status: body.status
  }
}

const CAMPAIGN_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  SCHEDULED: 'SCHEDULED',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  FINISHED: 'FINISHED',
  COMPLETED: 'FINISHED'
}

function toCampaignMember(payload = {}) {
  return {
    id: String(pick(payload, ['id', 'campaignMemberId', 'campaign_member_id'], '')),
    campaignId: String(pick(payload, ['campaignId', 'campaign_id'], '')),
    memberId: String(pick(payload, ['memberId', 'member_id'], '')),
    memberName: pick(payload, ['memberName', 'member_name', 'name'], ''),
    memberNo: pick(payload, ['memberNo', 'member_no'], ''),
    level: mapEnum(MEMBER_LEVEL_TO_VIEW, pick(payload, ['level', 'memberLevel', 'member_level'], 'NORMAL'), 'NORMAL'),
    status: pick(payload, ['status'], 'TARGETED'),
    channel: pick(payload, ['channel'], 'WECHAT'),
    joinedAt: pick(payload, ['joinedAt', 'joined_at'], ''),
    convertedAt: pick(payload, ['convertedAt', 'converted_at'], ''),
    revenue: num(pick(payload, ['revenue', 'convertedAmount', 'converted_amount'], 0)),
    member: payload.member ? toMember(payload.member) : null
  }
}

export function toCampaign(payload = {}) {
  const budget = num(pick(payload, ['budget', 'budgetAmount', 'budget_amount'], 0))
  const cost = num(pick(payload, ['cost', 'actualCost', 'actual_cost'], 0))
  const revenue = num(pick(payload, ['revenue', 'convertedRevenue', 'converted_revenue'], 0))
  const memberCount = num(pick(payload, ['memberCount', 'member_count'], 0))
  const orderCount = num(pick(payload, ['orderCount', 'order_count'], 0))
  return {
    id: String(pick(payload, ['id', 'campaignId', 'campaign_id'], '')),
    no: pick(payload, ['no', 'code', 'campaignNo', 'campaign_no'], ''),
    name: pick(payload, ['name', 'campaignName', 'campaign_name'], ''),
    type: pick(payload, ['type', 'campaignType', 'campaign_type'], 'PROMOTION'),
    status: mapEnum(CAMPAIGN_STATUS_TO_VIEW, pick(payload, ['status'], 'DRAFT'), 'DRAFT'),
    channel: pick(payload, ['channel'], 'WECHAT'),
    segmentId: String(pick(payload, ['segmentId', 'segment_id'], '')),
    segmentName: pick(payload, ['segmentName', 'segment_name'], ''),
    segmentNo: pick(payload, ['segmentNo', 'segment_no'], ''),
    budget,
    cost,
    revenue,
    orderCount,
    leadCount: num(pick(payload, ['leadCount', 'lead_count'], 0)),
    memberCount,
    convertedCount: num(pick(payload, ['convertedCount', 'converted_count'], 0)),
    roi: num(pick(payload, ['roi'], cost > 0 ? (revenue - cost) / cost : 0)),
    conversionRate: num(pick(payload, ['conversionRate', 'conversion_rate'],
      memberCount > 0 ? num(pick(payload, ['convertedCount', 'converted_count'], 0)) / memberCount : 0)),
    remainingBudget: num(pick(payload, ['remainingBudget', 'remaining_budget'], Math.max(0, budget - cost))),
    budgetUsedRate: num(pick(payload, ['budgetUsedRate', 'budget_used_rate'],
      budget > 0 ? cost / budget : 0)),
    startDate: pick(payload, ['startDate', 'start_date'], ''),
    endDate: pick(payload, ['endDate', 'end_date'], ''),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    goal: pick(payload, ['goal', 'objective', 'description'], ''),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    members: asArray(payload.members).map(toCampaignMember),
    segment: payload.segment ? toSegment(payload.segment) : null,
    metrics: payload.metrics ? {
      budget: num(payload.metrics.budget),
      cost: num(payload.metrics.cost),
      revenue: num(payload.metrics.revenue),
      roi: num(payload.metrics.roi),
      conversionRate: num(payload.metrics.conversionRate),
      orderCount: num(payload.metrics.orderCount),
      leadCount: num(payload.metrics.leadCount),
      memberCount: num(payload.metrics.memberCount),
      convertedCount: num(payload.metrics.convertedCount),
      remainingBudget: num(payload.metrics.remainingBudget)
    } : null
  }
}

export function toCampaignPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toCampaign)
  const cost = rows.reduce((total, item) => total + item.cost, 0)
  const revenue = rows.reduce((total, item) => total + item.revenue, 0)
  const computed = {
    total: rows.length,
    running: rows.filter(item => item.status === 'RUNNING').length,
    scheduled: rows.filter(item => item.status === 'SCHEDULED').length,
    finished: rows.filter(item => item.status === 'FINISHED').length,
    budget: rows.reduce((total, item) => total + item.budget, 0),
    cost,
    revenue,
    roi: cost > 0 ? (revenue - cost) / cost : 0,
    orderCount: rows.reduce((total, item) => total + item.orderCount, 0),
    memberCount: rows.reduce((total, item) => total + item.memberCount, 0)
  }
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], rows.length)) || rows.length,
    summary: payload.summary ? { ...computed, ...payload.summary } : computed
  }
}

export function toCampaignRequest(body = {}) {
  return {
    name: body.name,
    type: body.type,
    channel: body.channel,
    segmentId: body.segmentId,
    budget: num(body.budget),
    startDate: body.startDate,
    endDate: body.endDate,
    ownerName: body.owner,
    goal: body.goal,
    memberCount: body.memberCount
  }
}

export function toSegment(payload = {}) {
  const criteria = payload.criteria || payload.rule || {}
  return {
    id: String(pick(payload, ['id', 'segmentId', 'segment_id'], '')),
    no: pick(payload, ['no', 'code', 'segmentNo', 'segment_no'], ''),
    name: pick(payload, ['name', 'segmentName', 'segment_name'], ''),
    description: pick(payload, ['description', 'desc'], ''),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    status: pick(payload, ['status'], 'ACTIVE'),
    memberCount: num(pick(payload, ['memberCount', 'member_count'], 0)),
    criteria: {
      levels: asArray(pick(criteria, ['levels', 'memberLevels', 'member_levels'], []))
        .map(item => mapEnum(MEMBER_LEVEL_TO_VIEW, item, item)),
      tags: asArray(pick(criteria, ['tags'], [])),
      regions: asArray(pick(criteria, ['regions', 'region'], [])),
      minSpend: num(pick(criteria, ['minSpend', 'min_spend'], 0)),
      lastActiveDays: num(pick(criteria, ['lastActiveDays', 'last_active_days'], 0))
    },
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], '')
  }
}

export function toSegmentPage(payload = {}) {
  const items = asArray(pick(payload, ['items', 'records', 'list', 'content'], []))
  const rows = items.map(toSegment)
  return {
    items: rows,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], rows.length)),
    summary: payload.summary ? {
      total: num(payload.summary.total),
      active: num(payload.summary.active),
      memberCount: num(pick(payload.summary, ['memberCount', 'member_count'], 0)),
      avgSize: num(pick(payload.summary, ['avgSize', 'avg_size'], 0))
    } : {
      total: rows.length,
      active: rows.filter(item => item.status === 'ACTIVE').length,
      memberCount: rows.reduce((total, item) => total + item.memberCount, 0),
      avgSize: rows.length
        ? Math.round(rows.reduce((total, item) => total + item.memberCount, 0) / rows.length)
        : 0
    }
  }
}

export function toSegmentRequest(body = {}) {
  return {
    name: body.name,
    description: body.description,
    ownerName: body.owner,
    status: body.status,
    criteria: {
      levels: asArray(body.criteria?.levels).map(item => mapEnum(MEMBER_LEVEL_TO_API, item, item)),
      tags: asArray(body.criteria?.tags),
      regions: asArray(body.criteria?.regions),
      minSpend: num(body.criteria?.minSpend),
      lastActiveDays: num(body.criteria?.lastActiveDays)
    }
  }
}
