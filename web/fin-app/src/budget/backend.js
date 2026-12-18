// 全面预算真实接口适配层：把 /api/fin/budget/** 出参转换为组件视图模型
// 预算端点尚未收录进 ecosystem/contracts/openapi/fin.yaml（后端维护），
// 这里按 /api/fin/** 的资源风格做容错映射，契约补齐后仅需微调字段别名。

import { budgetAlert, executionRate } from './constants'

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
  const number = Number(value)
  return Number.isFinite(number) ? round2(number) : 0
}

function normalizeLevel(value) {
  const text = String(value || '').toUpperCase()
  if (['PASS', 'OK', 'SUCCESS'].includes(text)) {
    return 'PASS'
  }
  if (['BLOCK', 'BLOCKED', 'ERROR', 'FAIL'].includes(text)) {
    return 'BLOCK'
  }
  return 'WARN'
}

function normalizeStatus(value, fallback = 'DRAFT') {
  const text = String(value || '').toUpperCase()
  return text || fallback
}

function toTotals(source, lines = []) {
  const fallback = lines.reduce((acc, line) => ({
    budget: acc.budget + line.budget,
    occupied: acc.occupied + line.occupied,
    actual: acc.actual + line.actual
  }), { budget: 0, occupied: 0, actual: 0 })
  const budget = source ? num(pick(source, ['budget', 'budgetAmount', 'totalBudget'], fallback.budget)) : round2(fallback.budget)
  const occupied = source ? num(pick(source, ['occupied', 'occupiedAmount', 'preoccupied'], fallback.occupied)) : round2(fallback.occupied)
  const actual = source ? num(pick(source, ['actual', 'actualAmount', 'executed'], fallback.actual)) : round2(fallback.actual)
  const used = round2(occupied + actual)
  return {
    budget,
    occupied,
    actual,
    used,
    available: round2(budget - used),
    rate: budget > 0 ? used / budget : 0
  }
}

export function toBudgetLine(line = {}) {
  const budget = num(pick(line, ['budget', 'budgetAmount', 'amount'], 0))
  const occupied = num(pick(line, ['occupied', 'occupiedAmount', 'preoccupied'], 0))
  const actual = num(pick(line, ['actual', 'actualAmount', 'executed'], 0))
  const base = {
    id: String(pick(line, ['id', 'lineId'], '')),
    templateId: String(pick(line, ['templateId', 'lineId', 'id'], '')),
    accountCode: String(pick(line, ['accountCode', 'accountNo', 'code'], '')),
    accountName: pick(line, ['accountName', 'account', 'name'], ''),
    department: pick(line, ['department', 'departmentName', 'dept'], ''),
    project: pick(line, ['project', 'projectName'], ''),
    period: pick(line, ['period', 'periodNo', 'budgetPeriod'], ''),
    memo: pick(line, ['memo', 'remark', 'note'], ''),
    budget,
    occupied,
    actual,
    available: round2(num(pick(line, ['available', 'remaining'], budget - occupied - actual)))
  }
  return {
    ...base,
    rate: executionRate(base),
    alert: budgetAlert(base)
  }
}

export function toBudgetChecks(payload) {
  return listOf(payload?.items || payload).map((item, index) => ({
    id: String(pick(item, ['id', 'checkId'], `check_${index}`)),
    rule: pick(item, ['rule', 'ruleName', 'name'], '预算检查'),
    level: normalizeLevel(pick(item, ['level', 'result', 'status'], 'WARN')),
    title: pick(item, ['title', 'name', 'ruleName'], '预算检查'),
    detail: pick(item, ['detail', 'message', 'description'], ''),
    target: pick(item, ['target', 'expected'], ''),
    value: pick(item, ['value', 'actual'], ''),
    source: pick(item, ['source', 'stage'], '')
  }))
}

export function toBudgetVariance(payload = {}) {
  const byDimension = listOf(payload.byDimension || payload.dimensions).map(item => {
    const budget = num(pick(item, ['budget', 'budgetAmount'], 0))
    const occupied = num(pick(item, ['occupied', 'occupiedAmount'], 0))
    const actual = num(pick(item, ['actual', 'actualAmount'], 0))
    const used = round2(occupied + actual)
    const row = {
      key: pick(item, ['key', 'department', 'label'], ''),
      label: pick(item, ['label', 'department', 'name'], ''),
      budget,
      occupied,
      actual,
      used,
      available: round2(budget - used),
      rate: budget > 0 ? used / budget : 0,
      lineCount: Number(pick(item, ['lineCount', 'count'], 0)) || 0
    }
    return { ...row, alert: budgetAlert(row) }
  })
  const alerts = listOf(payload.alerts).map(item => ({
    modelId: pick(item, ['modelId'], ''),
    modelName: pick(item, ['modelName'], ''),
    versionId: pick(item, ['versionId'], ''),
    versionNo: pick(item, ['versionNo'], ''),
    lineId: pick(item, ['lineId', 'id'], ''),
    title: pick(item, ['title', 'name'], '预算预警'),
    detail: pick(item, ['detail', 'message'], ''),
    level: String(pick(item, ['level', 'alertLevel'], 'warning')).toLowerCase(),
    tone: pick(item, ['tone'], 'warn'),
    rate: Number(pick(item, ['rate', 'executionRate'], 0)) || 0,
    budget: num(pick(item, ['budget'], 0)),
    used: num(pick(item, ['used'], 0)),
    project: pick(item, ['project'], '')
  }))
  const summarySource = payload.summary || {}
  return {
    byDimension,
    alerts,
    summary: {
      budget: num(pick(summarySource, ['budget', 'totalBudget'], 0)),
      used: num(pick(summarySource, ['used', 'executed'], 0)),
      available: num(pick(summarySource, ['available', 'remaining'], 0)),
      rate: Number(pick(summarySource, ['rate', 'executionRate'], 0)) || 0,
      alertCount: Number(pick(summarySource, ['alertCount'], alerts.length)) || alerts.length,
      exceededCount: Number(pick(summarySource, ['exceededCount'], 0)) || 0,
      warningCount: Number(pick(summarySource, ['warningCount'], 0)) || 0
    }
  }
}

