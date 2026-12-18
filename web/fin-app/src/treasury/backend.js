// 资金与银企真实接口适配层：把 /api/fin/treasury/** 出参转换为组件视图模型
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

const ACCOUNT_STATUS = { OPEN: 'ACTIVE', NORMAL: 'ACTIVE', ACTIVE: 'ACTIVE', FROZEN: 'FROZEN', LOCKED: 'FROZEN', CLOSED: 'CLOSED' }
const PLAN_STATUS = { DRAFT: 'DRAFT', EDITING: 'DRAFT', SUBMITTED: 'SUBMITTED', PENDING: 'SUBMITTED', APPROVED: 'APPROVED' }
const INSTRUCTION_STATUS = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  SUBMITTED: 'PENDING',
  EXECUTED: 'EXECUTED',
  DONE: 'EXECUTED',
  FAILED: 'FAILED',
  REJECTED: 'FAILED'
}
const BILL_STATUS = {
  IN_STOCK: 'IN_STOCK',
  STOCK: 'IN_STOCK',
  DISCOUNTED: 'DISCOUNTED',
  ENDORSED: 'ENDORSED',
  MATURED: 'MATURED'
}

export function toTreasuryAccount(item = {}) {
  return {
    id: String(pick(item, ['id', 'accountId'], '')),
    no: pick(item, ['no', 'accountCode', 'code'], ''),
    name: pick(item, ['name', 'accountName', 'holderName'], ''),
    bank: pick(item, ['bank', 'bankName'], ''),
    branch: pick(item, ['branch', 'branchName', 'bankBranch'], ''),
    accountNo: pick(item, ['accountNo', 'accountNumber', 'bankAccountNo'], ''),
    type: upper(pick(item, ['type', 'accountType'], 'GENERAL')),
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    balance: num(pick(item, ['balance', 'amount', 'bookBalance'], 0)),
    available: num(pick(item, ['available', 'availableBalance'], 0)),
    frozen: num(pick(item, ['frozen', 'frozenAmount'], 0)),
    status: ACCOUNT_STATUS[upper(pick(item, ['status'], 'ACTIVE'))] || 'ACTIVE',
    isMain: pick(item, ['isMain', 'mainAccount', 'primary'], false) === true,
    entity: pick(item, ['entity', 'entityName', 'legalEntity'], ''),
    openedAt: pick(item, ['openedAt', 'openDate'], ''),
    lastSyncAt: pick(item, ['lastSyncAt', 'syncedAt'], '')
  }
}

export function toTreasuryAccounts(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTreasuryAccount),
    total: Number(payload?.total) || rows.length,
    summary: {
      active: Number(pick(payload?.summary, ['active'], 0)),
      frozen: Number(pick(payload?.summary, ['frozen'], 0)),
      balance: num(pick(payload?.summary, ['balance', 'totalBalance'], 0)),
      available: num(pick(payload?.summary, ['available', 'availableBalance'], 0))
    }
  }
}

export function toTreasuryPlan(item = {}) {
  const plannedInflow = num(pick(item, ['plannedInflow', 'planInflow'], 0))
  const plannedOutflow = num(pick(item, ['plannedOutflow', 'planOutflow'], 0))
  const actualInflow = num(pick(item, ['actualInflow', 'executedInflow'], 0))
  const actualOutflow = num(pick(item, ['actualOutflow', 'executedOutflow'], 0))
  return {
    id: String(pick(item, ['id', 'planId'], '')),
    no: pick(item, ['no', 'planNo', 'code'], ''),
    period: pick(item, ['period', 'periodNo', 'month'], ''),
    entity: pick(item, ['entity', 'entityName', 'legalEntity'], ''),
    category: upper(pick(item, ['category', 'planCategory', 'cashflowType'], 'OPERATING')),
    plannedInflow,
    plannedOutflow,
    actualInflow,
    actualOutflow,
    difference: num(pick(item, ['difference', 'variance'], (actualInflow - actualOutflow) - (plannedInflow - plannedOutflow))),
    status: PLAN_STATUS[upper(pick(item, ['status'], 'DRAFT'))] || 'DRAFT',
    owner: pick(item, ['owner', 'ownerName', 'createdByName'], ''),
    submittedAt: pick(item, ['submittedAt', 'submitTime'], '')
  }
}

export function toTreasuryPlans(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTreasuryPlan),
    total: Number(payload?.total) || rows.length,
    summary: {
      draft: Number(pick(payload?.summary, ['draft'], 0)),
      submitted: Number(pick(payload?.summary, ['submitted'], 0)),
      approved: Number(pick(payload?.summary, ['approved'], 0)),
      plannedInflow: num(pick(payload?.summary, ['plannedInflow'], 0)),
      plannedOutflow: num(pick(payload?.summary, ['plannedOutflow'], 0)),
      actualInflow: num(pick(payload?.summary, ['actualInflow'], 0)),
      actualOutflow: num(pick(payload?.summary, ['actualOutflow'], 0))
    }
  }
}

