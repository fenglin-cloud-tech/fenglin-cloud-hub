// 真实接口适配层：/api/mom/** 响应 → 微应用视图模型
// 后端契约 mom.yaml 由后端并行产出，尚未并入仓库；本文件按 REST 约定集中实现，
// 集成时仅需在此收敛字段名、枚举与嵌套结构，组件不感知后端差异。

function pick(source, keys, fallback = undefined) {
  for (const key of keys) {
    if (source && source[key] !== undefined && source[key] !== null && source[key] !== '') {
      return source[key]
    }
  }
  return fallback
}

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function listOf(payload, keys = ['items', 'records', 'list', 'content', 'data']) {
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

function mapEnum(table, value, fallback = '') {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  return table[String(value).toUpperCase()] || String(value)
}

function mapItems(payload, mapper) {
  return listOf(payload).map(mapper)
}

function ratio(value) {
  const number = num(value)
  if (!number) {
    return 0
  }
  return number > 1 ? number / 100 : number
}

function percentValue(value) {
  const number = num(value)
  return number > 0 && number <= 1 ? number * 100 : number
}

// ---------------------------------------------------------------- 枚举映射
const BOM_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  RELEASED: 'RELEASED',
  ACTIVE: 'RELEASED',
  INACTIVE: 'INACTIVE',
  OBSOLETE: 'INACTIVE',
  DISABLED: 'INACTIVE'
}

const ECN_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'PENDING',
  PENDING: 'PENDING',
  IN_REVIEW: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
}

const MPS_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  CONFIRMED: 'CONFIRMED',
  RELEASED: 'CONFIRMED',
  CLOSED: 'CLOSED'
}

const WORK_ORDER_STATUS_TO_VIEW = {
  CREATED: 'PLANNED',
  PLANNED: 'PLANNED',
  RELEASED: 'RELEASED',
  IN_PROGRESS: 'IN_PROGRESS',
  RUNNING: 'IN_PROGRESS',
  DONE: 'DONE',
  FINISHED: 'DONE',
  CLOSED: 'DONE'
}

const MRP_PARAM_KEY = {
  demandDate: ['demandDate', 'requiredDate', 'demandFrom'],
  horizonDays: ['horizonDays', 'planHorizonDays', 'horizon'],
  lotPolicy: ['lotPolicy', 'lotSizingRule', 'lotRule'],
  includeInventory: ['includeInventory', 'considerInventory', 'netChange'],
  safetyStockMode: ['safetyStockMode', 'safetyStockPolicy'],
  planScope: ['planScope', 'mpsScope']
}

