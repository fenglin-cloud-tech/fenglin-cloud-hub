// 应收真实接口适配层：把 /api/fin/ar/** 出参转换为组件视图模型，并把表单翻译为契约入参。
// 契约文件 fin.yaml 当前仅覆盖总账；应收接口路径与字段按 REST 约定实现，字段命名做容错映射。

const round2 = value => Math.round((Number(value) || 0) * 100) / 100

function pick(source, keys, fallback = undefined) {
  if (!source || typeof source !== 'object') {
    return fallback
  }
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && source[key] !== '') {
      return source[key]
    }
  }
  return fallback
}

function listOf(payload) {
  if (!payload) {
    return []
  }
  if (Array.isArray(payload)) {
    return payload
  }
  const value = payload.items || payload.records || payload.rows || payload.list || payload.content
  return Array.isArray(value) ? value : []
}

function num(value) {
  const result = Number(value)
  return Number.isFinite(result) ? round2(result) : 0
}

function text(value, fallback = '') {
  return value === undefined || value === null ? fallback : String(value)
}

export function toCustomer(customer = {}) {
  return {
    id: text(pick(customer, ['id', 'customerId'], '')),
    code: text(pick(customer, ['code', 'customerCode', 'no'], '')),
    name: pick(customer, ['name', 'customerName'], ''),
    shortName: pick(customer, ['shortName', 'abbr'], ''),
    level: pick(customer, ['level', 'customerLevel'], 'C'),
    industry: pick(customer, ['industry'], ''),
    contact: pick(customer, ['contact', 'contactName'], ''),
    phone: pick(customer, ['phone', 'mobile', 'telephone'], ''),
    email: pick(customer, ['email'], ''),
    taxNo: pick(customer, ['taxNo', 'taxNumber'], ''),
    address: pick(customer, ['address'], ''),
    creditLimit: num(pick(customer, ['creditLimit'], 0)),
    usedCredit: num(pick(customer, ['usedCredit', 'receivableBalance', 'outstanding'], 0)),
    availableCredit: num(pick(customer, ['availableCredit'], 0)),
    creditRatio: num(pick(customer, ['creditRatio', 'usageRate'], 0)),
    creditStatus: pick(customer, ['creditStatus'], 'NORMAL'),
    paymentTerms: Number(pick(customer, ['paymentTerms'], 30)) || 30,
    status: pick(customer, ['status'], 'ACTIVE'),
    owner: pick(customer, ['owner', 'ownerName'], ''),
    overdueAmount: num(pick(customer, ['overdueAmount'], 0)),
    invoiceCount: Number(pick(customer, ['invoiceCount'], 0)) || 0,
    createdAt: pick(customer, ['createdAt', 'createTime'], '')
  }
}

export function toCustomerPage(payload = {}) {
  const items = listOf(payload).map(toCustomer)
  return {
    items,
    total: Number(payload?.total) || items.length,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 50,
    summary: payload?.summary || {
      total: items.length,
      exceeded: items.filter(item => item.creditStatus === 'EXCEEDED').length,
      warning: items.filter(item => item.creditStatus === 'WARNING').length,
      frozen: items.filter(item => item.status === 'FROZEN').length
    }
  }
}

export function toInvoice(invoice = {}) {
  const lines = listOf({ items: invoice.lines || invoice.items || invoice.details || [] }).map(line => ({
    name: pick(line, ['name', 'itemName', 'description'], ''),
    qty: Number(pick(line, ['qty', 'quantity'], 1)) || 1,
    unitPrice: num(pick(line, ['unitPrice', 'price'], 0)),
    taxRate: Number(pick(line, ['taxRate'], 13)) || 13,
    amount: num(pick(line, ['amount', 'totalAmount'], 0))
  }))
  const amount = num(pick(invoice, ['amount', 'totalAmount', 'invoiceAmount'], 0))
  const paidAmount = num(pick(invoice, ['paidAmount', 'receivedAmount', 'settledAmount'], 0))
  const outstanding = num(pick(invoice, ['outstanding', 'outstandingAmount', 'unpaidAmount'], amount - paidAmount))
  return {
    id: text(pick(invoice, ['id', 'invoiceId'], '')),
    no: pick(invoice, ['no', 'invoiceNo', 'number'], ''),
    customerId: text(pick(invoice, ['customerId'], '')),
    customerName: pick(invoice, ['customerName'], ''),
    customerCode: pick(invoice, ['customerCode'], ''),
    customerLevel: pick(invoice, ['customerLevel'], ''),
    issueDate: pick(invoice, ['issueDate', 'invoiceDate', 'bizDate'], ''),
    dueDate: pick(invoice, ['dueDate', 'paymentDueDate'], ''),
    amount,
    paidAmount,
    outstanding,
    overdueDays: Number(pick(invoice, ['overdueDays'], 0)) || 0,
    overdue: Boolean(pick(invoice, ['overdue'], false)) || Number(pick(invoice, ['overdueDays'], 0)) > 0,
    status: pick(invoice, ['status'], 'DRAFT'),
    netAmount: num(pick(invoice, ['netAmount'], 0)),
    taxAmount: num(pick(invoice, ['taxAmount'], 0)),
    currency: pick(invoice, ['currency'], 'CNY'),
    memo: pick(invoice, ['memo', 'remark', 'summary'], ''),
    owner: pick(invoice, ['owner', 'ownerName', 'createdBy'], ''),
    lines
  }
}

