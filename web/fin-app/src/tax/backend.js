// 税务与发票真实接口适配层：把 /api/fin/tax/** 出参转换为组件视图模型
// 税务端点尚未收录进 ecosystem/contracts/openapi/fin.yaml（后端维护），
// 这里按 /api/fin/** 的资源风格做容错映射，契约补齐后仅需微调字段别名。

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
  return round2(Number(value) || 0)
}

function rateOf(value) {
  const rate = Number(value)
  if (!Number.isFinite(rate)) {
    return 0
  }
  return rate > 1 ? rate / 100 : rate
}

function normalizeRate(value, fallback = 'ACTIVE') {
  return String(value || fallback).toUpperCase()
}

export function toTaxRate(item = {}) {
  return {
    id: String(pick(item, ['id', 'rateId', 'taxRateId'], '')),
    code: pick(item, ['code', 'taxCode', 'rateCode'], ''),
    name: pick(item, ['name', 'taxName', 'label'], ''),
    category: normalizeRate(pick(item, ['category', 'taxCategory', 'type'], 'VAT')),
    kind: normalizeRate(pick(item, ['kind', 'taxKind', 'calcType'], 'STANDARD')),
    rate: rateOf(pick(item, ['rate', 'taxRate'], 0)),
    effectiveFrom: pick(item, ['effectiveFrom', 'startDate'], ''),
    status: normalizeRate(pick(item, ['status'], 'ACTIVE')),
    system: pick(item, ['system', 'preset', 'builtIn'], false) === true,
    remark: pick(item, ['remark', 'description', 'memo'], '')
  }
}

export function toTaxRates(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTaxRate),
    total: Number(payload?.total) || rows.length,
    summary: { active: Number(pick(payload?.summary, ['active'], 0)) || rows.filter(item => normalizeRate(item.status) === 'ACTIVE').length }
  }
}

export function toTaxRateRequest(body = {}) {
  return {
    code: String(body.code || '').trim().toUpperCase(),
    name: String(body.name || '').trim(),
    category: body.category || 'VAT',
    kind: body.kind || 'STANDARD',
    rate: rateOf(body.rate),
    effectiveFrom: body.effectiveFrom || null,
    remark: body.remark || null
  }
}

export function toTaxRateUpdate(body = {}) {
  const payload = {
    name: body.name,
    category: body.category,
    kind: body.kind,
    status: body.status,
    effectiveFrom: body.effectiveFrom,
    remark: body.remark
  }
  if (body.rate !== undefined) {
    payload.rate = rateOf(body.rate)
  }
  return payload
}

export function toTaxInvoice(item = {}) {
  const net = num(pick(item, ['amount', 'netAmount', 'amountWithoutTax'], 0))
  const taxAmount = num(pick(item, ['taxAmount', 'tax'], 0))
  return {
    id: String(pick(item, ['id', 'invoiceId'], '')),
    direction: normalizeRate(pick(item, ['direction', 'invoiceDirection'], 'OUTPUT')),
    type: normalizeRate(pick(item, ['type', 'invoiceType'], 'VAT_SPECIAL')),
    code: pick(item, ['code', 'invoiceCode'], ''),
    no: pick(item, ['no', 'invoiceNo', 'number'], ''),
    invoiceDate: pick(item, ['invoiceDate', 'date', 'bizDate'], ''),
    period: pick(item, ['period', 'periodNo'], ''),
    counterparty: pick(item, ['counterparty', 'partnerName', 'counterpartyName'], ''),
    taxNo: pick(item, ['taxNo', 'taxpayerId', 'counterpartyTaxNo'], ''),
    amount: net,
    taxRate: rateOf(pick(item, ['taxRate', 'rate'], 0)),
    taxAmount,
    total: num(pick(item, ['total', 'totalAmount', 'amountWithTax'], net + taxAmount)),
    status: normalizeRate(pick(item, ['status'], 'PENDING')),
    verifiedAt: pick(item, ['verifiedAt', 'verifyTime'], ''),
    registeredAt: pick(item, ['registeredAt', 'registerTime'], ''),
    voucherNo: pick(item, ['voucherNo', 'voucherNumber'], ''),
    abnormalReason: pick(item, ['abnormalReason', 'remark'], ''),
    memo: pick(item, ['memo', 'description'], ''),
    source: normalizeRate(pick(item, ['source'], 'POOL'))
  }
}

