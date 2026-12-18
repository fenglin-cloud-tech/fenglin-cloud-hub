// 集中适配层：真实模式 /api/scm/** 出入参与界面视图模型之间的唯一转换点
// 契约 ecosystem/contracts/openapi/scm.yaml 由后端维护；未就绪前按 REST 约定实现，
// 字段兼容 camelCase（主）与常见别名，契约发布后只需调整本文件。

function pick(source, ...keys) {
  for (const key of keys) {
    if (source && source[key] !== undefined && source[key] !== null && source[key] !== '') {
      return source[key]
    }
  }
  return undefined
}

function num(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function text(value, fallback = '') {
  return value === undefined || value === null ? fallback : String(value)
}

// 后端契约枚举 → 界面既有状态字典（界面只做展示与按钮控制，不改后端状态机）
const SUPPLIER_STATUS = {
  PENDING: 'PENDING_REVIEW',
  APPROVED: 'ACTIVE',
  BLACKLISTED: 'BLACKLIST'
}
const REQUISITION_STATUS = { PENDING: 'PENDING_APPROVAL' }
const ORDER_STATUS = {
  PENDING: 'PENDING_APPROVAL',
  PARTIALLY_RECEIVED: 'PARTIAL_RECEIVED',
  REJECTED: 'CANCELLED'
}
const RFQ_STATUS = {
  QUOTING: 'OPEN',
  EVALUATED: 'AWARDED'
}
const STOCKTAKE_STATUS = {
  COUNTING: 'COUNTING',
  COMPLETED: 'DIFFERENCE',
  ADJUSTED: 'CLOSED'
}

function mapped(value, table, fallback = '') {
  return table[value] || text(value, fallback)
}

export function toRealStatus(kind, value) {
  if (!value || value === 'ALL') {
    return undefined
  }
  if (kind === 'supplier') {
    return { PENDING_REVIEW: 'PENDING', ACTIVE: 'APPROVED', BLACKLIST: 'BLACKLISTED' }[value] || value
  }
  if (kind === 'requisition') {
    return value === 'PENDING_APPROVAL' ? 'PENDING' : value === 'CONVERTED' ? 'CLOSED' : value
  }
  if (kind === 'order') {
    return value === 'PENDING_APPROVAL' ? 'PENDING'
      : value === 'PARTIAL_RECEIVED' ? 'PARTIALLY_RECEIVED' : value
  }
  if (kind === 'rfq') {
    return value === 'OPEN' ? 'QUOTING' : value === 'COMPARING' ? 'QUOTING'
      : value === 'AWARDED' ? 'EVALUATED' : value
  }
  if (kind === 'stocktake') {
    return value === 'DIFFERENCE' ? 'COMPLETED' : value === 'CLOSED' ? 'ADJUSTED' : value
  }
  return value
}

function gradeOf(value) {
  return text(value)
}

function asArray(payload, keys = ['items', 'records', 'list', 'rows', 'content']) {
  if (Array.isArray(payload)) {
    return payload
  }
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) {
      return payload[key]
    }
  }
  return []
}

function pageOf(payload, mapper, fallbackSize = 10) {
  const items = asArray(payload).map(mapper)
  const total = num(pick(payload, 'total', 'totalElements', 'count'), items.length)
  return {
    items,
    total,
    page: num(pick(payload, 'page', 'pageNo', 'current'), 1),
    size: num(pick(payload, 'size', 'pageSize'), fallbackSize)
  }
}

function toLines(lines = []) {
  return asArray(lines).map((line, index) => ({
    id: text(pick(line, 'id', 'lineId'), `line_${index}`),
    materialId: text(pick(line, 'materialId', 'itemId')),
    materialCode: text(pick(line, 'materialCode', 'itemCode', 'skuCode')),
    materialName: text(pick(line, 'materialName', 'itemName', 'skuName')),
    spec: text(pick(line, 'spec', 'specification')),
    unit: text(pick(line, 'unit', 'uom')),
    quantity: num(pick(line, 'quantity', 'qty', 'plannedQty')),
    receivedQty: num(pick(line, 'receivedQty', 'receivedQuantity', 'inboundQty')),
    returnedQty: num(pick(line, 'returnedQty', 'returnedQuantity', 'returnQty')),
    unitPrice: num(pick(line, 'unitPrice', 'price'), 0),
    estimatedPrice: num(pick(line, 'estimatedPrice', 'estimatedUnitPrice', 'referencePrice', 'unitPrice'), 0),
    amount: num(pick(line, 'amount', 'lineAmount', 'totalAmount'), 0),
    priceSource: text(pick(line, 'priceSource', 'source')),
    taxRate: num(pick(line, 'taxRate'), 0)
  }))
}