export function toTreasuryInstruction(item = {}) {
  return {
    id: String(pick(item, ['id', 'instructionId', 'paymentId'], '')),
    no: pick(item, ['no', 'instructionNo', 'paymentNo', 'code'], ''),
    type: upper(pick(item, ['type', 'direction', 'instructionType'], 'PAYMENT')) === 'RECEIPT' ? 'RECEIPT' : 'PAYMENT',
    counterparty: pick(item, ['counterparty', 'counterpartyName', 'payeeName', 'payerName'], ''),
    accountName: pick(item, ['accountName', 'payerName', 'holderName'], ''),
    accountNo: pick(item, ['accountNo', 'accountNumber'], ''),
    bank: pick(item, ['bank', 'bankName', 'accountBank'], ''),
    amount: num(pick(item, ['amount', 'instructionAmount'], 0)),
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    method: upper(pick(item, ['method', 'payMethod', 'channel'], 'WIRE')),
    plannedDate: pick(item, ['plannedDate', 'planDate', 'valueDate'], ''),
    status: INSTRUCTION_STATUS[upper(pick(item, ['status'], 'DRAFT'))] || 'DRAFT',
    executedAt: pick(item, ['executedAt', 'executeTime'], ''),
    bankRef: pick(item, ['bankRef', 'bankSerialNo', 'referenceNo'], ''),
    memo: pick(item, ['memo', 'remark', 'purpose'], ''),
    maker: pick(item, ['maker', 'createdByName'], ''),
    approver: pick(item, ['approver', 'approverName'], '')
  }
}

export function toTreasuryInstructions(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTreasuryInstruction),
    total: Number(payload?.total) || rows.length,
    summary: {
      pending: Number(pick(payload?.summary, ['pending'], 0)),
      executed: Number(pick(payload?.summary, ['executed'], 0)),
      failed: Number(pick(payload?.summary, ['failed'], 0)),
      pendingAmount: num(pick(payload?.summary, ['pendingAmount'], 0)),
      executedAmount: num(pick(payload?.summary, ['executedAmount'], 0))
    }
  }
}

export function toTreasuryInstructionCreate(body = {}) {
  return {
    type: body.type === 'RECEIPT' ? 'RECEIPT' : 'PAYMENT',
    counterparty: body.counterparty,
    accountName: body.accountName || null,
    accountNo: body.accountNo || null,
    bank: body.bank || null,
    amount: num(body.amount),
    currency: body.currency || 'CNY',
    method: body.method || 'WIRE',
    plannedDate: body.plannedDate || null,
    memo: body.memo || null,
    submit: body.submit === true
  }
}

export function toTreasuryPosition(item = {}) {
  return {
    id: String(pick(item, ['id', 'positionId'], pick(item, ['currency'], 'pos'))),
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    amount: num(pick(item, ['amount', 'balance'], 0)),
    available: num(pick(item, ['available', 'availableAmount'], 0)),
    frozen: num(pick(item, ['frozen', 'frozenAmount'], 0)),
    rate: Number(pick(item, ['rate', 'exchangeRate'], 1)) || 1,
    cnyAmount: num(pick(item, ['cnyAmount', 'baseAmount'], 0))
  }
}

export function toTreasuryPositions(payload) {
  const rows = listOf(payload?.items || payload)
  const positions = rows.map(toTreasuryPosition)
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    items: positions,
    entities: (listOf(payload?.entities) || []).map(item => ({
      id: String(pick(item, ['id'], pick(item, ['entity'], 'entity'))),
      entity: pick(item, ['entity', 'entityName'], ''),
      balance: num(pick(item, ['balance', 'amount'], 0)),
      share: Number(pick(item, ['share', 'ratio'], 0)) || 0
    })),
    forecast: Array.isArray(payload?.forecast) ? payload.forecast : [],
    total: Number(payload?.total) || positions.length,
    summary: {
      cnyAmount: num(pick(payload?.summary, ['cnyAmount', 'totalAmount'], 0)),
      available: num(pick(payload?.summary, ['available'], 0)),
      frozen: num(pick(payload?.summary, ['frozen'], 0))
    }
  }
}

export function toTreasuryBill(item = {}) {
  return {
    id: String(pick(item, ['id', 'billId'], '')),
    no: pick(item, ['no', 'billNo', 'code'], ''),
    type: upper(pick(item, ['type', 'billType'], 'BANK_ACCEPTANCE')),
    drawer: pick(item, ['drawer', 'drawerName', 'issuer'], ''),
    amount: num(pick(item, ['amount', 'faceAmount'], 0)),
    currency: upper(pick(item, ['currency', 'currencyCode'], 'CNY')),
    issueDate: pick(item, ['issueDate', 'issuedAt'], ''),
    dueDate: pick(item, ['dueDate', 'maturityDate'], ''),
    status: BILL_STATUS[upper(pick(item, ['status'], 'IN_STOCK'))] || 'IN_STOCK',
    bank: pick(item, ['bank', 'bankName'], ''),
    memo: pick(item, ['memo', 'remark'], ''),
    endorsedTo: pick(item, ['endorsedTo', 'endorsee'], ''),
    endorsedAt: pick(item, ['endorsedAt', 'endorseTime'], '')
  }
}

