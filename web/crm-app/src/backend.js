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
  const items = pick(payload, ['items', 'records', 'list', 'content'], []) || []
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
  const items = pick(payload, ['items', 'records', 'list', 'content'], []) || []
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
  const items = pick(payload, ['items', 'records', 'list', 'content'], []) || []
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
  const items = pick(payload, ['items', 'records', 'list', 'content'], []) || []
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
  const items = pick(payload, ['items', 'records', 'list', 'content'], []) || []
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