// ---------------------------------------------------------------- BOM
export function toBomLine(raw = {}, depth = 1) {
  const children = pick(raw, ['children', 'components', 'items', 'lines'], [])
  return {
    id: text(pick(raw, ['id', 'lineId', 'componentId'], `line_${raw.seq || ''}_${raw.materialCode || ''}`)),
    seq: text(pick(raw, ['seq', 'sequence', 'lineNo'], '')),
    depth,
    materialCode: text(pick(raw, ['materialCode', 'componentCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'componentName', 'itemName'])),
    spec: text(pick(raw, ['spec', 'specification', 'model'])),
    unit: text(pick(raw, ['unit', 'uom'], 'PCS')),
    qty: num(pick(raw, ['qty', 'quantity', 'usageQty'], 0)),
    scrapRate: percentValue(pick(raw, ['scrapRate', 'lossRate', 'scrapPercent'], 0)),
    substitutes: mapItems(pick(raw, ['substitutes', 'substituteMaterials', 'alternatives'], []), item => ({
      materialCode: text(pick(item, ['materialCode', 'componentCode', 'itemCode'])),
      materialName: text(pick(item, ['materialName', 'componentName', 'itemName'])),
      priority: num(pick(item, ['priority', 'rank'], 1)),
      ratio: num(pick(item, ['ratio', 'substituteRatio'], 100)),
      remark: text(pick(item, ['remark', 'note', 'reason'], ''))
    })),
    children: Array.isArray(children) ? children.map(item => toBomLine(item, depth + 1)) : []
  }
}

function flattenLines(lines = []) {
  const rows = []
  lines.forEach(item => {
    rows.push(item)
    if (item.children?.length) {
      rows.push(...flattenLines(item.children))
    }
  })
  return rows
}

export function toBom(raw = {}) {
  const lines = mapItems(pick(raw, ['lines', 'items', 'components', 'bomLines'], []), item => toBomLine(item, 1))
  const flat = flattenLines(lines)
  const route = pick(raw, ['route', 'routing'], null)
  return {
    id: text(pick(raw, ['id', 'bomId'], '')),
    bomNo: text(pick(raw, ['bomNo', 'no', 'code', 'bomCode'])),
    name: text(pick(raw, ['name', 'bomName', 'title'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'productName', 'itemName'])),
    spec: text(pick(raw, ['spec', 'specification', 'model'])),
    unit: text(pick(raw, ['unit', 'uom'], '台')),
    version: text(pick(raw, ['version', 'revision'], 'V1.0')),
    status: mapEnum(BOM_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    effectDate: text(pick(raw, ['effectDate', 'effectiveDate', 'effectiveFrom'])).slice(0, 10),
    expiryDate: text(pick(raw, ['expiryDate', 'effectiveTo', 'invalidDate'])).slice(0, 10),
    plant: text(pick(raw, ['plant', 'plantName', 'factory'], '')),
    owner: text(pick(raw, ['owner', 'ownerName', 'createdBy'], '')),
    scrapRate: percentValue(pick(raw, ['scrapRate', 'lossRate'], 0)),
    yieldRate: percentValue(pick(raw, ['yieldRate', 'yield'], 0)),
    description: text(pick(raw, ['description', 'remark', 'note'], '')),
    lineCount: num(pick(raw, ['lineCount', 'componentCount'], flat.length)),
    levelCount: num(pick(raw, ['levelCount', 'maxLevel'], flat.reduce((max, item) => Math.max(max, item.depth), 0))),
    substituteCount: num(pick(raw, ['substituteCount'], flat.reduce((total, item) => total + item.substitutes.length, 0))),
    lines,
    versions: mapItems(pick(raw, ['versions', 'revisions', 'versionHistory'], []), item => ({
      version: text(pick(item, ['version', 'revision'])),
      status: mapEnum(BOM_STATUS_TO_VIEW, pick(item, ['status', 'state']), 'DRAFT'),
      effectDate: text(pick(item, ['effectDate', 'effectiveDate', 'effectiveFrom'])).slice(0, 10),
      releasedBy: text(pick(item, ['releasedBy', 'publisher', 'approvedBy'], '')),
      changeNo: text(pick(item, ['changeNo', 'ecnNo', 'changeOrderNo'], '')),
      note: text(pick(item, ['note', 'remark', 'description'], ''))
    })),
    route: route
      ? {
        id: text(pick(route, ['id', 'routeId'], '')),
        code: text(pick(route, ['code', 'routeNo', 'no'])),
        name: text(pick(route, ['name', 'routeName'], '')),
        version: text(pick(route, ['version', 'revision'], '')),
        status: mapEnum(BOM_STATUS_TO_VIEW, pick(route, ['status', 'state']), 'DRAFT'),
        effectDate: text(pick(route, ['effectDate', 'effectiveDate'])).slice(0, 10),
        owner: text(pick(route, ['owner', 'ownerName'], '')),
        operationCount: num(pick(route, ['operationCount'], pick(route, ['operations', 'steps'], []).length))
      }
      : null,
    ecns: mapItems(pick(raw, ['ecns', 'changes', 'ecnList'], []), toEcn)
  }
}

export function toBomPage(payload) {
  const items = mapItems(payload, toBom)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      released: num(pick(summary, ['released', 'releasedCount'], items.filter(item => item.status === 'RELEASED').length)),
      draft: num(pick(summary, ['draft', 'draftCount'], items.filter(item => item.status === 'DRAFT').length)),
      inactive: num(pick(summary, ['inactive', 'inactiveCount'], items.filter(item => item.status === 'INACTIVE').length)),
      substituteCount: num(pick(summary, ['substituteCount'], items.reduce((total, item) => total + item.substituteCount, 0))),
      levelCount: num(pick(summary, ['levelCount'], items.reduce((max, item) => Math.max(max, item.levelCount), 0))),
      avgScrapRate: num(pick(summary, ['avgScrapRate'], 0))
    }
  }
}

// ---------------------------------------------------------------- 工艺路线
export function toRouting(raw = {}) {
  const operations = mapItems(pick(raw, ['operations', 'steps', 'processes'], []), (item, index) => ({
    id: text(pick(item, ['id', 'operationId'], `op_${index + 1}`)),
    seq: text(pick(item, ['seq', 'sequence', 'operationNo'], String((index + 1) * 10))),
    name: text(pick(item, ['name', 'operationName', 'processName'])),
    workCenter: text(pick(item, ['workCenter', 'workCenterCode', 'centerCode'])),
    workCenterName: text(pick(item, ['workCenterName', 'centerName'], pick(item, ['workCenter', 'workCenterCode'], ''))),
    setupMinutes: num(pick(item, ['setupMinutes', 'setupTime', 'prepareMinutes'], 0)),
    runMinutes: num(pick(item, ['runMinutes', 'cycleTime', 'runTime'], 0)),
    queueMinutes: num(pick(item, ['queueMinutes', 'queueTime', 'waitMinutes'], 0)),
    description: text(pick(item, ['description', 'remark', 'note'], '')),
    parameters: normalizeParameters(pick(item, ['parameters', 'params', 'processParameters'], []))
  }))
  return {
    id: text(pick(raw, ['id', 'routeId'], '')),
    bomId: text(pick(raw, ['bomId', 'productBomId'], '')),
    code: text(pick(raw, ['code', 'routeNo', 'no'])),
    name: text(pick(raw, ['name', 'routeName'], '')),
    version: text(pick(raw, ['version', 'revision'], 'V1.0')),
    status: mapEnum(BOM_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    effectDate: text(pick(raw, ['effectDate', 'effectiveDate', 'effectiveFrom'])).slice(0, 10),
    owner: text(pick(raw, ['owner', 'ownerName'], '')),
    description: text(pick(raw, ['description', 'remark'], '')),
    operations,
    operationCount: operations.length,
    totalSetupMinutes: operations.reduce((total, item) => total + item.setupMinutes, 0),
    totalRunMinutes: operations.reduce((total, item) => total + item.runMinutes, 0),
    parameterCount: operations.reduce((total, item) => total + item.parameters.length, 0)
  }
}

/** 工序参数契约可能为 [{name,value}] 或 {温度:'245℃'}，统一为数组 */
function normalizeParameters(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map(item => ({
        name: text(pick(item, ['name', 'key', 'paramName'])),
        value: text(pick(item, ['value', 'paramValue', 'val']))
      }))
      .filter(item => item.name)
  }
  if (raw && typeof raw === 'object') {
    return Object.entries(raw).map(([name, value]) => ({ name, value: text(value) }))
  }
  return []
}

// ---------------------------------------------------------------- ECN
export function toEcn(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'ecnId', 'changeId'], '')),
    ecnNo: text(pick(raw, ['ecnNo', 'no', 'code', 'changeNo'])),
    bomId: text(pick(raw, ['bomId', 'productBomId'], '')),
    bomNo: text(pick(raw, ['bomNo', 'bomCode'], '')),
    bomName: text(pick(raw, ['bomName', 'productName'], '')),
    type: mapEnum({ ROUTING: 'ROUTING', PROCESS: 'ROUTING', BOM: 'BOM' }, pick(raw, ['type', 'changeType'], 'BOM'), 'BOM'),
    title: text(pick(raw, ['title', 'name', 'subject'])),
    reason: text(pick(raw, ['reason', 'description', 'changeReason'], '')),
    applicant: text(pick(raw, ['applicant', 'createdBy', 'submitter'], '')),
    createdAt: text(pick(raw, ['createdAt', 'submittedAt', 'applyAt'], '')).slice(0, 19),
    effectDate: text(pick(raw, ['effectDate', 'effectiveDate', 'planEffectDate'])).slice(0, 10),
    status: mapEnum(ECN_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    approver: text(pick(raw, ['approver', 'approvedBy'], '')),
    decidedAt: text(pick(raw, ['decidedAt', 'approvedAt', 'rejectedAt'], '')).slice(0, 19),
    comment: text(pick(raw, ['comment', 'approvalComment', 'rejectReason'], '')),
    impactLines: num(pick(raw, ['impactLines', 'lineCount', 'affectedLines'], 0))
  }
}