export function toMeta(payload = {}) {
  return {
    departments: asArray(payload.departments, ['items']).map(item => (typeof item === 'string' ? item : text(pick(item, 'name', 'label')))),
    buyers: asArray(payload.buyers, ['items']).map(item => (typeof item === 'string' ? item : text(pick(item, 'name', 'displayName')))),
    taxRates: (payload.taxRates || payload.taxes || [0.13]).map(item => num(item, 0.13)),
    units: (payload.units || []).map(item => (typeof item === 'string' ? item : text(item))),
    sources: payload.sources || []
  }
}

export function toSupplierSummary(item = {}) {
  const contact = item.contact || {}
  const performance = item.performance || {}
  const metrics = item.metrics || {}
  const grade = gradeOf(pick(item, 'latestGrade', 'grade'))
  return {
    id: text(item.id),
    code: text(pick(item, 'code', 'supplierCode', 'no')),
    name: text(pick(item, 'name', 'supplierName')),
    shortName: text(pick(item, 'shortName', 'abbr')),
    category: text(pick(item, 'categoryName', 'category', 'categoryCode')),
    categoryId: text(item.categoryId),
    categoryCode: text(item.categoryCode),
    level: text(item.level),
    levelLabel: text(item.levelLabel),
    grade,
    status: mapped(item.status, SUPPLIER_STATUS, 'DRAFT'),
    buyer: text(pick(item, 'buyer', 'owner', 'buyerName', 'createdBy')),
    paymentTerm: text(pick(item, 'paymentTerm', 'paymentTerms'), 'NET_30'),
    contactName: text(pick(item, 'contactName', contact.name)),
    contactPhone: text(pick(item, 'contactPhone', contact.phone)),
    taxNo: text(pick(item, 'taxNo', 'taxNumber', 'creditCode')),
    performanceScore: num(pick(item, 'latestScore', 'performanceScore'), num(performance.score)),
    performanceLevel: gradeOf(pick(item, 'latestGrade', 'performanceLevel') || performance.level),
    performancePeriod: text(pick(item, 'performancePeriod', performance.period)),
    gradeLabel: text(pick(item, 'latestGradeLabel', 'gradeLabel')),
    onTimeRate: num(pick(item, 'onTimeRate', metrics.onTimeRate)),
    orderCount: num(pick(item, 'orderCount', metrics.orderCount)),
    amountYtd: num(pick(item, 'amountYtd', metrics.amountYtd)),
    pendingQualifications: num(pick(item, 'pendingQualifications', 'pendingQualificationCount')),
    updatedAt: text(pick(item, 'updatedAt', 'modifiedAt')),
    tags: item.tags || []
  }
}

export function toSupplierPage(payload) {
  const page = pageOf(payload, toSupplierSummary)
  const summary = payload?.summary || {}
  const counts = payload?.statusCounts || {}
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      active: num(pick(summary, 'active'), counts.APPROVED),
      pendingReview: num(pick(summary, 'pendingReview'), counts.PENDING),
      frozen: num(pick(summary, 'frozen'), counts.FROZEN),
      blacklist: num(pick(summary, 'blacklist'), counts.BLACKLISTED),
      amountYtd: num(summary.amountYtd)
    }
  }
}

export function toEvaluation(item = {}) {
  return {
    id: text(item.id),
    supplierId: text(pick(item, 'supplierId')),
    supplierName: text(pick(item, 'supplierName')),
    period: text(pick(item, 'period', 'periodNo', 'evaluationPeriod')),
    quality: num(pick(item, 'quality', 'qualityScore')),
    delivery: num(pick(item, 'delivery', 'deliveryScore')),
    price: num(pick(item, 'price', 'priceScore')),
    service: num(pick(item, 'service', 'serviceScore')),
    score: num(pick(item, 'score', 'totalScore')),
    level: gradeOf(pick(item, 'level', 'grade')),
    evaluator: text(pick(item, 'evaluator', 'operator')),
    evaluatedAt: text(pick(item, 'evaluatedAt', 'createdAt')),
    comment: text(pick(item, 'comment', 'remark'))
  }
}

export function toEvaluationPage(payload) {
  return pageOf(payload, toEvaluation)
}

