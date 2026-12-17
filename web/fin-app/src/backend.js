// 真实接口适配层：把 ecosystem/contracts/openapi/fin.yaml 的出参转换为组件视图模型，
// 并把组件表单字段翻译为契约入参。mock 模式不经过本层（mock 数据已按视图模型构造）。
// 契约文件由后端维护；字段命名存在 camelCase / 业务同义字段两种可能，这里做容错映射。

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

function normalizeCategory(value) {
  const text = String(value || '').toUpperCase()
  const map = {
    ASSET: 'ASSET',
    ASSETS: 'ASSET',
    LIABILITY: 'LIABILITY',
    LIABILITIES: 'LIABILITY',
    EQUITY: 'EQUITY',
    OWNER_EQUITY: 'EQUITY',
    COST: 'COST',
    PROFIT_LOSS: 'PROFIT_LOSS',
    PL: 'PROFIT_LOSS',
    INCOME: 'PROFIT_LOSS',
    REVENUE: 'PROFIT_LOSS',
    EXPENSE: 'PROFIT_LOSS'
  }
  return map[text] || 'ASSET'
}

function normalizeDirection(value) {
  const text = String(value || '').toUpperCase()
  if (text === 'CREDIT' || text === 'C' || text === '贷') {
    return 'CREDIT'
  }
  return 'DEBIT'
}

export function toAccount(node = {}) {
  const children = node.children || node.subAccounts || node.childrenAccounts || []
  const auxiliary = pick(node, ['auxiliary', 'auxiliaryTypes', 'auxiliaryAccounting', 'auxiliaryItems'], [])
  const opening = num(pick(node, ['opening', 'openingBalance', 'beginningBalance'], 0))
  const debit = num(pick(node, ['debit', 'periodDebit', 'currentDebit', 'debitAmount'], 0))
  const credit = num(pick(node, ['credit', 'periodCredit', 'currentCredit', 'creditAmount'], 0))
  const direction = normalizeDirection(pick(node, ['direction', 'balanceDirection', 'dcFlag'], 'DEBIT'))
  const explicitClosing = pick(node, ['closing', 'closingBalance', 'endingBalance'])
  return {
    id: String(pick(node, ['id', 'accountId'], '')),
    code: String(pick(node, ['code', 'accountCode', 'no'], '')),
    name: pick(node, ['name', 'accountName'], ''),
    category: normalizeCategory(pick(node, ['category', 'accountType', 'type'], 'ASSET')),
    direction,
    auxiliary: Array.isArray(auxiliary) ? auxiliary : [],
    remark: pick(node, ['remark', 'description', 'note'], ''),
    status: pick(node, ['status'], 'ACTIVE'),
    parentId: pick(node, ['parentId', 'parentAccountId'], ''),
    level: Number(pick(node, ['level'], 1)) || 1,
    isLeaf: children.length === 0,
    opening,
    debit,
    credit,
    closing: explicitClosing !== undefined
      ? num(explicitClosing)
      : round2(direction === 'DEBIT' ? opening + debit - credit : opening + credit - debit),
    children: children.map(toAccount)
  }
}

export function toAccountTree(payload) {
  const rawRoots = payload?.roots || payload?.tree || payload?.items || payload
  if (Array.isArray(rawRoots) && rawRoots.length) {
    return {
      period: payload?.period || '',
      roots: rawRoots.map(toAccount),
      items: listOf(payload).map(toAccount),
      totals: payload?.totals || null
    }
  }
  const roots = listOf(payload).map(toAccount)
  return { period: payload?.period || '', roots, items: roots, totals: payload?.totals || null }
}

export function toAccountList(payload) {
  return { items: listOf(payload).map(toAccount), total: Number(payload?.total) || listOf(payload).length }
}

