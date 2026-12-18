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
    level: pick(payload, ['level', 'grade'], 'C'),
    status: pick(payload, ['status'], 'POTENTIAL'),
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

export function toTimeline(payload = {}) {
  const items = Array.isArray(payload) ? payload : (pick(payload, ['items', 'records', 'list'], []) || [])
  return items.map(item => ({
    id: String(pick(item, ['id', 'activityId', 'activity_id'], '')),
    accountId: String(pick(item, ['accountId', 'account_id'], '')),
    accountName: pick(item, ['accountName', 'account_name'], ''),
    type: pick(item, ['type', 'activityType', 'activity_type'], 'NOTE'),
    title: pick(item, ['title', 'subject'], ''),
    content: pick(item, ['content', 'description', 'detail'], ''),
    actor: pick(item, ['actor', 'operator', 'createdBy', 'created_by'], ''),
    at: pick(item, ['at', 'occurredAt', 'occurred_at', 'createdAt', 'created_at'], '')
  }))
}

export function toAggregate(payload = {}) {
  const summary = payload.summary || payload
  return {
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    summary: {
      openOpportunityCount: num(pick(summary, ['openOpportunityCount', 'open_opportunity_count'], 0)),
      pipelineAmount: num(pick(summary, ['pipelineAmount', 'pipeline_amount'], 0)),
      weightedAmount: num(pick(summary, ['weightedAmount', 'weighted_amount'], 0)),
      quoteCount: num(pick(summary, ['quoteCount', 'quote_count'], 0)),
      quoteAmount: num(pick(summary, ['quoteAmount', 'quote_amount'], 0)),
      contractCount: num(pick(summary, ['contractCount', 'contract_count'], 0)),
      contractAmount: num(pick(summary, ['contractAmount', 'contract_amount'], 0)),
      invoiceCount: num(pick(summary, ['invoiceCount', 'invoice_count'], 0)),
      invoicedAmount: num(pick(summary, ['invoicedAmount', 'invoiced_amount'], 0)),
      unpaidAmount: num(pick(summary, ['unpaidAmount', 'unpaid_amount'], 0)),
      overdueCount: num(pick(summary, ['overdueCount', 'overdue_count'], 0)),
      lastActivityAt: pick(summary, ['lastActivityAt', 'last_activity_at'], '')
    },
    opportunities: (payload.opportunities || []).map(toOpportunity),
    quotes: (payload.quotes || []).map(toQuote),
    contracts: (payload.contracts || []).map(toContract),
    invoices: (payload.invoices || []).map(item => ({
      id: String(pick(item, ['id', 'invoiceId', 'invoice_id'], '')),
      no: pick(item, ['no', 'invoiceNo', 'invoice_no'], ''),
      contractId: String(pick(item, ['contractId', 'contract_id'], '')),
      accountId: String(pick(item, ['accountId', 'account_id'], '')),
      amount: num(pick(item, ['amount', 'totalAmount', 'total_amount'], 0)),
      paidAmount: num(pick(item, ['paidAmount', 'paid_amount'], 0)),
      status: pick(item, ['status'], 'ISSUED'),
      issuedAt: pick(item, ['issuedAt', 'issued_at', 'issueDate', 'issue_date'], ''),
      dueAt: pick(item, ['dueAt', 'due_at', 'dueDate', 'due_date'], '')
    }))
  }
}