export function toSupplier(payload = {}) {
  const item = payload.supplier || payload
  const contact = item.contact || {}
  const bank = item.bank || {}
  const admission = item.admission || {}
  const performance = item.performance || {}
  const metrics = item.metrics || {}
  const qualifications = payload.qualifications || item.qualifications || []
  const evaluations = payload.evaluations || item.evaluations || []
  return {
    ...toSupplierSummary(item),
    address: text(item.address),
    website: text(item.website),
    establishedAt: text(pick(item, 'establishedAt', 'foundedAt')),
    registeredCapital: num(item.registeredCapital),
    currency: text(item.currency, 'CNY'),
    contact: {
      name: text(pick(item, 'contactName', contact.name)),
      title: text(pick(item, 'contactTitle', contact.title)),
      phone: text(pick(item, 'contactPhone', contact.phone)),
      email: text(pick(item, 'contactEmail', contact.email))
    },
    bank: {
      accountName: text(pick(item, 'bankAccountName', bank.accountName, item.name)),
      bankName: text(pick(item, 'bankName', bank.bankName)),
      accountNo: text(pick(item, 'bankAccount', 'bankAccountNo', bank.accountNo))
    },
    qualifications: asArray(qualifications).map((qualification, index) => ({
      id: text(pick(qualification, 'id'), `q_${index}`),
      name: text(pick(qualification, 'name', 'fileName')),
      type: text(qualification.type, 'OTHER'),
      issuedAt: text(pick(qualification, 'issuedAt', 'issueDate')),
      expireAt: text(pick(qualification, 'expireAt', 'expiresAt', 'expiryDate')),
      fileRef: text(qualification.fileRef),
      fileName: text(pick(qualification, 'fileName', 'name')),
      fileSize: text(qualification.fileSize),
      fileType: text(qualification.fileType, 'pdf'),
      status: text(qualification.status, 'VALID'),
      uploadedAt: text(pick(qualification, 'uploadedAt', 'createdAt')),
      uploadedBy: text(pick(qualification, 'uploadedBy', 'operator'))
    })),
    admission: {
      submittedAt: text(pick(admission, 'submittedAt', item.submittedAt)),
      submittedBy: text(pick(admission, 'submittedBy', item.submittedBy)),
      reviewer: text(pick(admission, 'reviewer', item.approvedBy)),
      reviewedAt: text(pick(admission, 'reviewedAt', item.approvedAt)),
      comment: text(pick(admission, 'comment', item.rejectReason)),
      round: num(admission.round, 1)
    },
    performance: {
      period: text(pick(performance, 'period'), text(evaluations[0]?.periodNo, '—')),
      score: performance.score !== undefined && performance.score !== null
        ? num(performance.score)
        : num(item.latestScore),
      level: gradeOf(pick(performance, 'level') || item.latestGrade),
      dimensions: {
        quality: num(pick(performance.dimensions || {}, 'quality'), num(evaluations[0]?.qualityScore)),
        delivery: num(pick(performance.dimensions || {}, 'delivery'), num(evaluations[0]?.deliveryScore)),
        price: num(pick(performance.dimensions || {}, 'price'), num(evaluations[0]?.priceScore)),
        service: num(pick(performance.dimensions || {}, 'service'), num(evaluations[0]?.serviceScore))
      },
      evaluatedAt: text(pick(performance, 'evaluatedAt'), text(evaluations[0]?.evaluatedAt)),
      evaluator: text(pick(performance, 'evaluator'), text(evaluations[0]?.evaluator)),
      trend: text(performance.trend, 'FLAT')
    },
    metrics: {
      orderCount: num(metrics.orderCount),
      amountYtd: num(metrics.amountYtd),
      onTimeRate: num(metrics.onTimeRate),
      defectRate: num(metrics.defectRate),
      avgLeadTimeDays: num(metrics.avgLeadTimeDays),
      lastOrderAt: text(metrics.lastOrderAt)
    },
    evaluations: asArray(evaluations).map(toEvaluation),
    frozen: item.freezeReason ? { reason: text(item.freezeReason) } : (item.frozen || null),
    blacklist: item.blacklistReason ? { reason: text(item.blacklistReason) } : (item.blacklist || null),
    remark: text(item.remark),
    createdAt: text(item.createdAt),
    updatedAt: text(item.updatedAt),
    pendingQualificationCount: num(pick(item, 'pendingQualificationCount'))
  }
}

export function toSupplierRequest(body = {}) {
  return {
    code: body.code,
    name: body.name,
    categoryId: body.categoryId,
    level: body.level,
    taxNo: body.taxNo,
    contactName: body.contactName,
    contactPhone: body.contactPhone,
    contactEmail: body.contactEmail,
    address: body.address,
    bankName: body.bankName,
    bankAccount: body.bankAccount || body.bankAccountNo,
    paymentTerms: body.paymentTerm || body.paymentTerms,
    remark: body.remark
  }
}

export function toRequisition(item = {}) {
  const lines = toLines(item.lines)
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'requisitionNo', 'code')),
    title: text(item.title),
    department: text(pick(item, 'department', 'departmentName')),
    departmentId: text(item.departmentId),
    requester: text(pick(item, 'requester', 'applicant')),
    priority: text(item.priority, 'MEDIUM'),
    status: mapped(item.status, REQUISITION_STATUS, 'DRAFT'),
    needByDate: text(pick(item, 'needByDate', 'requiredDate')),
    createdAt: text(pick(item, 'createdAt', 'submittedAt')),
    submittedAt: text(item.submittedAt),
    purpose: text(pick(item, 'purpose', 'title')),
    budget: num(pick(item, 'budget', 'totalAmount', 'estimatedAmount'), lines.reduce((total, line) => total + line.amount, 0)),
    currency: text(item.currency, 'CNY'),
    approver: text(pick(item, 'approver', 'approvedBy')),
    approvedAt: text(item.approvedAt),
    comment: text(pick(item, 'comment', 'remark')),
    lines
  }
}