export function toTaxInvoices(payload) {
  const rows = listOf(payload)
  const items = rows.map(toTaxInvoice)
  return {
    items,
    total: Number(payload?.total) || items.length,
    summary: {
      count: Number(pick(payload?.summary, ['count'], 0)) || items.length,
      amount: num(pick(payload?.summary, ['amount'], items.reduce((sum, item) => sum + item.total, 0))),
      taxAmount: num(pick(payload?.summary, ['taxAmount'], items.reduce((sum, item) => sum + item.taxAmount, 0))),
      pending: Number(pick(payload?.summary, ['pending'], 0)) || items.filter(item => item.status === 'PENDING').length,
      abnormal: Number(pick(payload?.summary, ['abnormal'], 0)) || items.filter(item => item.status === 'ABNORMAL').length
    }
  }
}

export function toTaxInvoiceRequest(body = {}) {
  return {
    direction: body.direction,
    type: body.type,
    code: String(body.code || '').trim(),
    no: String(body.no || '').trim(),
    invoiceDate: body.invoiceDate,
    counterparty: String(body.counterparty || '').trim(),
    taxNo: body.taxNo || null,
    amount: round2(body.amount),
    taxRate: rateOf(body.taxRate),
    memo: body.memo || null
  }
}

export function toTaxVatSummary(payload = {}) {
  return {
    period: pick(payload, ['period', 'periodNo'], ''),
    outputNet: num(pick(payload, ['outputNet', 'outputAmount'], 0)),
    outputTax: num(pick(payload, ['outputTax', 'outputTaxAmount'], 0)),
    inputNet: num(pick(payload, ['inputNet', 'inputAmount'], 0)),
    inputTax: num(pick(payload, ['inputTax', 'inputTaxAmount'], 0)),
    inputTransferOut: num(pick(payload, ['inputTransferOut', 'transferOut'], 0)),
    previousCredit: num(pick(payload, ['previousCredit', 'creditCarryForward'], 0)),
    payable: num(pick(payload, ['payable', 'vatPayable'], 0)),
    outputCount: Number(pick(payload, ['outputCount'], 0)) || 0,
    inputCount: Number(pick(payload, ['inputCount'], 0)) || 0,
    pendingCount: Number(pick(payload, ['pendingCount'], 0)) || 0,
    abnormalCount: Number(pick(payload, ['abnormalCount'], 0)) || 0,
    byRate: listOf(payload.byRate).map(item => ({
      rate: rateOf(pick(item, ['rate', 'taxRate'], 0)),
      outputNet: num(pick(item, ['outputNet'], 0)),
      outputTax: num(pick(item, ['outputTax'], 0)),
      inputNet: num(pick(item, ['inputNet'], 0)),
      inputTax: num(pick(item, ['inputTax'], 0)),
      netTax: num(pick(item, ['netTax'], 0))
    }))
  }
}

export function toTaxSurtax(payload = {}) {
  const items = listOf(payload.items).map(item => ({
    key: pick(item, ['key', 'code'], ''),
    name: pick(item, ['name', 'label'], ''),
    rate: rateOf(pick(item, ['rate', 'taxRate'], 0)),
    base: num(pick(item, ['base', 'taxBase'], 0)),
    amount: num(pick(item, ['amount', 'taxAmount'], 0))
  }))
  return {
    period: pick(payload, ['period'], ''),
    vatPayable: num(pick(payload, ['vatPayable', 'base'], 0)),
    items,
    total: num(pick(payload, ['total'], items.reduce((sum, item) => sum + item.amount, 0))),
    note: pick(payload, ['note', 'description'], '')
  }
}

