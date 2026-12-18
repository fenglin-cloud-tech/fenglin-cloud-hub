// 集团合并真实接口适配层：把 /api/fin/consolidation/** 出参转换为组件视图模型
// 后端契约并行扩展中：字段命名差异集中在此，未就绪字段按 REST 约定兜底，联调时仅收敛本文件。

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

function upper(value, fallback = '') {
  return String(value || fallback).toUpperCase()
}

function num(value) {
  return round2(Number(value) || 0)
}

const ENTITY_METHOD = {
  FULL: 'FULL',
  CONSOLIDATION: 'FULL',
  EQUITY: 'EQUITY',
  COST: 'COST'
}

const INTERCOMPANY_STATUS = {
  MATCHED: 'MATCHED',
  MATCH: 'MATCHED',
  CONFIRMED: 'MATCHED',
  DIFF: 'DIFF',
  DIFFERENCE: 'DIFF',
  UNMATCHED: 'UNMATCHED',
  PENDING: 'UNMATCHED',
  DRAFT: 'UNMATCHED'
}

const ELIMINATION_STATUS = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  APPROVED: 'POSTED',
  REVERSED: 'REVERSED'
}

export function toConsolidationEntity(item = {}) {
  const ownership = Number(pick(item, ['ownership', 'holdingRatio', 'shareRatio'], 0))
  return {
    id: String(pick(item, ['id', 'entityId'], '')),
    name: pick(item, ['name', 'entityName', 'legalName'], ''),
    shortName: pick(item, ['shortName', 'alias', 'abbr'], pick(item, ['name'], '')),
    code: pick(item, ['code', 'entityCode'], ''),
    parentId: pick(item, ['parentId', 'parentEntityId'], null),
    level: Number(pick(item, ['level', 'depth'], 0)) || 0,
    directHolding: Number(pick(item, ['directHolding', 'directRatio'], ownership)) || ownership,
    indirectHolding: Number(pick(item, ['indirectHolding', 'indirectRatio'], 0)) || 0,
    ownership: ownership > 1 ? ownership / 100 : ownership,
    method: ENTITY_METHOD[upper(pick(item, ['method', 'consolidationMethod'], 'FULL'))] || 'FULL',
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    status: upper(pick(item, ['status'], 'ACTIVE')),
    minority: Number(pick(item, ['minority', 'minorityRatio'], 0)) || 0,
    registeredCapital: num(pick(item, ['registeredCapital', 'capital'], 0))
  }
}

export function toConsolidationStructure(payload = {}) {
  const entities = listOf(payload?.entities || payload).map(toConsolidationEntity)
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    period: pick(payload, ['period', 'periodNo'], ''),
    group: {
      id: String(pick(payload?.group, ['id'], '')),
      name: pick(payload?.group, ['name', 'groupName'], ''),
      code: pick(payload?.group, ['code', 'groupCode'], ''),
      reportingCurrency: upper(pick(payload?.group, ['reportingCurrency', 'currency'], 'CNY')),
      consolidationLevel: Number(pick(payload?.group, ['consolidationLevel', 'level'], 0)) || 0,
      auditor: pick(payload?.group, ['auditor', 'auditFirm'], ''),
      period: pick(payload?.group, ['period'], pick(payload, ['period'], ''))
    },
    entities,
    summary: {
      total: Number(pick(payload?.summary, ['total'], entities.length)),
      consolidated: Number(pick(payload?.summary, ['consolidated'], 0))
        || entities.filter(item => item.method === 'FULL').length,
      equityMethod: Number(pick(payload?.summary, ['equityMethod'], 0))
        || entities.filter(item => item.method === 'EQUITY').length,
      costMethod: Number(pick(payload?.summary, ['costMethod'], 0))
        || entities.filter(item => item.method === 'COST').length,
      minority: Number(pick(payload?.summary, ['minority'], 0)),
      registeredCapital: num(pick(payload?.summary, ['registeredCapital'], 0))
    }
  }
}

export function toIntercompanyTransaction(item = {}) {
  const amount = num(pick(item, ['amount', 'transactionAmount'], 0))
  const matchedAmount = num(pick(item, ['matchedAmount', 'confirmedAmount'], 0))
  return {
    id: String(pick(item, ['id', 'transactionId'], '')),
    no: pick(item, ['no', 'transactionNo', 'code'], ''),
    period: pick(item, ['period', 'periodNo'], ''),
    seller: pick(item, ['seller', 'sellerName', 'fromEntity'], ''),
    buyer: pick(item, ['buyer', 'buyerName', 'toEntity'], ''),
    type: upper(pick(item, ['type', 'transactionType'], 'SALE')),
    amount,
    matchedAmount,
    difference: num(pick(item, ['difference', 'diffAmount'], amount - matchedAmount)),
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    status: INTERCOMPANY_STATUS[upper(pick(item, ['status'], 'UNMATCHED'))] || 'UNMATCHED',
    invoiceNo: pick(item, ['invoiceNo', 'invoiceCode'], ''),
    matchedAt: pick(item, ['matchedAt', 'matchTime'], ''),
    memo: pick(item, ['memo', 'remark'], '')
  }
}