export function toRequisitionPage(payload) {
  const page = pageOf(payload, toRequisition)
  const summary = payload?.summary || {}
  const counts = payload?.statusCounts || {}
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      pending: num(pick(summary, 'pending'), counts.PENDING),
      approved: num(pick(summary, 'approved'), counts.APPROVED),
      draft: num(pick(summary, 'draft'), counts.DRAFT),
      amount: num(summary.amount, page.items.reduce((total, item) => total + num(item.budget), 0))
    }
  }
}

export function toRfq(payload = {}) {
  const item = payload.rfq || payload
  const quoteSource = payload.quotes || item.quotes || []
  const quotes = asArray(quoteSource).map((quote, index) => {
    const lines = toLines(quote.lines)
    const lineTotal = lines.reduce((total, line) => total + line.amount, 0)
    const totalPrice = num(pick(quote, 'totalPrice', 'totalAmount'), lineTotal)
    return {
      id: text(pick(quote, 'id'), `q_${index}`),
      supplierId: text(quote.supplierId),
      supplierName: text(quote.supplierName),
      unitPrice: num(pick(quote, 'unitPrice'), lines[0]?.unitPrice),
      totalPrice,
      leadTimeDays: num(pick(quote, 'leadTimeDays', 'leadDays')),
      paymentTerm: text(quote.paymentTerm),
      taxRate: num(quote.taxRate),
      validUntil: text(quote.validUntil),
      score: num(quote.score),
      remark: text(quote.remark),
      selected: Boolean(quote.selected),
      status: text(quote.status)
    }
  })
  const lowest = [...quotes].sort((a, b) => a.totalPrice - b.totalPrice)[0]
  quotes.forEach(quote => {
    if (!quote.score && lowest?.totalPrice > 0) {
      quote.score = Math.round((lowest.totalPrice / quote.totalPrice) * 10000) / 100
    }
  })
  const bestQuote = item.bestQuote
    ? quotes.find(quote => quote.id === item.bestQuote.id) || quotes[0]
    : [...quotes].sort((a, b) => b.score - a.score)[0] || null
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'rfqNo', 'code')),
    requisitionId: text(item.requisitionId),
    requisitionNo: text(item.requisitionNo),
    title: text(item.title),
    materialSummary: text(pick(item, 'materialSummary', 'summary'), item.title),
    buyer: text(item.buyer),
    status: mapped(item.status, RFQ_STATUS, 'DRAFT'),
    deadline: text(item.deadline),
    createdAt: text(item.createdAt),
    remark: text(item.remark),
    awardSupplierId: text(pick(item, 'awardSupplierId', 'awardedSupplierId')),
    awardSupplierName: text(pick(item, 'awardSupplierName', 'awardedSupplierName')),
    awardReason: text(pick(item, 'awardReason', 'remark')),
    quotes,
    quoteCount: num(pick(item, 'quoteCount'), quotes.length),
    bestQuote
  }
}

export function toRfqPage(payload) {
  return pageOf(payload, toRfq)
}