export function toEcnPage(payload) {
  const items = mapItems(payload, toEcn)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      pending: num(pick(summary, ['pending', 'pendingCount'], items.filter(item => item.status === 'PENDING').length)),
      approved: num(pick(summary, ['approved', 'approvedCount'], items.filter(item => item.status === 'APPROVED').length)),
      rejected: num(pick(summary, ['rejected', 'rejectedCount'], items.filter(item => item.status === 'REJECTED').length)),
      draft: num(pick(summary, ['draft', 'draftCount'], items.filter(item => item.status === 'DRAFT').length))
    }
  }
}

// ---------------------------------------------------------------- MPS
export function toMps(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'mpsId'], '')),
    mpsNo: text(pick(raw, ['mpsNo', 'no', 'code'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'productName', 'itemName'])),
    unit: text(pick(raw, ['unit', 'uom'], '台')),
    period: text(pick(raw, ['period', 'planPeriod', 'month'], '')),
    demandDate: text(pick(raw, ['demandDate', 'requiredDate', 'dueDate'])).slice(0, 10),
    quantity: num(pick(raw, ['quantity', 'planQty', 'qty'], 0)),
    status: mapEnum(MPS_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    priority: mapEnum({ HIGH: 'HIGH', MEDIUM: 'MEDIUM', NORMAL: 'MEDIUM', LOW: 'LOW' }, pick(raw, ['priority'], 'MEDIUM'), 'MEDIUM'),
    planner: text(pick(raw, ['planner', 'owner', 'createdBy'], '')),
    remark: text(pick(raw, ['remark', 'note'], '')),
    confirmedAt: text(pick(raw, ['confirmedAt', 'releasedAt'], '')).slice(0, 19)
  }
}