export function toInvoicePage(payload = {}) {
  const items = listOf(payload).map(toInvoice)
  return {
    items,
    total: Number(payload?.total) || items.length,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 10,
    summary: payload?.summary || {
      count: items.length,
      amount: round2(items.reduce((sum, item) => sum + item.amount, 0)),
      outstanding: round2(items.reduce((sum, item) => sum + item.outstanding, 0)),
      overdue: round2(items.filter(item => item.overdue).reduce((sum, item) => sum + item.outstanding, 0))
    }
  }
}

export function toReceipt(receipt = {}) {
  const allocations = listOf({ items: receipt.allocations || receipt.writeOffs || [] }).map(item => ({
    invoiceId: text(pick(item, ['invoiceId'], '')),
    invoiceNo: pick(item, ['invoiceNo'], ''),
    amount: num(pick(item, ['amount', 'writeOffAmount'], 0))
  }))
  const amount = num(pick(receipt, ['amount', 'receiptAmount'], 0))
  const allocatedAmount = num(pick(receipt, ['allocatedAmount'], allocations.reduce((sum, item) => sum + item.amount, 0)))
  return {
    id: text(pick(receipt, ['id', 'receiptId'], '')),
    no: pick(receipt, ['no', 'receiptNo', 'number'], ''),
    customerId: text(pick(receipt, ['customerId'], '')),
    customerName: pick(receipt, ['customerName'], ''),
    customerCode: pick(receipt, ['customerCode'], ''),
    date: pick(receipt, ['date', 'receiptDate'], ''),
    amount,
    method: pick(receipt, ['method', 'paymentMethod'], 'BANK'),
    bankAccount: pick(receipt, ['bankAccount'], ''),
    memo: pick(receipt, ['memo', 'remark'], ''),
    owner: pick(receipt, ['owner', 'ownerName', 'createdBy'], ''),
    allocatedAmount,
    remaining: num(pick(receipt, ['remaining'], amount - allocatedAmount)),
    status: pick(receipt, ['status'], 'DRAFT'),
    allocations
  }
}

export function toReceiptPage(payload = {}) {
  const items = listOf(payload).map(toReceipt)
  return {
    items,
    total: Number(payload?.total) || items.length,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 10,
    summary: payload?.summary || {
      count: items.length,
      amount: round2(items.reduce((sum, item) => sum + item.amount, 0)),
      unallocated: round2(items.reduce((sum, item) => sum + item.remaining, 0))
    }
  }
}

export function toInvoiceDetail(payload = {}) {
  const invoice = toInvoice(payload.invoice || payload)
  const customer = toCustomer(payload.customer || {})
  const receipts = listOf({ items: payload.receipts || [] }).map(toReceipt)
  const credit = payload.credit || {}
  return {
    invoice,
    customer,
    receipts,
    credit: {
      creditLimit: num(pick(credit, ['creditLimit'], customer.creditLimit)),
      usedCredit: num(pick(credit, ['usedCredit'], customer.usedCredit)),
      availableCredit: num(pick(credit, ['availableCredit'], customer.availableCredit)),
      creditRatio: num(pick(credit, ['creditRatio'], customer.creditRatio)),
      creditStatus: pick(credit, ['creditStatus'], customer.creditStatus || 'NORMAL'),
      projected: num(pick(credit, ['projected'], customer.usedCredit)),
      projectedRatio: num(pick(credit, ['projectedRatio'], customer.creditRatio))
    },
    timeline: Array.isArray(payload.timeline) ? payload.timeline : []
  }
}

