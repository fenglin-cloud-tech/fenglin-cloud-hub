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
    estimatedPrice: num(pick(line, 'estimatedPrice', 'referencePrice', 'unitPrice'), 0),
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
  return {
    id: text(item.id),
    code: text(pick(item, 'code', 'supplierCode', 'no')),
    name: text(pick(item, 'name', 'supplierName')),
    shortName: text(pick(item, 'shortName', 'abbr')),
    category: text(pick(item, 'category', 'categoryCode'), 'RAW'),
    grade: text(pick(item, 'grade', 'level'), 'C'),
    status: text(item.status, 'DRAFT'),
    buyer: text(pick(item, 'buyer', 'owner', 'buyerName')),
    paymentTerm: text(pick(item, 'paymentTerm', 'paymentTerms'), 'NET_30'),
    contactName: text(pick(item, 'contactName', contact.name)),
    contactPhone: text(pick(item, 'contactPhone', contact.phone)),
    taxNo: text(pick(item, 'taxNo', 'taxNumber', 'creditCode')),
    performanceScore: num(pick(item, 'performanceScore', performance.score)),
    performanceLevel: text(pick(item, 'performanceLevel', performance.level)),
    performancePeriod: text(pick(item, 'performancePeriod', performance.period)),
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
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      active: num(summary.active),
      pendingReview: num(summary.pendingReview),
      frozen: num(summary.frozen),
      blacklist: num(summary.blacklist),
      amountYtd: num(summary.amountYtd)
    }
  }
}

export function toEvaluation(item = {}) {
  return {
    id: text(item.id),
    supplierId: text(pick(item, 'supplierId')),
    supplierName: text(pick(item, 'supplierName')),
    period: text(pick(item, 'period', 'evaluationPeriod')),
    quality: num(item.quality),
    delivery: num(item.delivery),
    price: num(item.price),
    service: num(item.service),
    score: num(pick(item, 'score', 'totalScore')),
    level: text(pick(item, 'level', 'grade')),
    evaluator: text(pick(item, 'evaluator', 'operator')),
    evaluatedAt: text(pick(item, 'evaluatedAt', 'createdAt')),
    comment: text(pick(item, 'comment', 'remark'))
  }
}

export function toEvaluationPage(payload) {
  return pageOf(payload, toEvaluation)
}

export function toSupplier(item = {}) {
  const contact = item.contact || {}
  const bank = item.bank || {}
  const admission = item.admission || {}
  const performance = item.performance || {}
  const metrics = item.metrics || {}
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
      accountName: text(pick(item, 'bankAccountName', bank.accountName)),
      bankName: text(pick(item, 'bankName', bank.bankName)),
      accountNo: text(pick(item, 'bankAccountNo', bank.accountNo))
    },
    qualifications: asArray(item.qualifications).map((qualification, index) => ({
      id: text(pick(qualification, 'id'), `q_${index}`),
      name: text(pick(qualification, 'name', 'fileName')),
      type: text(qualification.type, 'LICENSE'),
      issuedAt: text(pick(qualification, 'issuedAt', 'issueDate')),
      expireAt: text(pick(qualification, 'expireAt', 'expiryDate')),
      fileName: text(pick(qualification, 'fileName', 'name')),
      fileSize: text(qualification.fileSize),
      fileType: text(qualification.fileType, 'pdf'),
      status: text(qualification.status, 'VALID'),
      uploadedAt: text(pick(qualification, 'uploadedAt', 'createdAt')),
      uploadedBy: text(pick(qualification, 'uploadedBy', 'operator'))
    })),
    admission: {
      submittedAt: text(admission.submittedAt),
      reviewer: text(admission.reviewer),
      reviewedAt: text(admission.reviewedAt),
      comment: text(admission.comment),
      round: num(admission.round, 1)
    },
    performance: {
      period: text(performance.period, '—'),
      score: num(performance.score),
      level: text(performance.level),
      dimensions: {
        quality: num(performance.dimensions?.quality),
        delivery: num(performance.dimensions?.delivery),
        price: num(performance.dimensions?.price),
        service: num(performance.dimensions?.service)
      },
      evaluatedAt: text(performance.evaluatedAt),
      evaluator: text(performance.evaluator),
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
    evaluations: asArray(item.evaluations).map(toEvaluation),
    frozen: item.frozen || null,
    blacklist: item.blacklist || null,
    remark: text(item.remark),
    createdAt: text(item.createdAt),
    updatedAt: text(item.updatedAt),
    pendingQualificationCount: num(pick(item, 'pendingQualificationCount'))
  }
}