export function toMpsPage(payload) {
  const items = mapItems(payload, toMps)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      draft: num(pick(summary, ['draft', 'draftCount'], items.filter(item => item.status === 'DRAFT').length)),
      confirmed: num(pick(summary, ['confirmed', 'confirmedCount'], items.filter(item => item.status === 'CONFIRMED').length)),
      closed: num(pick(summary, ['closed', 'closedCount'], items.filter(item => item.status === 'CLOSED').length)),
      plannedQty: num(pick(summary, ['plannedQty', 'totalQty'], items.reduce((total, item) => total + item.quantity, 0))),
      confirmedQty: num(pick(summary, ['confirmedQty'], items
        .filter(item => item.status === 'CONFIRMED')
        .reduce((total, item) => total + item.quantity, 0)))
    }
  }
}

// ---------------------------------------------------------------- MRP
export function toMrpResult(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'resultId'], '')),
    materialCode: text(pick(raw, ['materialCode', 'itemCode', 'componentCode'])),
    materialName: text(pick(raw, ['materialName', 'itemName', 'componentName'])),
    unit: text(pick(raw, ['unit', 'uom'], 'PCS')),
    demandDate: text(pick(raw, ['demandDate', 'requiredDate', 'dueDate'])).slice(0, 10),
    grossRequirement: num(pick(raw, ['grossRequirement', 'grossQty', 'grossDemand'], 0)),
    onHand: num(pick(raw, ['onHand', 'onHandQty', 'inventoryQty'], 0)),
    scheduledReceipts: num(pick(raw, ['scheduledReceipts', 'scheduledReceiptQty', 'inTransitQty'], 0)),
    safetyStock: num(pick(raw, ['safetyStock', 'safetyStockQty'], 0)),
    netRequirement: num(pick(raw, ['netRequirement', 'netQty', 'netDemand'], 0)),
    plannedOrderQty: num(pick(raw, ['plannedOrderQty', 'plannedQty', 'orderQty'], 0)),
    orderType: mapEnum({ MAKE: 'MAKE', PRODUCTION: 'MAKE', BUY: 'BUY', PURCHASE: 'BUY' }, pick(raw, ['orderType', 'supplyType'], 'BUY'), 'BUY'),
    leadTimeDays: num(pick(raw, ['leadTimeDays', 'leadTime'], 0)),
    orderDate: text(pick(raw, ['orderDate', 'startDate', 'releaseDate'])).slice(0, 10),
    source: text(pick(raw, ['source', 'demandSource', 'sourceNo'], '')),
    shortage: Boolean(pick(raw, ['shortage', 'isShortage'], false))
  }
}