export function toVoucher(voucher = {}) {
  const lines = listOf({ items: voucher.lines || voucher.entries || voucher.details || [] }).map((line, index) => ({
    id: String(pick(line, ['id', 'lineId'], `line_${index}`)),
    summary: pick(line, ['summary', 'digest', 'description'], ''),
    accountId: String(pick(line, ['accountId', 'account_id'], '')),
    accountCode: String(pick(line, ['accountCode', 'code', 'accountNo'], '')),
    accountName: pick(line, ['accountName', 'name'], ''),
    direction: normalizeDirection(pick(line, ['direction', 'balanceDirection'], 'DEBIT')),
    debit: num(pick(line, ['debit', 'debitAmount'], 0)),
    credit: num(pick(line, ['credit', 'creditAmount'], 0)),
    auxiliary: pick(line, ['auxiliary', 'auxiliaryItems', 'assist'], {})
  }))
  const debitTotal = round2(lines.reduce((sum, line) => sum + line.debit, 0))
  const creditTotal = round2(lines.reduce((sum, line) => sum + line.credit, 0))
  const attachments = pick(voucher, ['attachments', 'attachmentList'], [])
  return {
    id: String(pick(voucher, ['id', 'voucherId'], '')),
    no: pick(voucher, ['no', 'voucherNo', 'number'], ''),
    period: pick(voucher, ['period', 'periodId'], ''),
    date: pick(voucher, ['date', 'voucherDate', 'bizDate'], ''),
    type: pick(voucher, ['type', 'voucherType', 'word'], '记'),
    status: pick(voucher, ['status'], 'DRAFT'),
    summary: pick(voucher, ['summary', 'remark', 'description'], ''),
    createdBy: pick(voucher, ['createdBy', 'creatorName', 'createdByName'], ''),
    createdAt: pick(voucher, ['createdAt', 'createTime'], ''),
    reviewedBy: pick(voucher, ['reviewedBy', 'reviewerName'], ''),
    reviewedAt: pick(voucher, ['reviewedAt', 'reviewTime'], ''),
    postedBy: pick(voucher, ['postedBy', 'posterName'], ''),
    postedAt: pick(voucher, ['postedAt', 'postTime'], ''),
    reversedBy: pick(voucher, ['reversedBy'], ''),
    reversedAt: pick(voucher, ['reversedAt'], ''),
    reversalOf: pick(voucher, ['reversalOf', 'reversalVoucherId'], ''),
    attachments: Array.isArray(attachments) ? attachments : [],
    lines,
    debitTotal: num(pick(voucher, ['debitTotal', 'totalDebit'], debitTotal)),
    creditTotal: num(pick(voucher, ['creditTotal', 'totalCredit'], creditTotal)),
    balanced: num(pick(voucher, ['debitTotal', 'totalDebit'], debitTotal)) === num(pick(voucher, ['creditTotal', 'totalCredit'], creditTotal))
  }
}

export function toVoucherPage(payload) {
  return {
    items: listOf(payload).map(toVoucher),
    total: Number(payload?.total) || 0,
    page: Number(payload?.page) || 1,
    size: Number(payload?.size) || 20
  }
}

export function toVoucherRequest(body = {}) {
  return {
    period: body.period,
    date: body.date,
    type: body.type || '记',
    summary: (body.summary || '').trim(),
    attachments: body.attachments || [],
    lines: (body.lines || []).map(line => ({
      summary: (line.summary || '').trim(),
      accountId: line.accountId || null,
      accountCode: line.accountCode || null,
      debit: num(line.debit),
      credit: num(line.credit),
      auxiliary: line.auxiliary || {}
    }))
  }
}

export function toAccountRequest(body = {}) {
  return {
    code: (body.code || '').trim(),
    name: (body.name || '').trim(),
    category: body.category,
    direction: body.direction,
    parentId: body.parentId || null,
    auxiliary: body.auxiliary || [],
    remark: body.remark || ''
  }
}

export function toAccountUpdate(body = {}) {
  return {
    name: (body.name || '').trim(),
    status: body.status || 'ACTIVE',
    auxiliary: body.auxiliary || [],
    remark: body.remark || ''
  }
}