export function toSupplierRequest(body = {}) {
  return {
    name: body.name,
    shortName: body.shortName,
    category: body.category,
    grade: body.grade,
    buyer: body.buyer,
    paymentTerm: body.paymentTerm,
    taxNo: body.taxNo,
    address: body.address,
    website: body.website,
    establishedAt: body.establishedAt,
    registeredCapital: body.registeredCapital,
    contactName: body.contactName,
    contactTitle: body.contactTitle,
    contactPhone: body.contactPhone,
    contactEmail: body.contactEmail,
    bankAccountName: body.bankAccountName,
    bankName: body.bankName,
    bankAccountNo: body.bankAccountNo,
    qualifications: (body.qualifications || []).map(item => ({ ...item })),
    remark: body.remark
  }
}

export function toRequisition(item = {}) {
  const lines = toLines(item.lines)
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'requisitionNo', 'code')),
    department: text(item.department),
    requester: text(pick(item, 'requester', 'applicant')),
    priority: text(item.priority, 'MEDIUM'),
    status: text(item.status, 'DRAFT'),
    needByDate: text(pick(item, 'needByDate', 'requiredDate')),
    createdAt: text(pick(item, 'createdAt', 'submittedAt')),
    submittedAt: text(item.submittedAt),
    purpose: text(pick(item, 'purpose', 'reason')),
    budget: num(pick(item, 'budget', 'estimatedAmount'), lines.reduce((total, line) => total + line.amount, 0)),
    currency: text(item.currency, 'CNY'),
    approver: text(item.approver),
    approvedAt: text(item.approvedAt),
    comment: text(item.comment),
    lines
  }
}

export function toRequisitionPage(payload) {
  const page = pageOf(payload, toRequisition)
  const summary = payload?.summary || {}
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      pending: num(summary.pending),
      approved: num(summary.approved),
      draft: num(summary.draft),
      amount: num(summary.amount)
    }
  }
}

export function toRfq(item = {}) {
  const quotes = asArray(item.quotes).map((quote, index) => ({
    id: text(pick(quote, 'id'), `q_${index}`),
    supplierId: text(quote.supplierId),
    supplierName: text(quote.supplierName),
    unitPrice: num(quote.unitPrice),
    totalPrice: num(quote.totalPrice),
    leadTimeDays: num(quote.leadTimeDays),
    paymentTerm: text(quote.paymentTerm),
    taxRate: num(quote.taxRate),
    validUntil: text(quote.validUntil),
    score: num(quote.score),
    remark: text(quote.remark),
    selected: Boolean(quote.selected)
  }))
  const bestQuote = item.bestQuote
    ? quotes.find(quote => quote.id === item.bestQuote.id) || quotes[0]
    : [...quotes].sort((a, b) => b.score - a.score)[0] || null
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'rfqNo', 'code')),
    title: text(item.title),
    materialSummary: text(pick(item, 'materialSummary', 'summary')),
    buyer: text(item.buyer),
    status: text(item.status, 'DRAFT'),
    deadline: text(item.deadline),
    createdAt: text(item.createdAt),
    remark: text(item.remark),
    awardSupplierId: text(item.awardSupplierId),
    awardReason: text(item.awardReason),
    quotes,
    quoteCount: quotes.length,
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
    date: text(receipt.date),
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
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'orderNo', 'poNo', 'code')),
    supplierId: text(item.supplierId),
    supplierName: text(pick(item, 'supplierName', 'supplier.name')),
    status: text(item.status, 'DRAFT'),
    orderDate: text(pick(item, 'orderDate', 'createdAt')),
    expectedDate: text(pick(item, 'expectedDate', 'deliveryDate')),
    buyer: text(item.buyer),
    department: text(item.department),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    currency: text(item.currency, 'CNY'),
    taxRate: num(item.taxRate, 0.13),
    paymentTerm: text(item.paymentTerm),
    sourceRequisitionNo: text(pick(item, 'sourceRequisitionNo', 'requisitionNo')),
    totalAmount: num(pick(item, 'totalAmount'), lines.reduce((total, line) => total + line.amount, 0)),
    taxAmount: num(item.taxAmount),
    amountWithTax: num(pick(item, 'amountWithTax', 'grandTotal')),
    receivedQuantity: num(pick(item, 'receivedQuantity'), received),
    orderedQuantity: num(pick(item, 'orderedQuantity'), ordered),
    receivedRate: ordered ? num(pick(item, 'receivedQuantity'), received) / ordered : 0,
    lineCount: lines.length,
    receiptCount: receipts.length,
    remark: text(item.remark),
    createdAt: text(item.createdAt),
    lines,
    approvals: asArray(item.approvals).map((approval, index) => ({
      node: text(pick(approval, 'node', 'name'), `审批节点 ${index + 1}`),
      approver: text(approval.approver),
      status: text(approval.status, 'WAITING'),
      at: text(approval.at),
      comment: text(approval.comment)
    })),
    receipts
  }
}