export function toTaxCit(payload = {}) {
  const history = listOf(payload.history).map(item => ({
    quarter: pick(item, ['quarter', 'period'], ''),
    revenue: num(pick(item, ['revenue'], 0)),
    cost: num(pick(item, ['cost'], 0)),
    profit: num(pick(item, ['profit'], 0)),
    taxRate: rateOf(pick(item, ['taxRate', 'rate'], 0)),
    taxPayable: num(pick(item, ['taxPayable', 'payable'], 0)),
    prepaid: num(pick(item, ['prepaid', 'prepaidAmount'], 0)),
    due: num(pick(item, ['due', 'dueAmount'], 0)),
    paidAt: pick(item, ['paidAt'], ''),
    status: normalizeRate(pick(item, ['status'], 'PENDING')),
    voucherNo: pick(item, ['voucherNo'], '')
  }))
  return {
    period: pick(payload, ['period'], ''),
    quarter: pick(payload, ['quarter'], ''),
    revenue: num(pick(payload, ['revenue'], 0)),
    cost: num(pick(payload, ['cost'], 0)),
    profit: num(pick(payload, ['profit'], 0)),
    taxRate: rateOf(pick(payload, ['taxRate', 'rate'], 0)),
    taxPayable: num(pick(payload, ['taxPayable', 'payable'], 0)),
    prepaid: num(pick(payload, ['prepaid', 'prepaidAmount'], 0)),
    due: num(pick(payload, ['due', 'dueAmount'], 0)),
    status: normalizeRate(pick(payload, ['status'], 'PENDING')),
    history
  }
}

export function toTaxPayments(payload) {
  const rows = listOf(payload)
  const items = rows.map(item => ({
    id: String(pick(item, ['id', 'paymentId'], '')),
    no: pick(item, ['no', 'paymentNo'], ''),
    taxType: normalizeRate(pick(item, ['taxType', 'type'], 'VAT')),
    period: pick(item, ['period'], ''),
    dueDate: pick(item, ['dueDate'], ''),
    amount: num(pick(item, ['amount', 'taxAmount'], 0)),
    status: normalizeRate(pick(item, ['status'], 'PENDING')),
    paidAt: pick(item, ['paidAt', 'paymentDate'], ''),
    method: pick(item, ['method', 'paymentMethod'], ''),
    voucherNo: pick(item, ['voucherNo'], ''),
    memo: pick(item, ['memo', 'description'], '')
  }))
  return {
    items,
    total: Number(payload?.total) || items.length,
    summary: {
      pending: Number(pick(payload?.summary, ['pending'], 0)) || items.filter(item => item.status !== 'PAID').length,
      paid: Number(pick(payload?.summary, ['paid'], 0)) || items.filter(item => item.status === 'PAID').length,
      overdue: Number(pick(payload?.summary, ['overdue'], 0)) || items.filter(item => item.status === 'OVERDUE').length,
      pendingAmount: num(pick(payload?.summary, ['pendingAmount'], items.filter(item => item.status !== 'PAID').reduce((sum, item) => sum + item.amount, 0))),
      paidAmount: num(pick(payload?.summary, ['paidAmount'], items.filter(item => item.status === 'PAID').reduce((sum, item) => sum + item.amount, 0)))
    }
  }
}

export function toTaxPaymentRequest(body = {}) {
  return {
    method: body.method || 'TIPS',
    paidAt: body.paidAt || null,
    remark: body.remark || null
  }
}