export function toPurchaseOrder(item = {}) {
  const lines = toLines(item.lines)
  const receipts = asArray(item.receipts).map((receipt, index) => ({
    id: text(pick(receipt, 'id'), `rc_${index}`),
    no: text(pick(receipt, 'no', 'receiptNo')),
    type: text(receipt.type, 'RECEIPT'),
    date: text(pick(receipt, 'date', 'receiptDate')),
    warehouseName: text(receipt.warehouseName),
    operator: text(receipt.operator),
    remark: text(receipt.remark),
    lines: toLines(receipt.lines).map(line => ({
      materialCode: line.materialCode,
      materialName: line.materialName,
      quantity: line.quantity,
      unit: line.unit
    }))
  }))
  const received = lines.reduce((total, line) => total + line.receivedQty, 0)
  const ordered = lines.reduce((total, line) => total + line.quantity, 0)
  const amountNet = num(pick(item, 'amountNet'), lines.reduce((total, line) => total + line.amount, 0))
  const taxAmount = num(item.taxAmount, amountNet * 0.13)
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'orderNo', 'poNo', 'code')),
    supplierId: text(item.supplierId),
    supplierName: text(pick(item, 'supplierName', 'supplier.name')),
    status: mapped(item.status, ORDER_STATUS, 'DRAFT'),
    orderDate: text(pick(item, 'orderDate', 'createdAt')),
    expectedDate: text(pick(item, 'expectedDate', 'deliveryDate')),
    buyer: text(pick(item, 'buyer', 'submittedBy')),
    department: text(item.department),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    currency: text(item.currency, 'CNY'),
    taxRate: num(item.taxRate, amountNet ? taxAmount / amountNet : 0.13),
    paymentTerm: text(pick(item, 'paymentTerm', 'paymentTerms')),
    sourceRequisitionNo: text(pick(item, 'sourceRequisitionNo', 'requisitionNo', 'requisitionId')),
    totalAmount: amountNet,
    taxAmount,
    amountWithTax: num(pick(item, 'amountWithTax', 'grandTotal'), amountNet + taxAmount),
    receivedQuantity: num(pick(item, 'receivedQuantity'), received),
    orderedQuantity: num(pick(item, 'orderedQuantity'), ordered),
    receivedRate: ordered ? num(pick(item, 'receivedQuantity'), received) / ordered : 0,
    lineCount: lines.length,
    receiptCount: receipts.length,
    remark: text(item.remark),
    createdAt: text(item.createdAt),
    lines,
    approvals: asArray(item.approvals).length
      ? asArray(item.approvals).map((approval, index) => ({
        node: text(pick(approval, 'node', 'name'), `审批节点 ${index + 1}`),
        approver: text(approval.approver),
        status: text(approval.status, 'WAITING'),
        at: text(approval.at),
        comment: text(approval.comment)
      }))
      : [
        { node: '提交', approver: text(item.submittedBy), status: item.submittedAt ? 'APPROVED' : 'WAITING', at: text(item.submittedAt), comment: '' },
        { node: '采购审批', approver: text(item.approvedBy), status: item.approvedAt ? 'APPROVED' : 'WAITING', at: text(item.approvedAt), comment: '' }
      ],
    receipts
  }
}

export function toPurchaseOrderPage(payload) {
  const page = pageOf(payload, toPurchaseOrder)
  const summary = payload?.summary || {}
  const counts = payload?.statusCounts || {}
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      pendingApproval: num(pick(summary, 'pendingApproval'), counts.PENDING),
      approved: num(pick(summary, 'approved'), counts.APPROVED),
      inReceipt: num(pick(summary, 'inReceipt'), num(counts.APPROVED) + num(counts.PARTIALLY_RECEIVED)),
      amount: num(summary.amount, page.items.reduce((total, item) => total + num(item.totalAmount), 0))
    }
  }
}

export function toReceiptPage(payload) {
  const page = pageOf(payload, (item, index) => ({
    id: text(pick(item, 'id'), `rc_${index}`),
    no: text(pick(item, 'no', 'receiptNo')),
    orderId: text(item.orderId),
    orderNo: text(pick(item, 'orderNo', 'poNo')),
    supplierName: text(item.supplierName),
    type: text(item.type, 'RECEIPT'),
    date: text(pick(item, 'date', 'receiptDate')),
    warehouseName: text(item.warehouseName),
    operator: text(item.operator),
    remark: text(item.remark),
    status: text(item.status, 'CONFIRMED'),
    totalAmount: num(item.totalAmount),
    lines: asArray(item.lines).map(line => ({
      materialCode: text(line.materialCode),
      materialName: text(line.materialName),
      quantity: num(line.quantity),
      unit: text(line.unit)
    }))
  }))
  const summary = payload?.summary || {}
  const items = page.items
  return {
    ...page,
    summary: {
      receiptCount: num(summary.receiptCount, items.filter(item => item.type === 'RECEIPT').length),
      returnCount: num(summary.returnCount, items.filter(item => item.type === 'RETURN').length),
      pendingOrders: num(summary.pendingOrders)
    }
  }
}

export function toPricePage(payload) {
  return pageOf(payload, item => ({
    id: text(item.id),
    materialId: text(item.materialId),
    materialCode: text(pick(item, 'materialCode', 'itemCode')),
    materialName: text(pick(item, 'materialName', 'itemName')),
    spec: text(item.spec),
    unit: text(item.unit),
    supplierId: text(item.supplierId),
    supplierName: text(item.supplierName),
    price: num(item.price),
    currency: text(item.currency, 'CNY'),
    taxRate: num(item.taxRate),
    source: text(item.source),
    effectiveFrom: text(pick(item, 'effectiveFrom', 'createdAt')),
    effectiveTo: text(item.effectiveTo),
    updatedAt: text(pick(item, 'updatedAt', 'createdAt'))
  }), 20)
}

export function toPriceHistory(payload, materialId = '') {
  return {
    materialId: text(payload?.materialId, materialId),
    items: asArray(payload).map(item => ({
      date: text(pick(item, 'date', 'createdAt')),
      price: num(item.price),
      supplierName: text(item.supplierName),
      source: text(item.source)
    }))
  }
}