export function toPurchaseOrderPage(payload) {
  const page = pageOf(payload, toPurchaseOrder)
  const summary = payload?.summary || {}
  return {
    ...page,
    summary: {
      total: num(summary.total, page.total),
      pendingApproval: num(summary.pendingApproval),
      approved: num(summary.approved),
      inReceipt: num(summary.inReceipt),
      amount: num(summary.amount)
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
    date: text(item.date),
    warehouseName: text(item.warehouseName),
    operator: text(item.operator),
    remark: text(item.remark),
    status: text(item.status, 'CONFIRMED'),
    lines: asArray(item.lines).map(line => ({
      materialCode: text(line.materialCode),
      materialName: text(line.materialName),
      quantity: num(line.quantity),
      unit: text(line.unit)
    }))
  }))
  const summary = payload?.summary || {}
  return {
    ...page,
    summary: {
      receiptCount: num(summary.receiptCount),
      returnCount: num(summary.returnCount),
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
    effectiveFrom: text(item.effectiveFrom),
    effectiveTo: text(item.effectiveTo),
    updatedAt: text(pick(item, 'updatedAt', 'createdAt'))
  }), 20)
}

export function toPriceHistory(payload, materialId = '') {
  return {
    materialId: text(payload?.materialId, materialId),
    items: asArray(payload).map(item => ({
      date: text(item.date),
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
    materialKinds: num(item.materialKinds),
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
  return {
    id: text(item.id),
    code: text(pick(item, 'code', 'materialCode', 'itemCode')),
    name: text(pick(item, 'name', 'materialName', 'itemName')),
    spec: text(pick(item, 'spec', 'specification')),
    category: text(item.category, 'RAW'),
    unit: text(item.unit, '个'),
    abcClass: text(pick(item, 'abcClass', 'abc'), 'C'),
    safetyStock: num(item.safetyStock),
    minOrderQty: num(item.minOrderQty),
    leadTimeDays: num(item.leadTimeDays),
    standardCost: num(item.standardCost),
    movingAvgCost: num(pick(item, 'movingAvgCost', 'averageCost')),
    lastInCost: num(item.lastInCost),
    status: text(item.status, 'ACTIVE'),
    defaultWarehouseId: text(item.defaultWarehouseId),
    warehouseName: text(item.warehouseName),
    supplierId: text(item.supplierId),
    supplierName: text(item.supplierName),
    barcode: text(item.barcode),
    onHand: num(item.onHand),
    reserved: num(item.reserved),
    available: num(item.available),
    stockValue: num(item.stockValue),
    belowSafety: Boolean(item.belowSafety)
  }
}

export function toMaterialPage(payload) {
  return pageOf(payload, toMaterial, 20)
}

export function toStockPage(payload) {
  const page = pageOf(payload, item => ({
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
    locationCode: text(item.locationCode),
    onHand: num(item.onHand),
    reserved: num(item.reserved),
    inTransit: num(item.inTransit),
    available: num(item.available),
    safetyStock: num(item.safetyStock),
    movingAvgCost: num(item.movingAvgCost),
    lastInCost: num(item.lastInCost),
    stockValue: num(item.stockValue),
    stockStatus: text(item.stockStatus, 'NORMAL'),
    updatedAt: text(item.updatedAt)
  }), 20)
  const summary = payload?.summary || {}
  return {
    ...page,
    summary: {
      materialKinds: num(summary.materialKinds),
      onHand: num(summary.onHand),
      reserved: num(summary.reserved),
      stockValue: num(summary.stockValue),
      belowSafety: num(summary.belowSafety)
    }
  }
}

export function toMovementPage(payload) {
  return pageOf(payload, item => ({
    id: text(item.id),
    no: text(pick(item, 'no', 'movementNo')),
    type: text(item.type, 'INBOUND'),
    date: text(item.date),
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
    operator: text(item.operator),
    sourceNo: text(item.sourceNo),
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
    bookQty: num(line.bookQty),
    countedQty: num(line.countedQty),
    diffQty: num(line.diffQty, num(line.countedQty) - num(line.bookQty)),
    cost: num(line.cost),
    diffAmount: num(line.diffAmount, (num(line.countedQty) - num(line.bookQty)) * num(line.cost))
  }))
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'stocktakeNo')),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    status: text(item.status, 'DRAFT'),
    plannedAt: text(item.plannedAt),
    countedAt: text(item.countedAt),
    owner: text(item.owner),
    remark: text(item.remark),
    lines,
    lineCount: lines.length,
    diffCount: lines.filter(line => line.diffQty !== 0).length,
    diffAmount: num(item.diffAmount, lines.reduce((total, line) => total + line.diffAmount, 0)),
    countedLines: lines.filter(line => line.countedQty !== 0).length
  }
}

export function toStocktakePage(payload) {
  return pageOf(payload, toStocktake)
}

export function toReservation(item = {}) {
  return {
    id: text(item.id),
    no: text(pick(item, 'no', 'reservationNo')),
    materialId: text(item.materialId),
    materialCode: text(item.materialCode),
    materialName: text(item.materialName),
    warehouseId: text(item.warehouseId),
    warehouseName: text(item.warehouseName),
    quantity: num(item.quantity),
    sourceType: text(item.sourceType),
    sourceNo: text(item.sourceNo),
    status: text(item.status, 'ACTIVE'),
    requester: text(item.requester),
    createdAt: text(item.createdAt),
    requiredAt: text(item.requiredAt)
  }
}

export function toReservationPage(payload) {
  return pageOf(payload, toReservation)
}

export function toAlerts(payload) {
  const items = asArray(payload).map(item => ({
    ...toStockPage({ items: [item] }).items[0],
    shortage: num(item.shortage),
    level: text(item.level, 'MEDIUM')
  }))
  const summary = payload?.summary || {}
  return {
    items,
    summary: {
      total: num(summary.total, items.length),
      critical: num(summary.critical),
      high: num(summary.high),
      shortageValue: num(summary.shortageValue)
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
    quantity: num(item.quantity),
    stockValue: num(item.stockValue),
    movingAvgCost: num(item.movingAvgCost),
    lastInCost: num(item.lastInCost),
    standardCost: num(item.standardCost),
    varianceRate: num(item.varianceRate)
  }))
  const summary = payload?.summary || {}
  return {
    items,
    summary: {
      totalValue: num(summary.totalValue, items.reduce((total, row) => total + row.stockValue, 0)),
      materialCount: num(summary.materialCount, items.length),
      aboveStandard: num(summary.aboveStandard)
    }
  }
}

