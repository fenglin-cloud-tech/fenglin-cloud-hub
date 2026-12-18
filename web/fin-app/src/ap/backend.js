// 应付真实接口适配层：把 /api/fin/ap/** 出参转换为组件视图模型，并把表单翻译为契约入参。
// 契约文件 fin.yaml 当前仅覆盖总账；应付接口路径与字段按 REST 约定实现，字段命名做容错映射。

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

export function toSupplier(supplier = {}) {
  return {
    id: text(pick(supplier, ['id', 'supplierId'], '')),
    code: text(pick(supplier, ['code', 'supplierCode', 'no'], '')),
    name: pick(supplier, ['name', 'supplierName'], ''),
    shortName: pick(supplier, ['shortName', 'abbr'], ''),
    category: pick(supplier, ['category', 'supplierCategory'], 'MATERIAL'),
    contact: pick(supplier, ['contact', 'contactName'], ''),
    phone: pick(supplier, ['phone', 'mobile', 'telephone'], ''),
    email: pick(supplier, ['email'], ''),
    taxNo: pick(supplier, ['taxNo', 'taxNumber'], ''),
    bankAccount: pick(supplier, ['bankAccount'], ''),
    paymentTerms: Number(pick(supplier, ['paymentTerms'], 30)) || 30,
    status: pick(supplier, ['status'], 'ACTIVE'),
    owner: pick(supplier, ['owner', 'ownerName'], ''),
    payableBalance: num(pick(supplier, ['payableBalance', 'outstanding'], 0)),
    overdueAmount: num(pick(supplier, ['overdueAmount'], 0)),
    prepaidBalance: num(pick(supplier, ['prepaidBalance'], 0)),
    invoiceCount: Number(pick(supplier, ['invoiceCount'], 0)) || 0,
    createdAt: pick(supplier, ['createdAt', 'createTime'], '')
  }
}