export function toWarehouseList(payload) {
  return asArray(payload).map(item => ({
    id: text(item.id),
    code: text(item.code),
    name: text(item.name),
    type: text(item.type, 'RAW'),
    manager: text(item.manager),
    phone: text(item.phone),
    address: text(item.address),
    status: text(item.status, 'ACTIVE'),
    capacity: num(item.capacity),
    used: num(item.used),
    remark: text(item.remark),
    materialKinds: num(pick(item, 'materialKinds', 'locationCount')),
    stockQty: num(item.stockQty),
    stockValue: num(item.stockValue),
    usageRate: num(item.usageRate, item.capacity ? num(item.used) / num(item.capacity) : 0),
    locations: asArray(item.locations).map(location => ({
      id: text(location.id),
      code: text(location.code),
      name: text(location.name),
      zone: text(location.zone),
      type: text(location.type),
      capacity: num(location.capacity),
      used: num(location.used),
      status: text(location.status, 'ACTIVE')
    }))
  }))
}

export function toMaterial(item = {}) {
  const onHand = num(pick(item, 'onHand', 'quantity'))
  const cost = num(pick(item, 'movingAvgCost', 'avgCost', 'averageCost'))
  return {
    id: text(item.id),
    code: text(pick(item, 'code', 'sku', 'materialCode', 'itemCode')),
    name: text(pick(item, 'name', 'materialName', 'itemName')),
    spec: text(pick(item, 'spec', 'specification')),
    category: text(item.category, 'RAW'),
    unit: text(item.unit, '个'),
    abcClass: text(pick(item, 'abcClass', 'abc'), 'C'),
    batchManaged: Boolean(item.batchManaged),
    safetyStock: num(item.safetyStock),
    minOrderQty: num(item.minOrderQty),
    leadTimeDays: num(item.leadTimeDays),
    standardCost: num(pick(item, 'standardCost', 'avgCost')),
    movingAvgCost: cost,
    lastInCost: num(pick(item, 'lastInCost', 'avgCost')),
    status: text(item.status, 'ACTIVE'),
    defaultWarehouseId: text(item.defaultWarehouseId),
    warehouseName: text(item.warehouseName),
    supplierId: text(item.supplierId),
    supplierName: text(item.supplierName),
    barcode: text(item.barcode),
    onHand,
    reserved: num(pick(item, 'reserved', 'reservedQuantity')),
    available: num(pick(item, 'available', 'availableQuantity'), onHand),
    stockValue: num(item.stockValue, onHand * cost),
    belowSafety: Boolean(pick(item, 'belowSafety', 'lowStock'))
  }
}

export function toMaterialPage(payload) {
  return pageOf(payload, toMaterial, 20)
}

export function toStockPage(payload) {
  const page = pageOf(payload, item => {
    const onHand = num(pick(item, 'onHand', 'quantity'))
    const reserved = num(pick(item, 'reserved', 'reservedQuantity'))
    const available = num(pick(item, 'available', 'availableQuantity'), onHand - reserved)
    const safetyStock = num(item.safetyStock)
    const cost = num(pick(item, 'movingAvgCost', 'avgCost'))
    return {
      id: text(item.id),
      materialId: text(item.materialId),
      materialCode: text(item.materialCode),
      materialName: text(item.materialName),
      spec: text(item.spec),
      unit: text(item.unit),
      category: text(item.category),
      abcClass: text(item.abcClass),
      warehouseId: text(item.warehouseId),
      warehouseName: text(item.warehouseName),
      locationId: text(item.locationId),
      locationCode: text(pick(item, 'locationCode', 'locationName')),
      locationName: text(item.locationName),
      batchNo: text(item.batchNo),
      onHand,
      reserved,
      inTransit: num(item.inTransit),
      available,
      safetyStock,
      movingAvgCost: cost,
      lastInCost: num(pick(item, 'lastInCost', 'avgCost')),
      stockValue: num(item.stockValue, onHand * cost),
      stockStatus: text(item.stockStatus, available <= 0 ? 'OUT_OF_STOCK' : available < safetyStock ? 'BELOW_SAFETY' : 'NORMAL'),
      updatedAt: text(item.updatedAt)
    }
  }, 20)
  const summary = payload?.summary || {}
  const rows = page.items
  return {
    ...page,
    summary: {
      materialKinds: num(summary.materialKinds, new Set(rows.map(item => item.materialId)).size),
      onHand: num(summary.onHand, rows.reduce((total, item) => total + item.onHand, 0)),
      reserved: num(summary.reserved, rows.reduce((total, item) => total + item.reserved, 0)),
      stockValue: num(summary.stockValue, rows.reduce((total, item) => total + item.stockValue, 0)),
      belowSafety: num(summary.belowSafety, rows.filter(item => item.stockStatus !== 'NORMAL').length)
    }
  }
}