function toVersionSummary(version = {}, model = {}) {
  const totals = toTotals(version.totals || version)
  return {
    id: String(pick(version, ['id', 'versionId'], '')),
    no: pick(version, ['no', 'versionNo', 'code'], ''),
    name: pick(version, ['name', 'versionName'], ''),
    status: normalizeStatus(pick(version, ['status'], 'DRAFT')),
    isCurrent: pick(version, ['isCurrent', 'current'], false) === true,
    createdBy: pick(version, ['createdBy', 'creatorName'], ''),
    createdAt: pick(version, ['createdAt'], ''),
    submittedAt: pick(version, ['submittedAt'], ''),
    approvedBy: pick(version, ['approvedBy', 'approverName'], ''),
    approvedAt: pick(version, ['approvedAt'], ''),
    lockedAt: pick(version, ['lockedAt'], ''),
    rejectReason: pick(version, ['rejectReason'], ''),
    note: pick(version, ['note', 'remark'], ''),
    modelId: pick(version, ['modelId'], model.id || ''),
    modelCode: pick(version, ['modelCode'], model.code || ''),
    modelName: pick(version, ['modelName'], model.name || ''),
    year: Number(pick(version, ['year'], model.year || 0)) || 0,
    scope: pick(version, ['scope'], model.scope || ''),
    dimensionKeys: pick(version, ['dimensionKeys', 'dimensions'], model.dimensionKeys || []),
    totals,
    executionRate: totals.rate,
    alertCount: Number(pick(version, ['alertCount'], 0)) || 0
  }
}

export function toBudgetModel(payload = {}) {
  const model = payload.model || payload
  const versions = listOf(payload.versions || payload.items).map(item => toVersionSummary(item, model))
  return {
    model: {
      id: String(pick(model, ['id', 'modelId'], '')),
      code: pick(model, ['code', 'modelCode'], ''),
      name: pick(model, ['name', 'modelName'], ''),
      year: Number(pick(model, ['year', 'budgetYear'], 0)) || 0,
      scope: pick(model, ['scope', 'orgScope'], ''),
      owner: pick(model, ['owner', 'ownerName'], ''),
      status: normalizeStatus(pick(model, ['status'], 'ACTIVE'), 'ACTIVE'),
      dimensionKeys: pick(model, ['dimensionKeys', 'dimensions'], []),
      description: pick(model, ['description', 'remark'], ''),
      createdAt: pick(model, ['createdAt'], '')
    },
    versions,
    currentVersionId: String(pick(payload, ['currentVersionId'], versions.find(item => item.isCurrent)?.id || ''))
  }
}

export function toBudgetVersions(payload) {
  const rows = listOf(payload)
  return { items: rows.map(item => toVersionSummary(item)), total: Number(payload?.total) || rows.length }
}

export function toBudgetVersion(payload = {}) {
  const versionSource = payload.version || payload
  const modelSource = payload.model || {}
  const model = {
    id: String(pick(modelSource, ['id', 'modelId'], versionSource.modelId || '')),
    code: pick(modelSource, ['code', 'modelCode'], versionSource.modelCode || ''),
    name: pick(modelSource, ['name', 'modelName'], versionSource.modelName || ''),
    year: Number(pick(modelSource, ['year'], versionSource.year || 0)) || 0,
    scope: pick(modelSource, ['scope'], versionSource.scope || ''),
    owner: pick(modelSource, ['owner', 'ownerName'], ''),
    status: normalizeStatus(pick(modelSource, ['status'], 'ACTIVE'), 'ACTIVE'),
    dimensionKeys: pick(modelSource, ['dimensionKeys', 'dimensions'], versionSource.dimensionKeys || []),
    description: pick(modelSource, ['description'], '')
  }
  const lines = listOf(payload.lines || payload.items).map(toBudgetLine)
  const totals = toTotals(payload.totals || versionSource.totals, lines)
  const version = {
    ...toVersionSummary({ ...versionSource, totals }, model),
    totals,
    executionRate: totals.rate
  }
  const varianceSource = payload.variance || {}
  const variance = toBudgetVariance({
    ...varianceSource,
    summary: varianceSource.summary || {
      budget: totals.budget,
      used: totals.used,
      available: totals.available,
      rate: totals.rate,
      alertCount: (varianceSource.alerts || []).length
    }
  })
  return {
    version,
    model,
    lines,
    totals,
    variance,
    checks: toBudgetChecks(payload.checks || payload.checkResults),
    timeline: listOf(payload.timeline).map(item => ({
      at: pick(item, ['at', 'time', 'createdAt'], ''),
      title: pick(item, ['title', 'action'], ''),
      by: pick(item, ['by', 'actor', 'operator'], ''),
      note: pick(item, ['note', 'remark'], '')
    }))
  }
}