export function toTreasuryBills(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTreasuryBill),
    total: Number(payload?.total) || rows.length,
    summary: {
      inStock: Number(pick(payload?.summary, ['inStock'], 0)),
      discounted: Number(pick(payload?.summary, ['discounted'], 0)),
      endorsed: Number(pick(payload?.summary, ['endorsed'], 0)),
      matured: Number(pick(payload?.summary, ['matured'], 0)),
      inStockAmount: num(pick(payload?.summary, ['inStockAmount', 'stockAmount'], 0))
    }
  }
}

export function toTreasurySweep(payload = {}) {
  const groups = (payload?.groups || []).map(group => ({
    id: String(pick(group, ['id', 'groupId'], '')),
    name: pick(group, ['name', 'groupName'], ''),
    parentAccount: pick(group, ['parentAccount', 'parentAccountName'], ''),
    rule: pick(group, ['rule', 'sweepRule'], ''),
    threshold: num(pick(group, ['threshold', 'retainAmount'], 0)),
    balance: num(pick(group, ['balance', 'totalBalance'], 0)),
    children: (group.children || []).map(child => ({
      entity: pick(child, ['entity', 'entityName'], ''),
      account: pick(child, ['account', 'accountName'], ''),
      balance: num(pick(child, ['balance'], 0)),
      swept: num(pick(child, ['swept', 'sweptAmount'], 0))
    }))
  }))
  const items = (payload?.items || []).map(item => ({
    id: String(pick(item, ['id', 'recordId'], '')),
    date: pick(item, ['date', 'sweepDate'], ''),
    type: upper(pick(item, ['type', 'direction'], 'UP')) === 'DOWN' ? 'DOWN' : 'UP',
    from: pick(item, ['from', 'fromAccount'], ''),
    to: pick(item, ['to', 'toAccount'], ''),
    amount: num(pick(item, ['amount'], 0)),
    status: upper(pick(item, ['status'], 'SUCCESS'))
  }))
  return {
    asOfDate: pick(payload, ['asOfDate'], ''),
    groups,
    items,
    summary: {
      groups: Number(pick(payload?.summary, ['groups'], groups.length)),
      children: Number(pick(payload?.summary, ['children'], 0)),
      sweptAmount: num(pick(payload?.summary, ['sweptAmount'], 0)),
      failed: Number(pick(payload?.summary, ['failed'], 0))
    }
  }
}

export function toTreasuryDashboard({ accounts = [], positions = null, instructions = [], plans = [], dashboard = null } = {}) {
  const accountRows = (accounts || []).map(toTreasuryAccount)
  const positionView = positions ? toTreasuryPositions(positions) : { items: [], summary: {} }
  const instructionRows = (instructions || []).map(toTreasuryInstruction)
  const kpiSource = dashboard?.kpis || {}
  const forecast = Array.isArray(dashboard?.forecast) && dashboard.forecast.length
    ? dashboard.forecast
    : positionView.forecast
  const today = forecast[0] || { inflow: 0, outflow: 0 }
  return {
    asOfDate: pick(dashboard, ['asOfDate'], new Date().toISOString().slice(0, 10)),
    currentPeriod: pick(dashboard, ['currentPeriod'], ''),
    kpis: {
      totalBalance: num(pick(kpiSource, ['totalBalance'], positionView.summary?.cnyAmount))
        || round2(accountRows.reduce((sum, item) => sum + (item.currency === 'CNY' ? item.balance : 0), 0)),
      available: num(pick(kpiSource, ['available'], positionView.summary?.available)),
      frozen: num(pick(kpiSource, ['frozen'], positionView.summary?.frozen)),
      todayInflow: num(pick(kpiSource, ['todayInflow'], today.inflow)),
      todayOutflow: num(pick(kpiSource, ['todayOutflow'], today.outflow)),
      pendingInstructions: Number(pick(kpiSource, ['pendingInstructions'], 0))
        || instructionRows.filter(item => item.status === 'PENDING').length,
      failedInstructions: Number(pick(kpiSource, ['failedInstructions'], 0))
        || instructionRows.filter(item => item.status === 'FAILED').length,
      billBalance: num(pick(kpiSource, ['billBalance'], 0)),
      accountCount: Number(pick(kpiSource, ['accountCount'], accountRows.length))
    },
    accounts: Array.isArray(dashboard?.accounts) ? dashboard.accounts.map(toTreasuryAccount) : accountRows.slice(0, 5),
    forecast,
    positions: positionView.items.length ? positionView.items : (dashboard?.positions || []).map(toTreasuryPosition),
    alerts: Array.isArray(dashboard?.alerts) ? dashboard.alerts : [],
    plans: (plans || []).map(toTreasuryPlan)
  }
}