export function toRequisitionRequest(body = {}) {
  return {
    department: body.department,
    requester: body.requester,
    priority: body.priority,
    needByDate: body.needByDate,
    purpose: body.purpose,
    comment: body.comment,
    lines: (body.lines || []).map(line => ({
      materialId: line.materialId,
      materialCode: line.materialCode,
      materialName: line.materialName,
      spec: line.spec,
      unit: line.unit,
      quantity: line.quantity,
      estimatedPrice: line.estimatedPrice
    }))
  }
}

export function toPurchaseOrderRequest(body = {}) {
  return {
    supplierId: body.supplierId,
    orderDate: body.orderDate,
    expectedDate: body.expectedDate,
    buyer: body.buyer,
    department: body.department,
    warehouseId: body.warehouseId,
    taxRate: body.taxRate,
    paymentTerm: body.paymentTerm,
    sourceRequisitionNo: body.sourceRequisitionNo,
    remark: body.remark,
    lines: (body.lines || []).map(line => ({
      materialId: line.materialId,
      materialCode: line.materialCode,
      materialName: line.materialName,
      spec: line.spec,
      unit: line.unit,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      priceSource: line.priceSource
    }))
  }
}

export function toReceiptRequest(body = {}) {
  return {
    date: body.date,
    locationId: body.locationId,
    remark: body.remark,
    lines: (body.lines || []).map(line => ({
      lineId: line.lineId,
      materialId: line.materialId,
      quantity: line.quantity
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
    sourceNo: body.sourceNo,
    requester: body.requester,
    requiredAt: body.requiredAt
  }
}

export function toReviewRequest(body = {}) {
  return {
    decision: body.decision,
    comment: body.comment,
    grade: body.grade,
    category: body.category
  }
}

export function toEvaluationRequest(body = {}) {
  return {
    period: body.period,
    quality: body.quality,
    delivery: body.delivery,
    price: body.price,
    service: body.service,
    comment: body.comment
  }
}