const MOVEMENT_TYPE = {
  RECEIPT: 'INBOUND',
  STOCKTAKE_GAIN: 'ADJUST',
  STOCKTAKE_LOSS: 'ADJUST',
  ISSUE: 'OUTBOUND',
  RETURN: 'OUTBOUND',
  TRANSFER_IN: 'TRANSFER',
  TRANSFER_OUT: 'TRANSFER'
}

export function toMovementPage(payload) {
  return pageOf(payload, item => ({
    id: text(item.id),
    no: text(pick(item, 'no', 'movementNo'), item.id),
    type: mapped(item.movementType, MOVEMENT_TYPE, 'INBOUND'),
    movementType: text(item.movementType),
    date: text(pick(item, 'date', 'occurredAt')),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    targetWarehouseId: text(item.targetWarehouseId),
    targetWarehouseName: text(item.targetWarehouseName),
    materialId: text(item.materialId),
    materialCode: text(item.materialCode),
    materialName: text(item.materialName),
    spec: text(item.spec),
    quantity: num(item.quantity),
    unit: text(item.unit),
    unitCost: num(item.unitCost),
    amount: num(item.amount),
    balanceAfter: num(item.balanceAfter),
    operator: text(item.operator),
    sourceNo: text(pick(item, 'sourceNo', 'sourceRef')),
    remark: text(item.remark),
    status: text(item.status, 'DONE')
  }), 20)
}

export function toStocktake(item = {}) {
  const lines = asArray(item.lines).map((line, index) => ({
    id: text(pick(line, 'id'), `stl_${index}`),
    materialId: text(line.materialId),
    materialCode: text(line.materialCode),
    materialName: text(line.materialName),
    unit: text(line.unit),
    locationId: text(line.locationId),
    locationName: text(line.locationName),
    batchNo: text(line.batchNo),
    bookQty: num(pick(line, 'bookQty', 'bookQuantity')),
    countedQty: num(pick(line, 'countedQty', 'countedQuantity')),
    diffQty: num(pick(line, 'diffQty', 'differenceQuantity'), num(pick(line, 'countedQty', 'countedQuantity')) - num(pick(line, 'bookQty', 'bookQuantity'))),
    cost: num(pick(line, 'cost', 'unitCost')),
    diffAmount: num(pick(line, 'diffAmount', 'differenceAmount'), (num(pick(line, 'countedQty', 'countedQuantity')) - num(pick(line, 'bookQty', 'bookQuantity'))) * num(pick(line, 'cost', 'unitCost'))),
    adjusted: Boolean(line.adjusted)
  }))
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'stocktakeNo')),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    name: text(item.name),
    status: mapped(item.status, STOCKTAKE_STATUS, 'DRAFT'),
    plannedAt: text(pick(item, 'plannedAt', 'plannedDate')),
    countedAt: text(pick(item, 'countedAt', 'completedAt')),
    adjustedAt: text(item.adjustedAt),
    owner: text(pick(item, 'owner', 'operator')),
    remark: text(item.remark),
    lines,
    lineCount: lines.length,
    diffCount: lines.filter(line => line.diffQty !== 0).length,
    diffAmount: num(item.diffAmount, lines.reduce((total, line) => total + line.diffAmount, 0)),
    countedLines: lines.filter(line => line.countedQty !== 0).length
  }
}

export function toStocktakePage(payload) {
  const page = pageOf(payload, toStocktake)
  const counts = payload?.statusCounts || {}
  return { ...page, statusCounts: counts }
}

export function toReservation(item = {}) {
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'reservationNo'), item.id),
    materialId: text(item.materialId),
    materialCode: text(item.materialCode),
    materialName: text(item.materialName),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    quantity: num(item.quantity),
    sourceType: text(item.sourceType),
    sourceNo: text(pick(item, 'sourceNo', 'sourceRef')),
    status: text(item.status, 'ACTIVE'),
    requester: text(pick(item, 'requester', 'operator')),
    createdAt: text(item.createdAt),
    requiredAt: text(pick(item, 'requiredAt', 'createdAt'))
  }
}

export function toReservationPage(payload) {
  return pageOf(payload, toReservation)
}

export function toAlerts(payload) {
  const items = asArray(payload).map(item => {
    const available = num(pick(item, 'available', 'quantity'))
    const safetyStock = num(item.safetyStock)
    const shortage = num(item.shortage, Math.max(0, safetyStock - available))
    const level = text(item.level, available <= 0 ? 'CRITICAL' : available < safetyStock * 0.5 ? 'HIGH' : 'MEDIUM')
    return {
      ...toStockPage({ items: [{ ...item, available, quantity: available }] }).items[0],
      available,
      safetyStock,
      shortage,
      level
    }
  })
  const summary = payload?.summary || {}
  return {
    items,
    summary: {
      total: num(summary.total, items.length),
      critical: num(summary.critical, items.filter(item => item.level === 'CRITICAL').length),
      high: num(summary.high, items.filter(item => item.level === 'HIGH').length),
      shortageValue: num(summary.shortageValue, items.reduce((total, item) => total + item.shortage * item.movingAvgCost, 0))
    }
  }
}