export function toAging(payload = {}) {
  const buckets = listOf({ items: payload.buckets || [] }).map(item => ({
    key: pick(item, ['key', 'bucket'], ''),
    label: pick(item, ['label', 'name'], ''),
    amount: num(pick(item, ['amount'], 0)),
    count: Number(pick(item, ['count'], 0)) || 0,
    ratio: num(pick(item, ['ratio'], 0))
  }))
  const customers = listOf({ items: payload.customers || [] }).map(item => ({
    customerId: text(pick(item, ['customerId'], '')),
    customerName: pick(item, ['customerName', 'name'], ''),
    outstanding: num(pick(item, ['outstanding'], 0)),
    overdueDays: Number(pick(item, ['overdueDays'], 0)) || 0,
    buckets: item.buckets || {}
  }))
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    total: num(pick(payload, ['total'], 0)),
    buckets,
    customers,
    invoices: listOf({ items: payload.invoices || [] }).map(toInvoice)
  }
}

export function toCollectionList(payload = {}) {
  const items = listOf(payload).map(item => ({
    id: text(pick(item, ['id'], '')),
    invoiceId: text(pick(item, ['invoiceId'], '')),
    invoiceNo: pick(item, ['invoiceNo'], ''),
    customerId: text(pick(item, ['customerId'], '')),
    customerName: pick(item, ['customerName'], ''),
    dueDate: pick(item, ['dueDate'], ''),
    overdueDays: Number(pick(item, ['overdueDays'], 0)) || 0,
    outstanding: num(pick(item, ['outstanding'], 0)),
    level: pick(item, ['level'], 'NORMAL'),
    status: pick(item, ['status'], 'OPEN'),
    lastContact: pick(item, ['lastContact'], ''),
    promiseDate: pick(item, ['promiseDate'], ''),
    owner: pick(item, ['owner'], ''),
    history: Array.isArray(item.history) ? item.history : []
  }))
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    items,
    summary: payload?.summary || {
      open: items.filter(item => item.status !== 'CLOSED').length,
      promised: items.filter(item => item.status === 'PROMISED').length,
      escalated: items.filter(item => item.status === 'ESCALATED').length,
      amount: round2(items.reduce((sum, item) => sum + item.outstanding, 0))
    }
  }
}

export function toDashboard(payload = {}) {
  const kpis = payload.kpis || {}
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    currency: pick(payload, ['currency'], 'CNY'),
    kpis: {
      totalOutstanding: num(pick(kpis, ['totalOutstanding'], 0)),
      overdue: num(pick(kpis, ['overdue'], 0)),
      dueIn30: num(pick(kpis, ['dueIn30'], 0)),
      collectedThisMonth: num(pick(kpis, ['collectedThisMonth'], 0)),
      invoiceCount: Number(pick(kpis, ['invoiceCount'], 0)) || 0,
      overdueCount: Number(pick(kpis, ['overdueCount'], 0)) || 0,
      creditAlerts: Number(pick(kpis, ['creditAlerts'], 0)) || 0,
      collectionOpen: Number(pick(kpis, ['collectionOpen'], 0)) || 0
    },
    aging: listOf({ items: payload.aging || [] }),
    topCustomers: listOf({ items: payload.topCustomers || [] }),
    creditAlerts: listOf({ items: payload.creditAlerts || [] }),
    collectionReminders: listOf({ items: payload.collectionReminders || [] }),
    trend: listOf({ items: payload.trend || [] })
  }
}

export function toCustomerRequest(body = {}) {
  return {
    name: (body.name || '').trim(),
    shortName: body.shortName || null,
    level: body.level || 'C',
    industry: body.industry || null,
    contact: body.contact || null,
    phone: body.phone || null,
    email: body.email || null,
    taxNo: body.taxNo || null,
    address: body.address || null,
    creditLimit: num(body.creditLimit),
    paymentTerms: Number(body.paymentTerms) || 30
  }
}

export function toInvoiceRequest(body = {}) {
  return {
    customerId: body.customerId,
    issueDate: body.issueDate,
    dueDate: body.dueDate,
    amount: num(body.amount),
    taxRate: Number(body.taxRate) || 13,
    memo: (body.memo || '').trim(),
    lines: (body.lines || []).map(line => ({
      name: line.name || '销售商品/服务',
      qty: Number(line.qty) || 1,
      unitPrice: num(line.unitPrice),
      taxRate: Number(line.taxRate) || 13,
      amount: num(line.amount)
    }))
  }
}

export function toReceiptRequest(body = {}) {
  return {
    customerId: body.customerId,
    date: body.date,
    amount: num(body.amount),
    method: body.method || 'BANK',
    bankAccount: body.bankAccount || null,
    memo: (body.memo || '').trim(),
    allocations: (body.allocations || []).map(item => ({
      invoiceId: item.invoiceId,
      amount: num(item.amount)
    }))
  }
}

export function toWriteOffRequest(body = {}) {
  return {
    allocations: (body.allocations || []).map(item => ({
      invoiceId: item.invoiceId,
      amount: num(item.amount)
    }))
  }
}
