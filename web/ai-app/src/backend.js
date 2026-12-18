// 真实接口适配层：/api/ai/** 契约由后端产出，所有字段映射集中在此文件，
// 页面组件只消费统一的视图模型。契约未定稿前兼容常见别名（snake_case / 简写）。
//
// 适配点：
// - 预测序列可能为 series 或 points，置信区间字段兼容 lower/upper、confidenceLower/confidenceUpper
// - 风险客户可能返回 items + levels/board + drivers/featureContributions，字段兼容 snake_case
// - 审单规则兼容 ruleCode/ruleName/hit/matched，复核结果兼容 ticket/review 包装
// - 问答引用兼容 citations/sources，回答兼容 message/answer 包装

function listOf(payload) {
  if (Array.isArray(payload)) {
    return payload
  }
  if (!payload || typeof payload !== 'object') {
    return []
  }
  return payload.items || payload.content || payload.records || payload.list || []
}

function pick(source, keys, fallback = undefined) {
  if (!source || typeof source !== 'object') {
    return fallback
  }
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && value !== '') {
      return value
    }
  }
  return fallback
}

function text(value, fallback = '') {
  return value === null || value === undefined ? fallback : String(value)
}

function numberOr(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function boolOr(value, fallback = false) {
  if (value === null || value === undefined) {
    return fallback
  }
  return value === true || value === 'true' || value === 1
}

function normalizeLevel(value) {
  const level = text(value, 'LOW').toUpperCase()
  if (['HIGH', 'MEDIUM', 'LOW'].includes(level)) {
    return level
  }
  if (['P1', 'CRITICAL', 'SEVERE'].includes(level)) {
    return 'HIGH'
  }
  if (['P3', 'MINOR'].includes(level)) {
    return 'LOW'
  }
  return 'MEDIUM'
}

function normalizeMetric(metric) {
  const key = text(pick(metric, ['key', 'metric', 'code'], 'sales'), 'sales')
  return {
    key,
    label: text(pick(metric, ['label', 'name'], key === 'cashflow' ? '经营现金流' : '销售收入')),
    unit: text(pick(metric, ['unit'], '万元'), '万元'),
    format: text(pick(metric, ['format'], 'currency'), 'currency')
  }
}

function normalizeModels(payload) {
  return listOf(payload).map(item => ({
    id: text(pick(item, ['id', 'modelId', 'code'])),
    name: text(pick(item, ['name', 'modelName'])),
    family: text(pick(item, ['family', 'algorithm', 'type'], '时序模型')),
    accuracy: numberOr(pick(item, ['accuracy', 'accuracyRate', 'backtestAccuracy'])),
    mape: numberOr(pick(item, ['mape', 'MAPE'])),
    rmse: numberOr(pick(item, ['rmse', 'RMSE'])),
    coverage: numberOr(pick(item, ['coverage', 'intervalCoverage'])),
    status: text(pick(item, ['status'], 'READY'), 'READY').toUpperCase(),
    description: text(pick(item, ['description', 'remark'])),
    trainedAt: text(pick(item, ['trainedAt', 'trained_at', 'updatedAt']))
  }))
}

function normalizeForecastPoint(point = {}) {
  const actual = pick(point, ['actual', 'actualValue', 'historyValue'])
  return {
    period: text(pick(point, ['period', 'month', 'label'])),
    label: text(pick(point, ['label', 'period', 'month'])).slice(2),
    actual: actual === undefined || actual === null ? null : numberOr(actual),
    fitted: numberOr(pick(point, ['fitted', 'fittedValue', 'predicted']), null),
    forecast: pick(point, ['forecast', 'forecastValue', 'value']) === undefined
      ? null
      : numberOr(pick(point, ['forecast', 'forecastValue', 'value'])),
    lower: pick(point, ['lower', 'confidenceLower', 'lowerBound']) === undefined
      ? null
      : numberOr(pick(point, ['lower', 'confidenceLower', 'lowerBound'])),
    upper: pick(point, ['upper', 'confidenceUpper', 'upperBound']) === undefined
      ? null
      : numberOr(pick(point, ['upper', 'confidenceUpper', 'upperBound'])),
    errorRate: pick(point, ['errorRate', 'error']) === undefined
      ? null
      : numberOr(pick(point, ['errorRate', 'error'])),
    isFuture: boolOr(pick(point, ['isFuture', 'future']), actual === undefined || actual === null)
  }
}

function normalizeBacktest(payload, points) {
  const source = payload.backtest || payload.backtestResult || {}
  const rows = listOf(source.points || source.items || source.samples)
  const derived = rows.length
    ? rows.map(row => ({
      period: text(pick(row, ['period', 'month'])),
      actual: numberOr(pick(row, ['actual', 'actualValue'])),
      fitted: numberOr(pick(row, ['fitted', 'predicted', 'forecast'])),
      errorRate: numberOr(pick(row, ['errorRate', 'error']))
    }))
    : points.filter(point => !point.isFuture).slice(-6).map(point => ({
      period: point.period,
      actual: point.actual,
      fitted: point.fitted,
      errorRate: point.errorRate
    }))
  return {
    samples: numberOr(pick(source, ['samples', 'sampleCount'], derived.length), derived.length),
    mape: numberOr(pick(source, ['mape', 'MAPE'])),
    rmse: numberOr(pick(source, ['rmse', 'RMSE'])),
    coverage: numberOr(pick(source, ['coverage', 'intervalCoverage'])),
    points: derived
  }
}

function normalizeRun(payload) {
  if (!payload) {
    return null
  }
  return {
    id: text(pick(payload, ['id', 'runId'])),
    metric: text(pick(payload, ['metric', 'metricKey'], 'sales')),
    dimension: text(pick(payload, ['dimension', 'dimensionValue'], 'ALL')),
    dimensionLabel: text(pick(payload, ['dimensionLabel', 'dimensionName'])),
    modelId: text(pick(payload, ['modelId', 'model'])),
    modelName: text(pick(payload, ['modelName', 'model'])),
    periods: numberOr(pick(payload, ['periods', 'horizon']), 6),
    at: text(pick(payload, ['at', 'runAt', 'createdAt'])),
    by: text(pick(payload, ['by', 'operator', 'createdBy'])),
    status: text(pick(payload, ['status'], 'SUCCESS'), 'SUCCESS').toUpperCase(),
    durationMs: numberOr(pick(payload, ['durationMs', 'duration'])),
    message: text(pick(payload, ['message', 'remark']))
  }
}

export function toForecastOverview(payload = {}) {
  const points = listOf(payload.series || payload.points).map(normalizeForecastPoint)
  const summarySource = payload.summary || {}
  const models = normalizeModels(payload.models)
  const modelId = text(pick(payload, ['modelId', 'model'], models[0]?.id || 'ensemble'))
  return {
    metric: normalizeMetric(payload.metric),
    dimension: text(pick(payload, ['dimension', 'dimensionValue'], 'ALL')),
    dimensionLabel: text(pick(payload, ['dimensionLabel', 'dimensionName'], '全集团')),
    periods: numberOr(pick(payload, ['periods', 'horizon']), 6),
    modelId,
    dimensions: listOf(payload.dimensions).map(item => ({
      value: text(pick(item, ['value', 'key'])),
      label: text(pick(item, ['label', 'name']))
    })),
    periodsOptions: (payload.periodsOptions || [6, 9, 12]).map(Number),
    models: models.length ? models : [],
    series: points,
    backtest: normalizeBacktest(payload, points),
    summary: {
      nextPeriod: text(pick(summarySource, ['nextPeriod', 'next'])),
      forecastValue: numberOr(pick(summarySource, ['forecastValue', 'nextForecast', 'value'])),
      lower: numberOr(pick(summarySource, ['lower', 'confidenceLower'])),
      upper: numberOr(pick(summarySource, ['upper', 'confidenceUpper'])),
      mom: numberOr(pick(summarySource, ['mom', 'monthOverMonth'])),
      yoy: numberOr(pick(summarySource, ['yoy', 'yearOverYear'])),
      cumulative3: numberOr(pick(summarySource, ['cumulative3', 'nextThreePeriods'])),
      confidence: numberOr(pick(summarySource, ['confidence', 'confidenceLevel']), 90),
      accuracy: numberOr(pick(summarySource, ['accuracy', 'backtestAccuracy']), models.find(item => item.id === modelId)?.accuracy || 0)
    },
    run: normalizeRun(payload.run || payload.lastRun),
    updatedAt: text(pick(payload, ['updatedAt', 'generatedAt']))
  }
}

export function toForecastRunResult(payload = {}) {
  const overview = payload.overview || payload
  return {
    run: normalizeRun(payload.run || payload.lastRun || payload),
    overview: toForecastOverview(overview)
  }
}

function normalizeFeature(item = {}) {
  return {
    key: text(pick(item, ['key', 'featureKey', 'code'])),
    label: text(pick(item, ['label', 'name', 'featureName'])),
    unit: text(pick(item, ['unit'])),
    benchmark: text(pick(item, ['benchmark', 'threshold'])),
    value: numberOr(pick(item, ['value', 'featureValue'])),
    impact: text(pick(item, ['impact', 'direction']), 'SAFE').toUpperCase() === 'RISK' ? 'RISK' : 'SAFE',
    contribution: numberOr(pick(item, ['contribution', 'weight', 'importance']))
  }
}

function normalizeFollowUp(item = {}) {
  return {
    id: text(pick(item, ['id', 'followUpId'])),
    at: text(pick(item, ['at', 'createdAt', 'followUpAt'])),
    by: text(pick(item, ['by', 'actor', 'owner'])),
    channel: text(pick(item, ['channel', 'type'], 'PHONE'), 'PHONE').toUpperCase(),
    note: text(pick(item, ['note', 'content', 'remark'])),
    result: text(pick(item, ['result', 'outcome'])),
    nextAction: text(pick(item, ['nextAction', 'nextFollowUpAt']))
  }
}

export function toRiskCustomer(item = {}) {
  const features = listOf(item.features || item.featureContributions).map(normalizeFeature)
  const arr = pick(item, ['arr', 'annualRevenue', 'annual_revenue'])
  return {
    id: text(pick(item, ['id', 'customerId'])),
    name: text(pick(item, ['name', 'customerName'])),
    shortName: text(pick(item, ['shortName'], text(pick(item, ['name', 'customerName'])))),
    industry: text(pick(item, ['industry'])),
    region: text(pick(item, ['region', 'area'])),
    owner: text(pick(item, ['owner', 'ownerName', 'csm'])),
    level: normalizeLevel(pick(item, ['level', 'riskLevel'])),
    churnScore: numberOr(pick(item, ['churnScore', 'churn_score', 'riskScore', 'score'])),
    healthScore: numberOr(pick(item, ['healthScore', 'health_score', 'health'])),
    arr: numberOr(arr),
    contractStart: text(pick(item, ['contractStart', 'contract_start', 'contractStartDate'])),
    contractEnd: text(pick(item, ['contractEnd', 'contract_end', 'contractEndDate'])),
    renewalDays: numberOr(pick(item, ['renewalDays', 'daysToRenewal'])),
    seats: numberOr(pick(item, ['seats', 'seatCount'])),
    activeUsers: numberOr(pick(item, ['activeUsers', 'active_users', 'activeUsersPercent'])),
    lastActiveAt: text(pick(item, ['lastActiveAt', 'last_active_at', 'lastActiveTime'])),
    openTickets: numberOr(pick(item, ['openTickets', 'open_tickets', 'openTicketCount'])),
    nps: numberOr(pick(item, ['nps'])),
    status: text(pick(item, ['status'], 'OPEN'), 'OPEN').toUpperCase(),
    tags: Array.isArray(item.tags) ? item.tags : [],
    features,
    reasons: (Array.isArray(item.reasons) ? item.reasons : []).map(reason =>
      (typeof reason === 'string' ? reason : text(pick(reason, ['text', 'reason'])))),
    suggestions: (Array.isArray(item.suggestions) ? item.suggestions : []).map(suggestion =>
      (typeof suggestion === 'string' ? suggestion : text(pick(suggestion, ['text', 'action'])))),
    contacts: (Array.isArray(item.contacts) ? item.contacts : []).map(contact => ({
      name: text(pick(contact, ['name'])),
      title: text(pick(contact, ['title', 'position'])),
      phone: text(pick(contact, ['phone', 'mobile']))
    })),
    followUps: listOf(item.followUps).map(normalizeFollowUp),
    updatedAt: text(pick(item, ['updatedAt', 'updated_at']))
  }
}

function normalizeBoard(payload, customers) {
  const rows = listOf(payload.board || payload.levels)
  if (rows.length) {
    return rows.map(item => ({
      level: normalizeLevel(pick(item, ['level'])),
      label: text(pick(item, ['label', 'name'])),
      tone: text(pick(item, ['tone'])),
      count: numberOr(pick(item, ['count', 'customerCount'])),
      share: numberOr(pick(item, ['share', 'ratio'])),
      arr: numberOr(pick(item, ['arr', 'annualRevenue'])),
      avgScore: numberOr(pick(item, ['avgScore', 'averageScore']))
    }))
  }
  const total = customers.length || 1
  return ['HIGH', 'MEDIUM', 'LOW'].map(level => {
    const focus = customers.filter(item => item.level === level)
    return {
      level,
      label: level === 'HIGH' ? '高风险' : level === 'MEDIUM' ? '中风险' : '低风险',
      tone: level === 'HIGH' ? 'danger' : level === 'MEDIUM' ? 'warn' : 'ok',
      count: focus.length,
      share: Math.round(focus.length / total * 1000) / 10,
      arr: Math.round(focus.reduce((sum, item) => sum + item.arr, 0) * 10) / 10,
      avgScore: focus.length ? Math.round(focus.reduce((sum, item) => sum + item.churnScore, 0) / focus.length) : 0
    }
  })
}

export function toRiskOverview(payload = {}) {
  const customers = listOf(payload.items || payload.customers).map(toRiskCustomer)
  return {
    items: customers,
    total: numberOr(pick(payload, ['total', 'totalCount']), customers.length),
    board: normalizeBoard(payload, customers),
    drivers: listOf(payload.drivers || payload.featureContributions).map(item => ({
      key: text(pick(item, ['key', 'featureKey', 'code'])),
      label: text(pick(item, ['label', 'name'])),
      contribution: numberOr(pick(item, ['contribution', 'weight'])),
      benchmark: text(pick(item, ['benchmark', 'threshold'])),
      impact: text(pick(item, ['impact', 'direction']), 'SAFE').toUpperCase() === 'RISK' ? 'RISK' : 'SAFE',
      riskCount: numberOr(pick(item, ['riskCount', 'count']))
    })),
    owners: (payload.owners || []).map(item => text(item)),
    updatedAt: text(pick(payload, ['updatedAt', 'generatedAt']))
  }
}

export function toRiskCustomerDetail(payload = {}) {
  return toRiskCustomer(payload)
}

export function toFollowUpResult(payload = {}) {
  return {
    followUp: normalizeFollowUp(payload.followUp || payload),
    customer: payload.customer ? toRiskCustomer(payload.customer) : null
  }
}

export function toAnomaly(item = {}) {
  const points = listOf(item.points || item.series).map(point => ({
    period: text(pick(point, ['period', 'label', 'week'])),
    actual: numberOr(pick(point, ['actual', 'actualValue'])),
    expected: numberOr(pick(point, ['expected', 'baseline', 'expectedValue'])),
    lower: numberOr(pick(point, ['lower', 'confidenceLower'])),
    upper: numberOr(pick(point, ['upper', 'confidenceUpper']))
  }))
  return {
    id: text(pick(item, ['id', 'anomalyId'])),
    title: text(pick(item, ['title', 'name'])),
    metric: text(pick(item, ['metric', 'metricName'])),
    entity: text(pick(item, ['entity', 'dimension', 'objectName'])),
    level: text(pick(item, ['level', 'severity'], 'P3'), 'P3').toUpperCase(),
    status: text(pick(item, ['status'], 'OPEN'), 'OPEN').toUpperCase(),
    deviation: numberOr(pick(item, ['deviation', 'deviationRate'])),
    direction: text(pick(item, ['direction'], 'DOWN'), 'DOWN').toUpperCase(),
    window: text(pick(item, ['window', 'periodRange'])),
    detectedAt: text(pick(item, ['detectedAt', 'detected_at', 'createdAt'])),
    owner: text(pick(item, ['owner', 'ownerName'])),
    impact: text(pick(item, ['impact'])),
    cause: text(pick(item, ['cause', 'causeSummary', 'reason'])),
    suggestion: text(pick(item, ['suggestion', 'advice'])),
    points,
    relatedCustomers: listOf(item.relatedCustomers).map(customer => ({
      id: text(pick(customer, ['id', 'customerId'])),
      name: text(pick(customer, ['name', 'customerName'])),
      level: normalizeLevel(pick(customer, ['level'])),
      churnScore: numberOr(pick(customer, ['churnScore', 'riskScore']))
    }))
  }
}

export function toAnomalyList(payload = {}) {
  const items = listOf(payload.items || payload.anomalies).map(toAnomaly)
  const summarySource = payload.summary || {}
  return {
    items,
    total: numberOr(pick(payload, ['total']), items.length),
    summary: {
      open: numberOr(pick(summarySource, ['open', 'openCount'])),
      p1: numberOr(pick(summarySource, ['p1', 'p1Count'])),
      confirmed: numberOr(pick(summarySource, ['confirmed', 'confirmedCount'])),
      total: numberOr(pick(summarySource, ['total']), items.length)
    },
    updatedAt: text(pick(payload, ['updatedAt']))
  }
}

export function toAnomalyDetail(payload = {}) {
  return toAnomaly(payload)
}

function normalizeRule(item = {}) {
  return {
    code: text(pick(item, ['code', 'ruleCode'])),
    name: text(pick(item, ['name', 'ruleName'])),
    weight: numberOr(pick(item, ['weight', 'score'])),
    description: text(pick(item, ['description', 'ruleDescription'])),
    hit: boolOr(pick(item, ['hit', 'matched', 'isHit'])),
    evidence: text(pick(item, ['evidence', 'detail', 'reason'])),
    contribution: numberOr(pick(item, ['contribution', 'score']))
  }
}

function normalizeHistory(item = {}) {
  return {
    at: text(pick(item, ['at', 'createdAt', 'operatedAt'])),
    actor: text(pick(item, ['actor', 'operator', 'by'])),
    action: text(pick(item, ['action', 'type'])),
    label: text(pick(item, ['label', 'actionLabel'])),
    note: text(pick(item, ['note', 'comment', 'remark']))
  }
}

export function toAuditTicket(item = {}) {
  const suggestion = item.suggestion || item.aiSuggestion || {}
  return {
    id: text(pick(item, ['id', 'ticketId', 'no'])),
    type: text(pick(item, ['type', 'typeName', 'businessType'])),
    typeCode: text(pick(item, ['typeCode', 'code'])),
    applicant: text(pick(item, ['applicant', 'applicantName', 'submitter'])),
    department: text(pick(item, ['department', 'departmentName', 'orgName'])),
    amount: numberOr(pick(item, ['amount', 'totalAmount'])),
    currency: text(pick(item, ['currency'], 'CNY'), 'CNY'),
    vendor: text(pick(item, ['vendor', 'vendorName', 'supplier'])),
    level: normalizeLevel(pick(item, ['level', 'riskLevel'])),
    riskScore: numberOr(pick(item, ['riskScore', 'score'])),
    status: text(pick(item, ['status'], 'PENDING'), 'PENDING').toUpperCase(),
    submittedAt: text(pick(item, ['submittedAt', 'submitTime', 'createdAt'])),
    summary: text(pick(item, ['summary', 'title'])),
    rules: listOf(item.rules || item.hitRules).map(normalizeRule),
    hitCount: numberOr(pick(item, ['hitCount', 'matchedCount'])),
    suggestion: {
      action: text(pick(suggestion, ['action', 'suggestedAction'], 'APPROVE'), 'APPROVE').toUpperCase(),
      confidence: numberOr(pick(suggestion, ['confidence', 'score'])),
      reason: text(pick(suggestion, ['reason', 'description']))
    },
    attachments: (Array.isArray(item.attachments) ? item.attachments : []).map(attachment => ({
      name: text(pick(attachment, ['name', 'fileName'])),
      size: text(pick(attachment, ['size', 'fileSize'])),
      type: text(pick(attachment, ['type'], 'SUPPORT'), 'SUPPORT').toUpperCase()
    })),
    history: listOf(item.history || item.timeline).map(normalizeHistory),
    reviewedAt: text(pick(item, ['reviewedAt', 'reviewTime'])),
    reviewer: text(pick(item, ['reviewer', 'reviewerName'])),
    reviewComment: text(pick(item, ['reviewComment', 'comment']))
  }
}

function normalizeTrail(item = {}) {
  return {
    id: text(pick(item, ['id', 'trailId'])),
    ticketId: text(pick(item, ['ticketId', 'businessId'])),
    actor: text(pick(item, ['actor', 'operator'])),
    action: text(pick(item, ['action', 'type'])),
    actionLabel: text(pick(item, ['actionLabel', 'label'])),
    fromStatus: text(pick(item, ['fromStatus', 'beforeStatus'])),
    toStatus: text(pick(item, ['toStatus', 'afterStatus'])),
    comment: text(pick(item, ['comment', 'note', 'remark'])),
    at: text(pick(item, ['at', 'createdAt', 'operatedAt'])),
    ip: text(pick(item, ['ip', 'clientIp']))
  }
}

function normalizeAuditSummary(payload = {}) {
  return {
    pending: numberOr(pick(payload, ['pending', 'pendingCount'])),
    highRisk: numberOr(pick(payload, ['highRisk', 'highRiskCount'])),
    reviewedToday: numberOr(pick(payload, ['reviewedToday', 'reviewedCount'])),
    avgScore: numberOr(pick(payload, ['avgScore', 'averageScore'])),
    pendingAmount: numberOr(pick(payload, ['pendingAmount'])),
    highRiskAmount: numberOr(pick(payload, ['highRiskAmount'])),
    total: numberOr(pick(payload, ['total', 'totalCount']))
  }
}

export function toAuditOverview(payload = {}) {
  const items = listOf(payload.items || payload.tickets).map(toAuditTicket)
  return {
    items,
    total: numberOr(pick(payload, ['total', 'totalCount']), items.length),
    summary: normalizeAuditSummary(payload.summary || payload),
    types: (payload.types || [...new Set(items.map(item => item.type))]).map(item =>
      (typeof item === 'string' ? item : text(pick(item, ['label', 'name'])))),
    trail: listOf(payload.trail || payload.auditTrail).map(normalizeTrail),
    updatedAt: text(pick(payload, ['updatedAt']))
  }
}

export function toAuditTicketDetail(payload = {}) {
  const ticket = toAuditTicket(payload)
  return {
    ...ticket,
    trail: listOf(payload.trail || payload.auditTrail).map(normalizeTrail)
  }
}

export function toAuditReviewResult(payload = {}) {
  const ticketSource = payload.ticket || payload.review || payload
  return {
    ticket: toAuditTicket(ticketSource),
    trail: normalizeTrail(payload.trail || payload.auditTrail || {}),
    summary: payload.summary ? normalizeAuditSummary(payload.summary) : null
  }
}

export function toAuditBatchResult(payload = {}) {
  return {
    processed: Array.isArray(payload.processed) ? payload.processed : [],
    skipped: Array.isArray(payload.skipped) ? payload.skipped : [],
    summary: payload.summary ? normalizeAuditSummary(payload.summary) : null,
    trail: listOf(payload.trail || payload.auditTrail).map(normalizeTrail)
  }
}

function normalizeCitation(item = {}) {
  return {
    id: text(pick(item, ['id', 'citationId'])),
    type: text(pick(item, ['type'], 'METRIC'), 'METRIC').toUpperCase(),
    name: text(pick(item, ['name', 'title', 'metricName'])),
    ref: text(pick(item, ['ref', 'code', 'uri'])),
    detail: text(pick(item, ['detail', 'description', 'caliber'])),
    period: text(pick(item, ['period', 'timeRange'])),
    owner: text(pick(item, ['owner', 'ownerName']))
  }
}

function normalizeAnswer(item = {}) {
  return {
    id: text(pick(item, ['id', 'messageId'])),
    role: 'assistant',
    text: text(pick(item, ['text', 'content', 'answer', 'message'])),
    at: text(pick(item, ['at', 'createdAt'])),
    points: listOf(item.points || item.metrics).map(point => ({
      label: text(pick(point, ['label', 'name'])),
      value: text(pick(point, ['value'])),
      note: text(pick(point, ['note', 'delta']))
    })),
    citations: listOf(item.citations || item.sources).map(normalizeCitation),
    followUps: (item.followUps || item.suggestions || []).map(followUp =>
      (typeof followUp === 'string' ? followUp : text(pick(followUp, ['text', 'question'])))),
    latencyMs: numberOr(pick(item, ['latencyMs', 'latency'])),
    followUpOf: text(pick(item, ['followUpOf']))
  }
}

function normalizeMessage(item = {}) {
  const role = text(pick(item, ['role'], 'user'), 'user').toLowerCase()
  if (role === 'assistant') {
    return normalizeAnswer(item)
  }
  return {
    id: text(pick(item, ['id', 'messageId'])),
    role: 'user',
    text: text(pick(item, ['text', 'content', 'question'])),
    at: text(pick(item, ['at', 'createdAt']))
  }
}

export function toAssistantSessions(payload = {}) {
  const items = listOf(payload.items || payload.sessions).map(item => ({
    id: text(pick(item, ['id', 'sessionId'])),
    title: text(pick(item, ['title'])),
    pinned: boolOr(pick(item, ['pinned'])),
    messageCount: numberOr(pick(item, ['messageCount', 'count'])),
    updatedAt: text(pick(item, ['updatedAt', 'lastActiveAt'])),
    lastQuestion: text(pick(item, ['lastQuestion', 'question']))
  }))
  return {
    items,
    total: numberOr(pick(payload, ['total']), items.length)
  }
}

export function toAssistantSession(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'sessionId'])),
    title: text(pick(payload, ['title'])),
    pinned: boolOr(pick(payload, ['pinned'])),
    updatedAt: text(pick(payload, ['updatedAt'])),
    messages: listOf(payload.messages).map(normalizeMessage)
  }
}

export function toAssistantAnswer(payload = {}) {
  const answer = payload.answer || payload.message || payload
  return {
    sessionId: text(pick(payload, ['sessionId'])),
    session: payload.session
      ? {
        id: text(pick(payload.session, ['id', 'sessionId'])),
        title: text(pick(payload.session, ['title'])),
        pinned: boolOr(pick(payload.session, ['pinned'])),
        messageCount: numberOr(pick(payload.session, ['messageCount'])),
        updatedAt: text(pick(payload.session, ['updatedAt']))
      }
      : null,
    userMessage: payload.userMessage ? normalizeMessage(payload.userMessage) : null,
    answer: normalizeAnswer(answer)
  }
}