export function toPeriod(period = {}) {
  return {
    id: String(pick(period, ['id', 'period', 'periodId', 'code'], '')),
    name: pick(period, ['name', 'periodName', 'label'], ''),
    status: pick(period, ['status'], 'OPEN'),
    startDate: pick(period, ['startDate', 'beginDate'], ''),
    endDate: pick(period, ['endDate'], ''),
    closedBy: pick(period, ['closedBy', 'closerName'], ''),
    closedAt: pick(period, ['closedAt', 'closeTime'], ''),
    voucherCount: Number(pick(period, ['voucherCount'], 0)) || 0,
    pendingCount: Number(pick(period, ['pendingCount', 'unreviewedCount'], 0)) || 0,
    draftCount: Number(pick(period, ['draftCount'], 0)) || 0,
    debitTotal: num(pick(period, ['debitTotal', 'totalDebit', 'periodDebit'], 0)),
    creditTotal: num(pick(period, ['creditTotal', 'totalCredit', 'periodCredit'], 0)),
    balanced: pick(period, ['balanced', 'trialBalanced'], true) !== false
  }
}

export function toPeriods(payload) {
  return { items: listOf(payload).map(toPeriod) }
}

export function toMetaOptions(payload, periods = []) {
  return {
    categories: payload?.categories || [],
    directions: payload?.directions || [],
    auxiliaryTypes: payload?.auxiliaryTypes || [],
    voucherStatuses: payload?.voucherStatuses || [],
    periods: payload?.periods ? toPeriods(payload.periods).items : periods,
    accounts: (payload?.accounts || []).map(item => ({
      id: String(pick(item, ['id', 'accountId'], '')),
      code: String(pick(item, ['code', 'accountCode'], '')),
      name: pick(item, ['name', 'accountName'], ''),
      direction: normalizeDirection(pick(item, ['direction', 'balanceDirection'], 'DEBIT')),
      category: normalizeCategory(pick(item, ['category', 'accountType'], 'ASSET')),
      auxiliary: pick(item, ['auxiliary', 'auxiliaryTypes'], [])
    }))
  }
}

function reportRows(rows = []) {
  return listOf({ items: rows }).map(row => ({
    kind: row.kind || (row.total ? 'total' : (row.subtotal ? 'subtotal' : 'row')),
    name: pick(row, ['name', 'label', 'item', 'itemName'], ''),
    closing: num(pick(row, ['closing', 'endingBalance', 'endAmount', 'amount'], 0)),
    opening: num(pick(row, ['opening', 'beginningBalance', 'beginAmount'], 0)),
    current: num(pick(row, ['current', 'currentAmount', 'periodAmount', 'amount'], 0)),
    year: num(pick(row, ['year', 'yearAmount', 'annualAmount', 'ytdAmount'], 0)),
    indent: Number(pick(row, ['indent', 'level'], 0)) || 0
  }))
}

function sectionRows(section) {
  if (!section) {
    return []
  }
  if (Array.isArray(section)) {
    return reportRows(section)
  }
  return reportRows(section.items || section.rows || section.lines)
}

export function toBalanceSheet(payload = {}) {
  const assets = sectionRows(payload.assets || payload.asset)
  const liabilities = sectionRows(payload.liabilities || payload.liability)
  const equity = sectionRows(payload.equity || payload.ownerEquity)
  const totals = payload.totals || {}
  return {
    period: payload.period || '',
    currency: payload.currency || 'CNY',
    assets,
    liabilities,
    equity,
    totals: {
      assets: {
        closing: num(totals.assets?.closing ?? payload.assetTotal ?? payload.totalAssets),
        opening: num(totals.assets?.opening ?? payload.assetOpeningTotal)
      },
      liabilities: {
        closing: num(totals.liabilities?.closing ?? payload.liabilityTotal ?? payload.totalLiabilities),
        opening: num(totals.liabilities?.opening ?? payload.liabilityOpeningTotal)
      },
      equity: {
        closing: num(totals.equity?.closing ?? payload.equityTotal ?? payload.totalEquity),
        opening: num(totals.equity?.opening ?? payload.equityOpeningTotal)
      },
      liabilitiesAndEquity: {
        closing: num(totals.liabilitiesAndEquity?.closing ?? payload.totalLiabilitiesAndEquity),
        opening: num(totals.liabilitiesAndEquity?.opening ?? payload.liabilityAndEquityOpeningTotal)
      }
    },
    balanced: payload.balanced !== false
  }
}