export function toValuation(payload) {
  const items = asArray(payload).map(item => ({
    materialId: text(item.materialId),
    materialCode: text(item.materialCode),
    materialName: text(item.materialName),
    spec: text(item.spec),
    unit: text(item.unit),
    quantity: num(pick(item, 'quantity', 'onHand')),
    stockValue: num(pick(item, 'stockValue'), num(pick(item, 'quantity', 'onHand')) * num(pick(item, 'movingAvgCost', 'avgCost'))),
    movingAvgCost: num(pick(item, 'movingAvgCost', 'avgCost')),
    lastInCost: num(pick(item, 'lastInCost', 'avgCost')),
    standardCost: num(pick(item, 'standardCost', 'avgCost')),
    varianceRate: num(item.varianceRate)
  }))
  const materials = new Map()
  items.forEach(item => {
    const current = materials.get(item.materialId) || { ...item, quantity: 0, stockValue: 0 }
    current.quantity += item.quantity
    current.stockValue += item.stockValue
    materials.set(item.materialId, current)
  })
  const rows = [...materials.values()].map(item => ({
    ...item,
    movingAvgCost: item.quantity ? Math.round((item.stockValue / item.quantity) * 10000) / 10000 : item.movingAvgCost
  }))
  const summary = payload?.summary || {}
  return {
    items: rows,
    summary: {
      totalValue: num(summary.totalValue, rows.reduce((total, row) => total + row.stockValue, 0)),
      materialCount: num(summary.materialCount, rows.length),
      aboveStandard: num(summary.aboveStandard)
    }
  }
}

export function toRequisitionRequest(body = {}) {
  return {
    title: body.purpose || body.title || '采购请购',
    departmentId: body.departmentId,
    departmentName: body.department || body.departmentName,
    applicant: body.requester || body.applicant,
    requiredDate: body.needByDate || body.requiredDate,
    currency: body.currency || 'CNY',
    remark: body.comment || body.remark,
    lines: (body.lines || []).map(line => ({
      materialId: line.materialId,
      materialCode: line.materialCode,
      materialName: line.materialName,
      spec: line.spec,
      unit: line.unit,
      quantity: line.quantity,
      estimatedUnitPrice: line.estimatedPrice ?? line.estimatedUnitPrice
    }))
  }
}

export function toPurchaseOrderRequest(body = {}) {
  return {
    supplierId: body.supplierId,
    contractId: body.contractId,
    orderDate: body.orderDate,
    expectedDate: body.expectedDate,
    currency: body.currency || 'CNY',
    paymentTerms: body.paymentTerm || body.paymentTerms,
    remark: body.remark,
    lines: (body.lines || []).map(line => ({
      materialId: line.materialId,
      materialCode: line.materialCode,
      materialName: line.materialName,
      spec: line.spec,
      unit: line.unit,
      quantity: line.quantity,
      unitPrice: line.unitPrice
    }))
  }
}

export function toReceiptRequest(body = {}) {
  return {
    type: body.type || 'RECEIPT',
    warehouseId: body.warehouseId,
    receiptDate: body.date || body.receiptDate,
    remark: body.remark,
    lines: (body.lines || []).map(line => ({
      orderLineId: line.lineId || line.orderLineId,
      quantity: line.quantity,
      batchNo: line.batchNo,
      locationId: line.locationId,
      remark: line.remark
    }))
  }
}

export function toMovementRequest(body = {}) {
  return {
    type: body.type,
    date: body.date,
    warehouseId: body.warehouseId,
    targetWarehouseId: body.targetWarehouseId,
    locationId: body.locationId,
    materialId: body.materialId,
    quantity: body.quantity,
    unitCost: body.unitCost,
    sourceNo: body.sourceNo,
    remark: body.remark
  }
}

export function toReservationRequest(body = {}) {
  return {
    materialId: body.materialId,
    warehouseId: body.warehouseId,
    quantity: body.quantity,
    sourceType: body.sourceType,
    sourceRef: body.sourceNo || body.sourceRef,
    remark: body.remark
  }
}

export function toReviewRequest(body = {}) {
  return {
    decision: body.decision,
    comment: body.comment,
    reason: body.comment,
    grade: body.grade,
    category: body.category
  }
}

export function toEvaluationRequest(body = {}) {
  return {
    periodNo: body.period || body.periodNo,
    qualityScore: body.quality ?? body.qualityScore,
    deliveryScore: body.delivery ?? body.deliveryScore,
    priceScore: body.price ?? body.priceScore,
    serviceScore: body.service ?? body.serviceScore,
    remark: body.comment || body.remark
  }
}