export function toIntercompanyTransactions(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toIntercompanyTransaction),
    total: Number(payload?.total) || rows.length,
    summary: {
      total: Number(pick(payload?.summary, ['total'], rows.length)),
      matched: Number(pick(payload?.summary, ['matched'], 0)),
      diff: Number(pick(payload?.summary, ['diff'], 0)),
      unmatched: Number(pick(payload?.summary, ['unmatched'], 0)),
      amount: num(pick(payload?.summary, ['amount', 'totalAmount'], 0)),
      difference: num(pick(payload?.summary, ['difference'], 0))
    }
  }
}

export function toEliminationEntry(item = {}) {
  return {
    id: String(pick(item, ['id', 'entryId'], '')),
    no: pick(item, ['no', 'entryNo', 'code'], ''),
    period: pick(item, ['period', 'periodNo'], ''),
    type: upper(pick(item, ['type', 'eliminationType'], 'INTERCOMPANY_AR_AP')),
    debitAccount: pick(item, ['debitAccount', 'debitAccountName'], ''),
    creditAccount: pick(item, ['creditAccount', 'creditAccountName'], ''),
    amount: num(pick(item, ['amount', 'eliminationAmount'], 0)),
    entity: pick(item, ['entity', 'entityScope'], ''),
    status: ELIMINATION_STATUS[upper(pick(item, ['status'], 'DRAFT'))] || 'DRAFT',
    auto: pick(item, ['auto', 'automatic'], false) === true,
    createdBy: pick(item, ['createdBy', 'creator', 'createdByName'], ''),
    createdAt: pick(item, ['createdAt', 'createTime'], ''),
    postedAt: pick(item, ['postedAt', 'postTime'], ''),
    memo: pick(item, ['memo', 'remark'], '')
  }
}

export function toEliminationEntries(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toEliminationEntry),
    total: Number(payload?.total) || rows.length,
    summary: {
      draft: Number(pick(payload?.summary, ['draft'], 0)),
      posted: Number(pick(payload?.summary, ['posted'], 0)),
      reversed: Number(pick(payload?.summary, ['reversed'], 0)),
      amount: num(pick(payload?.summary, ['amount', 'totalAmount'], 0))
    }
  }
}

export function toEliminationCreate(body = {}) {
  return {
    type: body.type,
    debitAccount: body.debitAccount || null,
    creditAccount: body.creditAccount || null,
    amount: num(body.amount),
    entity: body.entity || null,
    period: body.period || null,
    memo: body.memo || null
  }
}

export function toConsolidatedStatements(payload = {}) {
  const statements = (payload?.statements || []).map(statement => ({
    key: pick(statement, ['key', 'code'], ''),
    label: pick(statement, ['label', 'name'], ''),
    unit: pick(statement, ['unit'], '元'),
    rows: (statement.rows || []).map(row => {
      const amount = num(pick(row, ['amount', 'consolidatedAmount', 'beforeElimination'], 0))
      const elimination = num(pick(row, ['elimination', 'eliminationAmount'], 0))
      return {
        label: pick(row, ['label', 'item', 'name'], ''),
        amount,
        elimination,
        net: num(pick(row, ['net', 'finalAmount'], amount - elimination)),
        level: Number(pick(row, ['level'], 1)) || 1,
        group: pick(row, ['group'], false) === true,
        total: pick(row, ['total'], false) === true
      }
    }),
    check: {
      balanced: pick(statement?.check, ['balanced'], true) !== false,
      difference: num(pick(statement?.check, ['difference'], 0))
    }
  }))
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    period: pick(payload, ['period', 'periodNo'], ''),
    standard: upper(pick(payload, ['standard'], 'CAS')),
    standards: payload?.standards || ['CAS', 'IFRS', 'MGMT'],
    statements
  }
}

export function toConsolidationDisclosure(payload = {}) {
  return {
    period: pick(payload, ['period', 'periodNo'], ''),
    scope: upper(pick(payload, ['scope', 'standard'], 'CAS')),
    asOfDate: pick(payload, ['asOfDate'], ''),
    items: (payload?.items || []).map(item => ({
      id: String(pick(item, ['id', 'metricCode'], '')),
      metric: pick(item, ['metric', 'name', 'item'], ''),
      cas: num(pick(item, ['cas', 'casAmount'], 0)),
      ifrs: num(pick(item, ['ifrs', 'ifrsAmount'], 0)),
      mgmt: num(pick(item, ['mgmt', 'managementAmount'], 0)),
      note: pick(item, ['note', 'remark'], '')
    })),
    segments: (payload?.segments || []).map(item => ({
      id: String(pick(item, ['id', 'segmentId'], '')),
      name: pick(item, ['name', 'segmentName'], ''),
      revenue: num(pick(item, ['revenue'], 0)),
      profit: num(pick(item, ['profit', 'netProfit'], 0)),
      assets: num(pick(item, ['assets', 'totalAssets'], 0)),
      share: Number(pick(item, ['share', 'ratio'], 0)) || 0
    })),
    summary: {
      revenue: num(pick(payload?.summary, ['revenue'], 0)),
      netProfit: num(pick(payload?.summary, ['netProfit'], 0)),
      assets: num(pick(payload?.summary, ['assets'], 0)),
      segments: Number(pick(payload?.summary, ['segments'], 0))
    }
  }
}