export function toTaxLedger(payload) {
  const rows = listOf(payload)
  const items = rows.map(item => ({
    id: String(pick(item, ['id', 'entryId'], '')),
    date: pick(item, ['date', 'bizDate'], ''),
    period: pick(item, ['period'], ''),
    taxType: normalizeRate(pick(item, ['taxType', 'type'], 'VAT')),
    summary: pick(item, ['summary', 'memo', 'description'], ''),
    debit: num(pick(item, ['debit', 'debitAmount'], 0)),
    credit: num(pick(item, ['credit', 'creditAmount'], 0)),
    balance: num(pick(item, ['balance'], 0)),
    voucherNo: pick(item, ['voucherNo'], ''),
    voucherId: pick(item, ['voucherId'], '')
  }))
  return {
    items,
    total: Number(payload?.total) || items.length,
    summary: {
      debit: num(pick(payload?.summary, ['debit'], items.reduce((sum, item) => sum + item.debit, 0))),
      credit: num(pick(payload?.summary, ['credit'], items.reduce((sum, item) => sum + item.credit, 0))),
      balance: num(pick(payload?.summary, ['balance'], items[0]?.balance || 0))
    }
  }
}

export function toTaxDashboard(payload = {}) {
  const kpisSource = payload.kpis || payload.summary || {}
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    period: pick(payload, ['period'], ''),
    currency: pick(payload, ['currency'], 'CNY'),
    kpis: {
      outputTax: num(pick(kpisSource, ['outputTax'], 0)),
      inputTax: num(pick(kpisSource, ['inputTax'], 0)),
      vatPayable: num(pick(kpisSource, ['vatPayable'], 0)),
      surtaxTotal: num(pick(kpisSource, ['surtaxTotal'], 0)),
      citPrepaid: num(pick(kpisSource, ['citPrepaid'], 0)),
      citDue: num(pick(kpisSource, ['citDue'], 0)),
      pendingPaymentCount: Number(pick(kpisSource, ['pendingPaymentCount'], 0)) || 0,
      pendingPaymentAmount: num(pick(kpisSource, ['pendingPaymentAmount'], 0)),
      invoiceCount: Number(pick(kpisSource, ['invoiceCount'], 0)) || 0,
      pendingInvoice: Number(pick(kpisSource, ['pendingInvoice'], 0)) || 0,
      abnormalInvoice: Number(pick(kpisSource, ['abnormalInvoice'], 0)) || 0,
      taxBurdenRate: Number(pick(kpisSource, ['taxBurdenRate'], 0)) || 0
    },
    invoiceStats: {
      total: Number(pick(payload.invoiceStats, ['total'], 0)) || 0,
      outputCount: Number(pick(payload.invoiceStats, ['outputCount'], 0)) || 0,
      inputCount: Number(pick(payload.invoiceStats, ['inputCount'], 0)) || 0,
      pending: Number(pick(payload.invoiceStats, ['pending'], 0)) || 0,
      abnormal: Number(pick(payload.invoiceStats, ['abnormal'], 0)) || 0,
      verified: Number(pick(payload.invoiceStats, ['verified'], 0)) || 0,
      registered: Number(pick(payload.invoiceStats, ['registered'], 0)) || 0,
      outputAmount: num(pick(payload.invoiceStats, ['outputAmount'], 0)),
      inputAmount: num(pick(payload.invoiceStats, ['inputAmount'], 0))
    },
    vat: toTaxVatSummary(payload.vat || {}),
    surtax: toTaxSurtax(payload.surtax || {}),
    cit: toTaxCit(payload.cit || {}),
    alerts: listOf(payload.alerts).map(item => ({
      id: pick(item, ['id'], ''),
      tone: pick(item, ['tone', 'level'], 'warn'),
      title: pick(item, ['title', 'name'], ''),
      detail: pick(item, ['detail', 'message'], ''),
      action: pick(item, ['action', 'target'], '')
    })),
    filingCalendar: listOf(payload.filingCalendar).map(item => ({
      key: pick(item, ['key'], ''),
      title: pick(item, ['title', 'name'], ''),
      period: pick(item, ['period'], ''),
      dueDate: pick(item, ['dueDate'], ''),
      status: pick(item, ['status'], '')
    })),
    recentLedger: toTaxLedger({ items: payload.recentLedger }).items
  }
}