export function toLead(payload = {}) {
  return {
    id: String(pick(payload, ['id', 'leadId', 'lead_id'], '')),
    no: pick(payload, ['no', 'code', 'leadNo', 'lead_no'], ''),
    name: pick(payload, ['name', 'leadName', 'lead_name'], ''),
    company: pick(payload, ['company', 'companyName', 'company_name'], ''),
    contactName: pick(payload, ['contactName', 'contact_name'], ''),
    title: pick(payload, ['title'], ''),
    phone: pick(payload, ['phone', 'mobile'], ''),
    email: pick(payload, ['email'], ''),
    source: pick(payload, ['source'], 'WEB'),
    status: pick(payload, ['status'], 'NEW'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    industry: pick(payload, ['industry'], 'IT'),
    region: pick(payload, ['region'], ''),
    score: num(pick(payload, ['score'], 0)),
    estimatedAmount: num(pick(payload, ['estimatedAmount', 'estimated_amount'], 0)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    remark: pick(payload, ['remark', 'note'], ''),
    lostReason: pick(payload, ['lostReason', 'lost_reason'], ''),
    convertedAccountId: String(pick(payload, ['convertedAccountId', 'converted_account_id'], '')),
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
  return {
    id: String(pick(payload, ['id', 'opportunityId', 'opportunity_id'], '')),
    no: pick(payload, ['no', 'code', 'opportunityNo', 'opportunity_no'], ''),
    name: pick(payload, ['name', 'opportunityName', 'opportunity_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    accountLevel: pick(payload, ['accountLevel', 'account_level'], ''),
    stage: pick(payload, ['stage'], 'QUALIFY'),
    amount: amountValue,
    probability,
    weightedAmount: num(pick(payload, ['weightedAmount', 'weighted_amount'], amountValue * probability)),
    expectedCloseDate: pick(payload, ['expectedCloseDate', 'expected_close_date'], ''),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    source: pick(payload, ['source'], ''),
    competitors: (Array.isArray(competitors) ? competitors : []).map(item => ({
      name: pick(item, ['name', 'competitorName', 'competitor_name'], ''),
      threat: pick(item, ['threat', 'level'], 'MEDIUM'),
      note: pick(item, ['note', 'remark', 'description'], '')
    })),
    competitorCount: num(pick(payload, ['competitorCount', 'competitor_count'], (competitors || []).length)),
    winReason: pick(payload, ['winReason', 'win_reason'], ''),
    lossReason: pick(payload, ['lossReason', 'loss_reason'], ''),
    closeNote: pick(payload, ['closeNote', 'close_note'], ''),
    isOpen: pick(payload, ['isOpen', 'is_open'], !['WON', 'LOST'].includes(pick(payload, ['stage'], 'QUALIFY'))),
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
  const gross = lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0)
  const net = lines.reduce((total, line) => total + line.quantity * line.unitPrice * (1 - line.discountRate), 0)
  const taxRate = num(pick(payload, ['taxRate', 'tax_rate'], 0.06))
  const totalAmount = num(pick(payload, ['amount', 'totalAmount', 'total_amount', 'grandTotal', 'grand_total'],
    Math.round((net * (1 + taxRate)) * 100) / 100))
  const versions = (pick(payload, ['versions'], []) || []).map(item => ({
    version: num(pick(item, ['version'], 1)),
    amount: num(pick(item, ['amount', 'totalAmount', 'total_amount'], 0)),
    discountRate: num(pick(item, ['discountRate', 'discount_rate'], 0)),
    status: pick(item, ['status'], 'DRAFT'),
    createdAt: pick(item, ['createdAt', 'created_at'], ''),
    note: pick(item, ['note', 'remark'], '')
  }))
  return {
    id: String(pick(payload, ['id', 'quoteId', 'quote_id'], '')),
    no: pick(payload, ['no', 'code', 'quoteNo', 'quote_no'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    opportunityId: String(pick(payload, ['opportunityId', 'opportunity_id'], '')),
    opportunityName: pick(payload, ['opportunityName', 'opportunity_name'], ''),
    status: pick(payload, ['status'], 'DRAFT'),
    version: num(pick(payload, ['version'], 1)) || 1,
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    validUntil: pick(payload, ['validUntil', 'valid_until'], ''),
    taxRate,
    discountRate: num(pick(payload, ['discountRate', 'discount_rate'], gross > 0 ? (gross - net) / gross : 0)),
    currency: pick(payload, ['currency'], 'CNY'),
    lines,
    lineCount: lines.length,
    versions,
    versionCount: versions.length || 1,
    amount: totalAmount,
    gross,
    net: Math.round(net * 100) / 100,
    taxAmount: Math.round(net * taxRate * 100) / 100,
    approval: {
      approver: pick(payload.approval || {}, ['approver'], ''),
      at: pick(payload.approval || {}, ['at', 'approvedAt', 'approved_at'], ''),
      comment: pick(payload.approval || {}, ['comment'], ''),
      decision: pick(payload.approval || {}, ['decision'], '')
    },
    contractId: String(pick(payload, ['contractId', 'contract_id'], '')),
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
  return {
    id: String(pick(payload, ['id', 'contractId', 'contract_id'], '')),
    no: pick(payload, ['no', 'code', 'contractNo', 'contract_no'], ''),
    name: pick(payload, ['name', 'title', 'contractName', 'contract_name'], ''),
    accountId: String(pick(payload, ['accountId', 'account_id'], '')),
    accountName: pick(payload, ['accountName', 'account_name'], ''),
    quoteId: String(pick(payload, ['quoteId', 'quote_id'], '')),
    amount: amountValue,
    status: pick(payload, ['status'], 'DRAFT'),
    owner: pick(payload, ['owner', 'ownerName', 'owner_name'], ''),
    paymentTerms: pick(payload, ['paymentTerms', 'payment_terms'], 'NET_60'),
    startDate: pick(payload, ['startDate', 'start_date'], ''),
    endDate: pick(payload, ['endDate', 'end_date'], ''),
    signAt: pick(payload, ['signAt', 'sign_at', 'signedAt', 'signed_at'], ''),
    signedBy: pick(payload, ['signedBy', 'signed_by'], ''),
    clientSigner: pick(payload, ['clientSigner', 'client_signer'], ''),
    invoiceCount: num(pick(payload, ['invoiceCount', 'invoice_count'], 0)),
    invoicedAmount: num(pick(payload, ['invoicedAmount', 'invoiced_amount'], 0)),
    paidAmount: num(pick(payload, ['paidAmount', 'paid_amount'], 0)),
    daysToEnd: num(pick(payload, ['daysToEnd', 'days_to_end'], 0)),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], ''),
    remark: pick(payload, ['remark', 'note'], ''),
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

/** 请求体：统一转后端常见 snake_case 契约 */
export function toAccountRequest(body = {}) {
  return {
    name: body.name,
    short_name: body.shortName,
    industry: body.industry,
    scale: body.scale,
    level: body.level,
    status: body.status,
    owner: body.owner,
    region: body.region,
    website: body.website,
    phone: body.phone,
    email: body.email,
    address: body.address,
    tax_no: body.taxNo,
    credit_limit: body.creditLimit,
    annual_revenue: body.annualRevenue,
    employees: body.employees,
    source: body.source,
    tags: body.tags,
    contacts: body.contacts,
    remark: body.remark
  }
}

export function toContactRequest(body = {}) {
  return {
    name: body.name,
    title: body.title,
    phone: body.phone,
    email: body.email,
    is_primary: Boolean(body.primary)
  }
}

export function toLeadRequest(body = {}) {
  return {
    name: body.name,
    company: body.company,
    contact_name: body.contactName,
    title: body.title,
    phone: body.phone,
    email: body.email,
    source: body.source,
    owner: body.owner,
    industry: body.industry,
    region: body.region,
    score: body.score,
    estimated_amount: body.estimatedAmount,
    remark: body.remark
  }
}

export function toOpportunityRequest(body = {}) {
  return {
    name: body.name,
    account_id: body.accountId,
    stage: body.stage,
    amount: body.amount,
    probability: body.probability,
    expected_close_date: body.expectedCloseDate,
    owner: body.owner,
    source: body.source
  }
}

export function toQuoteRequest(body = {}) {
  return {
    account_id: body.accountId,
    opportunity_id: body.opportunityId,
    valid_until: body.validUntil,
    tax_rate: body.taxRate,
    owner: body.owner,
    remark: body.remark,
    lines: (body.lines || []).map(line => ({
      item_name: line.itemName,
      spec: line.spec,
      unit: line.unit,
      quantity: line.quantity,
      unit_price: line.unitPrice,
      discount_rate: line.discountRate
    }))
  }
}

export function toContractRequest(body = {}) {
  return {
    name: body.name,
    account_id: body.accountId,
    quote_id: body.quoteId,
    amount: body.amount,
    owner: body.owner,
    payment_terms: body.paymentTerms,
    start_date: body.startDate,
    end_date: body.endDate,
    remark: body.remark
  }
}