export function toMrpRun(raw = {}) {
  const results = mapItems(pick(raw, ['results', 'details', 'lines'], []), toMrpResult)
  const summary = raw?.summary || {}
  const params = raw?.params || raw?.parameters || {}
  return {
    id: text(pick(raw, ['id', 'runId'], '')),
    runNo: text(pick(raw, ['runNo', 'no', 'code'])),
    createdAt: text(pick(raw, ['createdAt', 'runAt', 'startedAt'], '')).slice(0, 19),
    durationMs: num(pick(raw, ['durationMs', 'elapsedMs', 'duration'], 0)),
    params: {
      demandDate: text(pick(params, MRP_PARAM_KEY.demandDate, '')).slice(0, 10),
      horizonDays: num(pick(params, MRP_PARAM_KEY.horizonDays, 30)),
      lotPolicy: text(pick(params, MRP_PARAM_KEY.lotPolicy, 'LOT_FOR_LOT')),
      includeInventory: pick(params, MRP_PARAM_KEY.includeInventory, true) !== false,
      safetyStockMode: text(pick(params, MRP_PARAM_KEY.safetyStockMode, 'MATERIAL')),
      planScope: text(pick(params, MRP_PARAM_KEY.planScope, 'CONFIRMED_MPS'))
    },
    results,
    summary: {
      materialCount: num(pick(summary, ['materialCount', 'itemCount'], results.length)),
      grossRequirement: num(pick(summary, ['grossRequirement', 'grossQty'], results.reduce((total, item) => total + item.grossRequirement, 0))),
      netRequirement: num(pick(summary, ['netRequirement', 'netQty'], results.reduce((total, item) => total + item.netRequirement, 0))),
      plannedOrderQty: num(pick(summary, ['plannedOrderQty', 'plannedQty'], results.reduce((total, item) => total + item.plannedOrderQty, 0))),
      plannedOrders: num(pick(summary, ['plannedOrders', 'orderCount'], results.filter(item => item.plannedOrderQty > 0).length)),
      shortageItems: num(pick(summary, ['shortageItems', 'shortageCount'], results.filter(item => item.shortage).length))
    }
  }
}