export function toSupplierPage(payload = {}) {
  const items = listOf(payload).map(toSupplier)
  return {
    items,
    total: Number(payload?.total) || items.length,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 50,
    summary: payload?.summary || {
      total: items.length,
      frozen: items.filter(item => item.status === 'FROZEN').length,
      payable: round2(items.reduce((sum, item) => sum + item.payableBalance, 0)),
      prepaid: round2(items.reduce((sum, item) => sum + item.prepaidBalance, 0))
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
  const paidAmount = num(pick(invoice, ['paidAmount', 'paymentAmount', 'settledAmount'], 0))
  const outstanding = num(pick(invoice, ['outstanding', 'outstandingAmount', 'unpaidAmount'], amount - paidAmount))
  return {
    id: text(pick(invoice, ['id', 'invoiceId'], '')),
    no: pick(invoice, ['no', 'invoiceNo', 'number'], ''),
    invoiceNo: pick(invoice, ['supplierInvoiceNo', 'taxInvoiceNo'], ''),
    supplierId: text(pick(invoice, ['supplierId'], '')),
    supplierName: pick(invoice, ['supplierName'], ''),
    supplierCode: pick(invoice, ['supplierCode'], ''),
    supplierStatus: pick(invoice, ['supplierStatus'], 'ACTIVE'),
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

export function toPayment(payment = {}) {
  const allocations = listOf({ items: payment.allocations || payment.writeOffs || [] }).map(item => ({
    invoiceId: text(pick(item, ['invoiceId'], '')),
    invoiceNo: pick(item, ['invoiceNo'], ''),
    amount: num(pick(item, ['amount', 'writeOffAmount'], 0))
  }))
  const amount = num(pick(payment, ['amount', 'paymentAmount'], 0))
  const allocatedAmount = num(pick(payment, ['allocatedAmount'], allocations.reduce((sum, item) => sum + item.amount, 0)))
  return {
    id: text(pick(payment, ['id', 'paymentId'], '')),
    no: pick(payment, ['no', 'paymentNo', 'number'], ''),
    supplierId: text(pick(payment, ['supplierId'], '')),
    supplierName: pick(payment, ['supplierName'], ''),
    supplierCode: pick(payment, ['supplierCode'], ''),
    date: pick(payment, ['date', 'paymentDate'], ''),
    amount,
    method: pick(payment, ['method', 'paymentMethod'], 'BANK'),
    bankAccount: pick(payment, ['bankAccount'], ''),
    memo: pick(payment, ['memo', 'remark'], ''),
    owner: pick(payment, ['owner', 'ownerName', 'createdBy'], ''),
    allocatedAmount,
    remaining: num(pick(payment, ['remaining'], amount - allocatedAmount)),
    status: pick(payment, ['status'], 'DRAFT'),
    allocations
  }
}

export function toPaymentPage(payload = {}) {
  const items = listOf(payload).map(toPayment)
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

export function toPrepayment(prepayment = {}) {
  const amount = num(pick(prepayment, ['amount', 'prepaymentAmount'], 0))
  const appliedAmount = num(pick(prepayment, ['appliedAmount', 'writtenOffAmount'], 0))
  return {
    id: text(pick(prepayment, ['id', 'prepaymentId'], '')),
    no: pick(prepayment, ['no', 'prepaymentNo', 'number'], ''),
    supplierId: text(pick(prepayment, ['supplierId'], '')),
    supplierName: pick(prepayment, ['supplierName'], ''),
    supplierCode: pick(prepayment, ['supplierCode'], ''),
    date: pick(prepayment, ['date', 'prepaymentDate'], ''),
    amount,
    appliedAmount,
    remaining: num(pick(prepayment, ['remaining'], amount - appliedAmount)),
    method: pick(prepayment, ['method', 'paymentMethod'], 'BANK'),
    memo: pick(prepayment, ['memo', 'remark'], ''),
    purpose: pick(prepayment, ['purpose'], ''),
    owner: pick(prepayment, ['owner', 'ownerName', 'createdBy'], ''),
    status: pick(prepayment, ['status'], 'OPEN'),
    allocations: listOf({ items: prepayment.allocations || [] }).map(item => ({
      invoiceId: text(pick(item, ['invoiceId'], '')),
      invoiceNo: pick(item, ['invoiceNo'], ''),
      amount: num(pick(item, ['amount'], 0))
    }))
  }
}

export function toPrepaymentPage(payload = {}) {
  const items = listOf(payload).map(toPrepayment)
  return {
    items,
    total: Number(payload?.total) || items.length,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 10,
    summary: payload?.summary || {
      count: items.length,
      amount: round2(items.reduce((sum, item) => sum + item.amount, 0)),
      remaining: round2(items.reduce((sum, item) => sum + item.remaining, 0))
    }
  }
}

export function toInvoiceDetail(payload = {}) {
  const invoice = toInvoice(payload.invoice || payload)
  const supplier = toSupplier(payload.supplier || {})
  return {
    invoice,
    supplier,
    payments: listOf({ items: payload.payments || [] }).map(toPayment),
    prepayments: listOf({ items: payload.prepayments || [] }).map(toPrepayment),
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
  const suppliers = listOf({ items: payload.suppliers || [] }).map(item => ({
    supplierId: text(pick(item, ['supplierId'], '')),
    supplierName: pick(item, ['supplierName', 'name'], ''),
    outstanding: num(pick(item, ['outstanding'], 0)),
    overdueDays: Number(pick(item, ['overdueDays'], 0)) || 0,
    buckets: item.buckets || {}
  }))
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    total: num(pick(payload, ['total'], 0)),
    buckets,
    suppliers,
    invoices: listOf({ items: payload.invoices || [] }).map(toInvoice)
  }
}

export function toDashboard(payload = {}) {
  const kpis = payload.kpis || {}
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    currency: pick(payload, ['currency'], 'CNY'),
    kpis: {
      totalPayable: num(pick(kpis, ['totalPayable'], 0)),
      overdue: num(pick(kpis, ['overdue'], 0)),
      dueIn30: num(pick(kpis, ['dueIn30'], 0)),
      paidThisMonth: num(pick(kpis, ['paidThisMonth'], 0)),
      invoiceCount: Number(pick(kpis, ['invoiceCount'], 0)) || 0,
      overdueCount: Number(pick(kpis, ['overdueCount'], 0)) || 0,
      prepaymentBalance: num(pick(kpis, ['prepaymentBalance'], 0)),
      pendingPayments: Number(pick(kpis, ['pendingPayments'], 0)) || 0
    },
    aging: listOf({ items: payload.aging || [] }),
    topSuppliers: listOf({ items: payload.topSuppliers || [] }),
    upcomingPayments: listOf({ items: payload.upcomingPayments || [] }),
    prepayments: listOf({ items: payload.prepayments || [] }),
    trend: listOf({ items: payload.trend || [] })
  }
}

export function toSupplierRequest(body = {}) {
  return {
    name: (body.name || '').trim(),
    shortName: body.shortName || null,
    category: body.category || 'MATERIAL',
    contact: body.contact || null,
    phone: body.phone || null,
    email: body.email || null,
    taxNo: body.taxNo || null,
    bankAccount: body.bankAccount || null,
    paymentTerms: Number(body.paymentTerms) || 30
  }
}

export function toInvoiceRequest(body = {}) {
  return {
    supplierId: body.supplierId,
    supplierInvoiceNo: (body.invoiceNo || '').trim(),
    issueDate: body.issueDate,
    dueDate: body.dueDate,
    amount: num(body.amount),
    taxRate: Number(body.taxRate) || 13,
    memo: (body.memo || '').trim(),
    lines: (body.lines || []).map(line => ({
      name: line.name || '采购商品/服务',
      qty: Number(line.qty) || 1,
      unitPrice: num(line.unitPrice),
      taxRate: Number(line.taxRate) || 13,
      amount: num(line.amount)
    }))
  }
}

export function toPaymentRequest(body = {}) {
  return {
    supplierId: body.supplierId,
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

export function toPrepaymentRequest(body = {}) {
  return {
    supplierId: body.supplierId,
    date: body.date,
    amount: num(body.amount),
    method: body.method || 'BANK',
    memo: (body.memo || '').trim(),
    purpose: (body.purpose || '').trim()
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