export function toIncomeStatement(payload = {}) {
  const rows = reportRows(payload.rows || payload.items || payload.lines)
  const last = rows[rows.length - 1] || {}
  return {
    period: payload.period || '',
    rows,
    totals: {
      current: num(payload.totals?.current ?? payload.currentNetProfit ?? last.current),
      year: num(payload.totals?.year ?? payload.yearNetProfit ?? last.year)
    }
  }
}

export function toCashFlow(payload = {}) {
  const rows = reportRows(payload.rows || payload.items || payload.lines)
  const total = rows.find(row => row.kind === 'total')
  return {
    period: payload.period || '',
    rows,
    totals: {
      netIncrease: num(payload.totals?.netIncrease ?? total?.current),
      closing: num(payload.totals?.closing ?? payload.closingCash)
    },
    balanced: payload.balanced !== false
  }
}

export function toLedger(payload = {}) {
  const rows = listOf(payload).map(row => ({
    accountId: String(pick(row, ['accountId'], '')),
    accountCode: String(pick(row, ['accountCode', 'code'], '')),
    accountName: pick(row, ['accountName', 'name'], ''),
    direction: normalizeDirection(pick(row, ['direction', 'balanceDirection'], 'DEBIT')),
    openingDebit: num(pick(row, ['openingDebit', 'beginDebit'], 0)),
    openingCredit: num(pick(row, ['openingCredit', 'beginCredit'], 0)),
    periodDebit: num(pick(row, ['periodDebit', 'debit'], 0)),
    periodCredit: num(pick(row, ['periodCredit', 'credit'], 0)),
    closingDebit: num(pick(row, ['closingDebit', 'endDebit'], 0)),
    closingCredit: num(pick(row, ['closingCredit', 'endCredit'], 0))
  }))
  const totals = rows.reduce(
    (acc, row) => ({
      openingDebit: round2(acc.openingDebit + row.openingDebit),
      openingCredit: round2(acc.openingCredit + row.openingCredit),
      periodDebit: round2(acc.periodDebit + row.periodDebit),
      periodCredit: round2(acc.periodCredit + row.periodCredit),
      closingDebit: round2(acc.closingDebit + row.closingDebit),
      closingCredit: round2(acc.closingCredit + row.closingCredit)
    }),
    { openingDebit: 0, openingCredit: 0, periodDebit: 0, periodCredit: 0, closingDebit: 0, closingCredit: 0 }
  )
  return {
    period: payload.period || '',
    periodName: payload.periodName || payload.period || '',
    rows,
    totals,
    balanced: payload.balanced !== false && totals.periodDebit === totals.periodCredit
  }
}

export function toJournal(payload = {}) {
  const rows = listOf(payload).map(row => ({
    date: pick(row, ['date', 'voucherDate'], ''),
    voucherId: pick(row, ['voucherId'], ''),
    voucherNo: pick(row, ['voucherNo', 'no'], ''),
    summary: pick(row, ['summary', 'digest'], ''),
    debit: num(pick(row, ['debit', 'debitAmount'], 0)),
    credit: num(pick(row, ['credit', 'creditAmount'], 0)),
    balance: num(pick(row, ['balance'], 0))
  }))
  return {
    period: payload.period || '',
    account: {
      code: pick(payload.account, ['code', 'accountCode'], ''),
      name: pick(payload.account, ['name', 'accountName'], ''),
      direction: normalizeDirection(pick(payload.account, ['direction'], 'DEBIT'))
    },
    opening: num(payload.opening ?? payload.openingBalance),
    rows,
    totals: {
      debit: round2(rows.reduce((sum, row) => sum + row.debit, 0)),
      credit: round2(rows.reduce((sum, row) => sum + row.credit, 0)),
      balance: num(payload.closingBalance ?? payload.totals?.balance)
    }
  }
}