export function toBudgetModels(payload) {
  const rows = listOf(payload)
  const items = rows.map(item => {
    const totals = toTotals(item.totals || item)
    return {
      id: String(pick(item, ['id', 'modelId'], '')),
      code: pick(item, ['code', 'modelCode'], ''),
      name: pick(item, ['name', 'modelName'], ''),
      year: Number(pick(item, ['year', 'budgetYear'], 0)) || 0,
      scope: pick(item, ['scope', 'orgScope'], ''),
      owner: pick(item, ['owner', 'ownerName'], ''),
      status: normalizeStatus(pick(item, ['status'], 'ACTIVE'), 'ACTIVE'),
      versionCount: Number(pick(item, ['versionCount'], 0)) || 0,
      currentVersionId: pick(item, ['currentVersionId'], ''),
      currentVersionNo: pick(item, ['currentVersionNo'], ''),
      currentStatus: normalizeStatus(pick(item, ['currentStatus'], 'DRAFT')),
      totals
    }
  })
  const summarySource = payload?.summary || {}
  return {
    items,
    total: Number(payload?.total) || items.length,
    summary: {
      modelCount: Number(pick(summarySource, ['modelCount'], items.length)) || items.length,
      versionCount: Number(pick(summarySource, ['versionCount'], 0)) || 0,
      pendingApproval: Number(pick(summarySource, ['pendingApproval'], 0)) || 0,
      totalBudget: num(pick(summarySource, ['totalBudget'], items.reduce((sum, item) => sum + item.totals.budget, 0)))
    }
  }
}

export function toBudgetDashboard(payload = {}) {
  const kpisSource = payload.kpis || payload.summary || {}
  const totalBudget = num(pick(kpisSource, ['totalBudget', 'budget'], 0))
  const occupied = num(pick(kpisSource, ['occupied', 'occupiedAmount'], 0))
  const actual = num(pick(kpisSource, ['actual', 'actualAmount'], 0))
  const used = round2(occupied + actual)
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    year: Number(pick(payload, ['year'], 0)) || 0,
    currency: pick(payload, ['currency'], 'CNY'),
    kpis: {
      totalBudget,
      occupied,
      actual,
      available: num(pick(kpisSource, ['available'], totalBudget - used)),
      executionRate: Number(pick(kpisSource, ['executionRate', 'rate'], totalBudget > 0 ? used / totalBudget : 0)) || 0,
      warningCount: Number(pick(kpisSource, ['warningCount'], 0)) || 0,
      exceededCount: Number(pick(kpisSource, ['exceededCount'], 0)) || 0,
      pendingApproval: Number(pick(kpisSource, ['pendingApproval'], 0)) || 0,
      modelCount: Number(pick(kpisSource, ['modelCount'], 0)) || 0,
      versionCount: Number(pick(kpisSource, ['versionCount'], 0)) || 0
    },
    models: listOf(payload.models).map(item => ({
      id: pick(item, ['id', 'modelId'], ''),
      code: pick(item, ['code', 'modelCode'], ''),
      name: pick(item, ['name', 'modelName'], ''),
      year: Number(pick(item, ['year'], 0)) || 0,
      scope: pick(item, ['scope'], ''),
      owner: pick(item, ['owner', 'ownerName'], ''),
      status: normalizeStatus(pick(item, ['status'], 'ACTIVE'), 'ACTIVE'),
      currentVersionId: pick(item, ['currentVersionId'], ''),
      currentVersionNo: pick(item, ['currentVersionNo'], ''),
      currentStatus: normalizeStatus(pick(item, ['currentStatus'], 'DRAFT')),
      totals: toTotals(item.totals || item)
    })),
    alerts: toBudgetVariance({ alerts: payload.alerts }).alerts,
    checks: toBudgetChecks(payload.checks),
    trend: listOf(payload.trend).map(item => ({
      month: pick(item, ['month', 'period'], ''),
      budget: num(pick(item, ['budget'], 0)),
      actual: num(pick(item, ['actual', 'executed'], 0))
    }))
  }
}

export function toBudgetLinesRequest(body = {}) {
  const lines = Array.isArray(body.lines) ? body.lines : []
  return {
    lines: lines.map(line => ({
      templateId: line.templateId || line.id,
      id: line.id,
      budget: num(line.budget),
      memo: line.memo || null
    }))
  }
}