// ---------------------------------------------------------------- 产能负荷
export function toCapacity(raw = {}) {
  const weeks = (Array.isArray(raw.weeks) ? raw.weeks : []).map((item, index) => ({
    key: text(pick(item, ['key', 'week', 'weekKey'], `W${index + 1}`)),
    label: text(pick(item, ['label', 'weekLabel'], `W${index + 1}`)),
    range: text(pick(item, ['range', 'dateRange'], ''))
  }))
  const rows = mapItems(pick(raw, ['rows', 'workCenters', 'items'], []), row => {
    const capacityHours = num(pick(row, ['capacityHours', 'capacity', 'availableHours'], 0))
    const rawCells = pick(row, ['cells', 'weeks', 'loads'], [])
    const cells = rawCells.map((cell, index) => {
      const loadHours = num(typeof cell === 'number' ? cell : pick(cell, ['loadHours', 'load', 'hours'], 0))
      const capacity = num(typeof cell === 'number' ? capacityHours : pick(cell, ['capacityHours', 'capacity'], capacityHours))
      const utilization = pick(cell, ['utilization', 'rate'], capacity ? loadHours / capacity : 0)
      return {
        week: text(pick(cell, ['week', 'key'], weeks[index]?.key || '')),
        label: text(pick(cell, ['label'], weeks[index]?.label || '')),
        loadHours,
        capacityHours: capacity,
        utilization: Number(ratio(utilization).toFixed(4)),
        state: text(pick(cell, ['state', 'status'], utilization > 1 ? 'OVER' : utilization >= 0.85 ? 'SATURATED' : 'IDLE'))
      }
    })
    const totalLoad = cells.reduce((total, cell) => total + cell.loadHours, 0)
    const totalCapacity = cells.reduce((total, cell) => total + cell.capacityHours, 0)
    return {
      workCenterCode: text(pick(row, ['workCenterCode', 'code'], '')),
      workCenterName: text(pick(row, ['workCenterName', 'name'], pick(row, ['workCenterCode', 'code'], ''))),
      capacityHours,
      cells,
      totalLoad,
      totalCapacity,
      utilization: totalCapacity ? Number((totalLoad / totalCapacity).toFixed(4)) : 0
    }
  })
  const totalLoad = rows.reduce((total, row) => total + row.totalLoad, 0)
  const totalCapacity = rows.reduce((total, row) => total + row.totalCapacity, 0)
  const bottleneck = rows.slice().sort((left, right) => right.utilization - left.utilization)[0]
  return {
    weeks,
    rows,
    summary: {
      avgUtilization: num(pick(raw?.summary, ['avgUtilization'], totalCapacity ? totalLoad / totalCapacity : 0)),
      overloadCount: num(pick(raw?.summary, ['overloadCount'], rows
        .reduce((total, row) => total + row.cells.filter(cell => cell.state === 'OVER').length, 0))),
      totalLoad: num(pick(raw?.summary, ['totalLoad'], totalLoad)),
      totalCapacity: num(pick(raw?.summary, ['totalCapacity'], totalCapacity)),
      bottleneck: text(pick(raw?.summary, ['bottleneck'], bottleneck ? bottleneck.workCenterName : ''))
    }
  }
}

// ---------------------------------------------------------------- APS
export function toAps(raw = {}) {
  const rows = mapItems(pick(raw, ['rows', 'workCenters', 'resources'], []), row => ({
    workCenterCode: text(pick(row, ['workCenterCode', 'code'], '')),
    workCenterName: text(pick(row, ['workCenterName', 'name'], pick(row, ['workCenterCode', 'code'], ''))),
    tasks: mapItems(pick(row, ['tasks', 'jobs', 'operations'], []), task => ({
      id: text(pick(task, ['id', 'taskId'], '')),
      orderNo: text(pick(task, ['orderNo', 'workOrderNo', 'woNo'])),
      materialCode: text(pick(task, ['materialCode', 'productCode', 'itemCode'])),
      materialName: text(pick(task, ['materialName', 'productName', 'itemName'])),
      qty: num(pick(task, ['qty', 'quantity'], 0)),
      unit: text(pick(task, ['unit', 'uom'], '')),
      start: text(pick(task, ['start', 'startDate', 'planStart'], '')).slice(0, 10),
      end: text(pick(task, ['end', 'endDate', 'planEnd'], '')).slice(0, 10),
      status: mapEnum(WORK_ORDER_STATUS_TO_VIEW, pick(task, ['status', 'state'], 'PLANNED'), 'PLANNED'),
      priority: mapEnum({ HIGH: 'HIGH', MEDIUM: 'MEDIUM', NORMAL: 'MEDIUM', LOW: 'LOW' }, pick(task, ['priority'], 'MEDIUM'), 'MEDIUM')
    }))
  }))
  const tasks = rows.flatMap(row => row.tasks)
  return {
    from: text(pick(raw, ['from', 'startDate', 'rangeStart'])).slice(0, 10),
    to: text(pick(raw, ['to', 'endDate', 'rangeEnd'])).slice(0, 10),
    version: text(pick(raw, ['version', 'scheduleVersion', 'planVersion'])),
    updatedAt: text(pick(raw, ['updatedAt', 'generatedAt'], '')).slice(0, 19),
    rows,
    summary: {
      workCenterCount: rows.length,
      taskCount: tasks.length,
      planned: tasks.filter(item => item.status === 'PLANNED').length,
      released: tasks.filter(item => item.status === 'RELEASED').length,
      inProgress: tasks.filter(item => item.status === 'IN_PROGRESS').length
    }
  }
}

// ---------------------------------------------------------------- 工单
export function toWorkOrder(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'workOrderId'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo', 'no', 'code'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'productName', 'itemName'])),
    qty: num(pick(raw, ['qty', 'quantity', 'planQty'], 0)),
    unit: text(pick(raw, ['unit', 'uom'], '')),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], pick(raw, ['workCenterCode', 'workCenter'], ''))),
    planStart: text(pick(raw, ['planStart', 'plannedStart', 'startDate'])).slice(0, 10),
    planEnd: text(pick(raw, ['planEnd', 'plannedEnd', 'endDate'])).slice(0, 10),
    status: mapEnum(WORK_ORDER_STATUS_TO_VIEW, pick(raw, ['status', 'state'], 'PLANNED'), 'PLANNED'),
    sourceMpsNo: text(pick(raw, ['sourceMpsNo', 'mpsNo', 'sourceNo'], '')),
    releasedAt: text(pick(raw, ['releasedAt', 'releaseTime'], '')).slice(0, 19),
    releasedBy: text(pick(raw, ['releasedBy', 'publisher'], ''))
  }
}

export function toWorkOrderPage(payload) {
  const items = mapItems(payload, toWorkOrder)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      planned: num(pick(summary, ['planned', 'plannedCount'], items.filter(item => item.status === 'PLANNED').length)),
      released: num(pick(summary, ['released', 'releasedCount'], items.filter(item => item.status === 'RELEASED').length)),
      inProgress: num(pick(summary, ['inProgress', 'inProgressCount'], items.filter(item => item.status === 'IN_PROGRESS').length)),
      done: num(pick(summary, ['done', 'doneCount'], items.filter(item => item.status === 'DONE').length)),
      pendingRelease: num(pick(summary, ['pendingRelease'], items.filter(item => item.status === 'PLANNED').length))
    }
  }
}

// ---------------------------------------------------------------- 请求体映射
export function toEcnRequest(body = {}) {
  return {
    bomId: body.bomId,
    type: body.type || 'BOM',
    title: text(body.title),
    reason: text(body.reason),
    effectDate: body.effectDate || null,
    impactLines: Number(body.impactLines || 0)
  }
}

export function toMpsRequest(body = {}) {
  return {
    materialCode: body.materialCode,
    materialName: body.materialName,
    unit: body.unit,
    period: body.period,
    demandDate: body.demandDate,
    quantity: Number(body.quantity || 0),
    priority: body.priority || 'MEDIUM',
    remark: text(body.remark)
  }
}

export function toMpsUpdateRequest(body = {}) {
  const payload = {}
  ;['quantity', 'demandDate', 'priority', 'remark', 'materialName', 'unit'].forEach(key => {
    if (body[key] !== undefined) {
      payload[key] = key === 'quantity' ? Number(body[key]) : body[key]
    }
  })
  return payload
}

export function toOperationRequest(body = {}) {
  return {
    setupMinutes: Number(body.setupMinutes || 0),
    runMinutes: Number(body.runMinutes || 0),
    queueMinutes: Number(body.queueMinutes || 0),
    parameters: (body.parameters || []).map(item => ({
      name: text(item.name),
      value: text(item.value)
    }))
  }
}

export function toMrpRequest(params = {}) {
  return {
    demandDate: params.demandDate,
    horizonDays: Number(params.horizonDays || 30),
    lotPolicy: params.lotPolicy || 'LOT_FOR_LOT',
    includeInventory: params.includeInventory !== false,
    safetyStockMode: params.safetyStockMode || 'MATERIAL',
    planScope: params.planScope || 'CONFIRMED_MPS'
  }
}
