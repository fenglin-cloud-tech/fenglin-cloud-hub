// 真实接口适配层：/api/mom/** 响应 → 微应用视图模型
// 契约：ecosystem/contracts/openapi/mom.yaml（后端 fl-biz-mom 拥有）。
// 集成约定：路径、字段名、枚举、百分比口径、聚合结构差异全部收敛在本文件，组件不感知后端差异。
// 百分比口径：BOM 损耗率、产能负荷率后端均为「百分点」（2.00 = 2%），不再做 0~1 归一。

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

function round(value, digits = 2) {
  const factor = 10 ** digits
  return Math.round((Number(value) || 0) * factor) / factor
}

function dayText(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    + `-${String(date.getDate()).padStart(2, '0')}`
}

function parseDay(value) {
  const raw = text(value).slice(0, 10)
  if (!raw) {
    return null
  }
  const date = new Date(`${raw}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function addDays(date, days) {
  const copy = new Date(date.getTime())
  copy.setDate(copy.getDate() + days)
  return copy
}

function mondayOf(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7))
  return copy
}

function daysBetween(start, end) {
  const from = parseDay(start)
  const to = parseDay(end)
  if (!from || !to) {
    return 0
  }
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86400000))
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
  EFFECTIVE: 'EFFECTIVE',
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
  DRAFT: 'PLANNED',
  PLANNED: 'PLANNED',
  RELEASED: 'RELEASED',
  IN_PROGRESS: 'IN_PROGRESS',
  RUNNING: 'IN_PROGRESS',
  DONE: 'DONE',
  FINISHED: 'DONE',
  COMPLETED: 'DONE',
  CLOSED: 'DONE',
  CANCELLED: 'CANCELLED'
}

const MRP_ORDER_TYPE = { MAKE: 'MAKE', BUY: 'BUY' }

// 视图优先级（HIGH/MEDIUM/LOW）↔ 契约优先级（1~9，1 最高）
export function priorityLabel(value) {
  if (typeof value === 'string' && /^[A-Z]+$/.test(value)) {
    return pick({ HIGH: 'HIGH', MEDIUM: 'MEDIUM', NORMAL: 'MEDIUM', LOW: 'LOW' }, [value], 'MEDIUM')
  }
  const level = num(value)
  if (!level) {
    return 'MEDIUM'
  }
  if (level <= 3) {
    return 'HIGH'
  }
  return level >= 7 ? 'LOW' : 'MEDIUM'
}

export function priorityCode(value) {
  return pick({ HIGH: 1, MEDIUM: 5, LOW: 9 }, [String(value || 'MEDIUM').toUpperCase()], 5)
}

// ---------------------------------------------------------------- BOM
export function toBomLine(raw = {}, depth = 1) {
  const children = pick(raw, ['children', 'components', 'items', 'lines'], [])
  return {
    id: text(pick(raw, ['id', 'lineId', 'componentId'], `line_${raw.level || depth}_${raw.materialCode || ''}`)),
    seq: text(pick(raw, ['seq', 'sequence', 'lineNo'], '')),
    depth,
    materialCode: text(pick(raw, ['materialCode', 'componentCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'componentName', 'itemName'])),
    spec: text(pick(raw, ['spec', 'specification', 'model'])),
    unit: text(pick(raw, ['unit', 'uom'], 'PCS')),
    qty: num(pick(raw, ['qty', 'quantity', 'usageQty', 'quantityPerParent'], 0)),
    // 契约 lossRate 为百分点（2.00 = 2%），与视图口径一致，不再做 0~1 归一
    scrapRate: num(pick(raw, ['scrapRate', 'lossRate'], 0)),
    substitutes: mapItems(pick(raw, ['substitutes', 'substituteMaterials', 'alternatives'], []), item => ({
      materialCode: text(pick(item, ['materialCode', 'componentCode', 'itemCode'])),
      materialName: text(pick(item, ['materialName', 'componentName', 'itemName'])),
      priority: num(pick(item, ['priority', 'rank', 'substituteRank'], 1)),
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
    name: text(pick(raw, ['name', 'bomName', 'title', 'materialName'])),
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
    scrapRate: num(pick(raw, ['scrapRate', 'lossRate'], 0)),
    yieldRate: num(pick(raw, ['yieldRate', 'yield'], 100)),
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
        code: text(pick(route, ['code', 'routeNo', 'no', 'routingNo'])),
        name: text(pick(route, ['name', 'routeName'], '')),
        version: text(pick(route, ['version', 'revision'], '')),
        status: mapEnum(BOM_STATUS_TO_VIEW, pick(route, ['status', 'state']), 'DRAFT'),
        effectDate: text(pick(route, ['effectDate', 'effectiveDate', 'effectiveFrom'])).slice(0, 10),
        owner: text(pick(route, ['owner', 'ownerName', 'releasedBy'], '')),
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
    seq: text(pick(item, ['seq', 'sequence', 'seqNo', 'operationNo'], String((index + 1) * 10))),
    name: text(pick(item, ['name', 'operationName', 'processName'])),
    workCenter: text(pick(item, ['workCenter', 'workCenterCode', 'centerCode'])),
    workCenterName: text(pick(item, ['workCenterName', 'centerName'], pick(item, ['workCenter', 'workCenterCode'], ''))),
    setupMinutes: num(pick(item, ['setupMinutes', 'setupTime', 'prepareMinutes'], 0)),
    runMinutes: num(pick(item, ['runMinutes', 'runMinutesPerUnit', 'cycleTime', 'runTime'], 0)),
    queueMinutes: num(pick(item, ['queueMinutes', 'queueTime', 'waitMinutes'], 0)),
    description: text(pick(item, ['description', 'remark', 'note'], '')),
    parameters: normalizeParameters(pick(item, ['parameters', 'params', 'processParameters'], []))
  }))
  return {
    id: text(pick(raw, ['id', 'routingId', 'routeId'], '')),
    bomId: text(pick(raw, ['bomId', 'productBomId'], '')),
    code: text(pick(raw, ['code', 'routeNo', 'no', 'routingNo'])),
    name: text(pick(raw, ['name', 'routeName', 'materialName'], '')),
    version: text(pick(raw, ['version', 'revision'], 'V1.0')),
    status: mapEnum(BOM_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    effectDate: text(pick(raw, ['effectDate', 'effectiveDate', 'effectiveFrom'])).slice(0, 10),
    owner: text(pick(raw, ['owner', 'ownerName', 'releasedBy'], '')),
    description: text(pick(raw, ['description', 'remark'], '')),
    operations,
    operationCount: operations.length,
    totalSetupMinutes: operations.reduce((total, item) => total + item.setupMinutes, 0),
    totalRunMinutes: operations.reduce((total, item) => total + item.runMinutes, 0),
    parameterCount: operations.reduce((total, item) => total + item.parameters.length, 0)
  }
}

/** 工序参数契约可能为 [{key,value}] 或 {温度:'245℃'}，统一为数组 */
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

/** 工序级编辑 → 契约整单更新请求（PUT /routings/{routingId} 全量替换工序） */
export function toOperationUpdateRequest(routing = {}, operationId = '', body = {}) {
  const operations = (routing.operations || []).map(operation => {
    const editing = operation.id === operationId
    const parameters = editing ? (body.parameters || []) : (operation.parameters || [])
    return {
      seqNo: num(operation.seqNo) || undefined,
      operationCode: operation.operationCode,
      name: operation.name,
      workCenterId: operation.workCenterId,
      setupMinutes: editing ? num(body.setupMinutes) : num(operation.setupMinutes),
      runMinutesPerUnit: editing ? num(body.runMinutes) : num(operation.runMinutesPerUnit),
      queueMinutes: editing ? num(body.queueMinutes) : num(operation.queueMinutes),
      description: operation.description,
      parameters: parameters.map(item => ({
        key: text(pick(item, ['key', 'name'])),
        value: text(item.value),
        unit: text(item.unit) || null
      }))
    }
  })
  return {
    materialId: routing.materialId,
    version: num(routing.version) || undefined,
    plantId: routing.plantId || null,
    effectiveFrom: routing.effectiveFrom || null,
    effectiveTo: routing.effectiveTo || null,
    description: routing.description || null,
    operations
  }
}

// ---------------------------------------------------------------- ECN
export function toEcn(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'ecnId', 'changeId'], '')),
    ecnNo: text(pick(raw, ['ecnNo', 'no', 'code', 'changeNo'])),
    bomId: text(pick(raw, ['bomId', 'targetBomId', 'productBomId'], '')),
    bomNo: text(pick(raw, ['bomNo', 'bomCode', 'materialCode'], '')),
    bomName: text(pick(raw, ['bomName', 'materialName'], '')),
    type: mapEnum({ ROUTING: 'ROUTING', PROCESS: 'ROUTING', BOTH: 'BOTH', BOM: 'BOM' },
      pick(raw, ['type', 'changeType'], 'BOM'), 'BOM'),
    title: text(pick(raw, ['title', 'name', 'subject'])),
    reason: text(pick(raw, ['reason', 'description', 'changeReason'], '')),
    applicant: text(pick(raw, ['applicant', 'createdBy', 'submittedBy', 'submitter'], '')),
    createdAt: text(pick(raw, ['createdAt', 'submittedAt', 'applyAt'], '')).slice(0, 19),
    effectDate: text(pick(raw, ['effectDate', 'effectiveDate', 'planEffectDate'])).slice(0, 10),
    status: mapEnum(ECN_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    approver: text(pick(raw, ['approver', 'approvedBy'], '')),
    decidedAt: text(pick(raw, ['decidedAt', 'approvedAt', 'rejectedAt'], '')).slice(0, 19),
    comment: text(pick(raw, ['comment', 'approvalComment', 'rejectReason'], '')),
    impactLines: num(pick(raw, ['impactLines', 'lineCount', 'affectedLines'],
      Array.isArray(raw?.lines) ? raw.lines.length : 0))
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

/**
 * ECN 发起请求：契约要求 materialId + lines[]，而表单只维护「影响行数」。
 * 集成口径：按目标 BOM 当前行生成同等数量的 UPDATE 明细（数量/损耗保持原值，等效不改数），
 * 保证「发起 → 提交 → 审批 → 生效」链路可走通；行级改数留待前端补齐行编辑器。
 */
export function toEcnRequest(body = {}, bom = {}) {
  const limit = Math.max(1, num(body.impactLines) || 1)
  const lines = (bom.lines || []).slice(0, limit).map(line => ({
    changeAction: 'UPDATE',
    bomLineId: line.id,
    componentMaterialId: line.componentMaterialId,
    componentCode: line.componentCode,
    componentName: line.componentName,
    unit: line.unit,
    quantity: num(line.quantity),
    lossRate: num(line.lossRate),
    substituteGroup: line.substituteGroup || null,
    substituteRank: num(line.substituteRank),
    remark: line.remark || null
  }))
  return {
    title: text(body.title),
    changeReason: text(body.reason),
    changeType: text(body.type) || 'BOM',
    materialId: text(bom.materialId),
    targetBomId: text(body.bomId),
    effectiveDate: body.effectDate || null,
    lines
  }
}

// ---------------------------------------------------------------- MPS
export function toMps(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'mpsId'], '')),
    mpsNo: text(pick(raw, ['mpsNo', 'no', 'code'])),
    name: text(pick(raw, ['name', 'mpsName'], '')),
    materialCode: text(pick(raw, ['materialCode', 'productCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'productName', 'itemName'])),
    unit: text(pick(raw, ['unit', 'uom'], '台')),
    period: text(pick(raw, ['period', 'planPeriod', 'month'], '')),
    demandDate: text(pick(raw, ['demandDate', 'requiredDate', 'dueDate'])).slice(0, 10),
    quantity: num(pick(raw, ['quantity', 'planQty', 'qty'], 0)),
    status: mapEnum(MPS_STATUS_TO_VIEW, pick(raw, ['status', 'state']), 'DRAFT'),
    priority: priorityLabel(pick(raw, ['priority'], 'MEDIUM')),
    planner: text(pick(raw, ['planner', 'owner', 'createdBy'], '')),
    remark: text(pick(raw, ['remark', 'note'], '')),
    confirmedAt: text(pick(raw, ['confirmedAt', 'releasedAt'], '')).slice(0, 19)
  }
}

/** 契约 MPS 为「计划头 + 独立需求行」，视图为按需求行平铺的表格 */
export function toMpsListPage(payload) {
  const rows = []
  listOf(payload).forEach(mps => {
    const lines = Array.isArray(mps.lines) && mps.lines.length ? mps.lines : [{}]
    lines.forEach(line => {
      const row = toMps({
        ...line,
        mpsNo: mps.mpsNo,
        name: mps.name,
        period: line.period || mps.period,
        status: mps.status,
        createdBy: mps.createdBy,
        releasedAt: mps.releasedAt,
        remark: line.remark || mps.remark,
        priority: line.priority
      })
      row.id = text(mps.id)
      row.lineId = text(line.id)
      row.mpsNo = text(mps.mpsNo)
      row.plantId = text(mps.plantId)
      rows.push(row)
    })
  })
  return {
    items: rows,
    total: rows.length,
    summary: {
      total: rows.length,
      draft: rows.filter(item => item.status === 'DRAFT').length,
      confirmed: rows.filter(item => item.status === 'CONFIRMED').length,
      closed: rows.filter(item => item.status === 'CLOSED').length,
      plannedQty: rows.reduce((total, item) => total + item.quantity, 0),
      confirmedQty: rows.filter(item => item.status === 'CONFIRMED')
        .reduce((total, item) => total + item.quantity, 0)
    }
  }
}

/** 视图新建表单 → 契约 MpsRequest（工厂与物料由主数据解析后传入） */
export function toMpsRequest(body = {}, material = {}, plantId = '') {
  return {
    name: `${text(body.period) || '当期'} ${text(material.name) || text(body.materialName)} 主生产计划`,
    plantId,
    period: text(body.period) || null,
    remark: text(body.remark) || null,
    lines: [{
      materialId: text(material.id),
      demandDate: body.demandDate,
      quantity: num(body.quantity),
      priority: priorityCode(body.priority),
      remark: text(body.remark) || null
    }]
  }
}

// ---------------------------------------------------------------- MRP
export function toMrpRunDetail(payload = {}) {
  const run = payload.run || {}
  const demands = Array.isArray(payload.demands) ? payload.demands : []
  const orders = Array.isArray(payload.plannedOrders) ? payload.plannedOrders : []
  const orderByMaterial = new Map(orders.map(order => [text(order.materialCode), order]))
  const results = demands.map(demand => {
    const order = orderByMaterial.get(text(demand.materialCode))
    const dueDate = text(pick(order, ['dueDate'], demand.plannedStartDate)).slice(0, 10)
    const orderDate = text(pick(order, ['startDate'], demand.plannedReleaseDate)).slice(0, 10)
    return {
      id: text(demand.id),
      materialCode: text(demand.materialCode),
      materialName: text(demand.materialName),
      unit: text(demand.unit),
      demandDate: dueDate,
      grossRequirement: num(demand.grossRequirement),
      onHand: num(demand.onHandQty),
      scheduledReceipts: num(demand.inTransitQty),
      safetyStock: num(demand.safetyStock),
      netRequirement: num(demand.netRequirement),
      plannedOrderQty: num(pick(order, ['quantity'], demand.plannedOrderQty)),
      orderType: mapEnum(MRP_ORDER_TYPE, pick(order, ['orderType'], ''), ''),
      leadTimeDays: daysBetween(orderDate, dueDate),
      orderDate,
      source: text(demand.sourceType) === 'MPS'
        ? `MPS · ${text(demand.materialCode)}`
        : text(demand.parentMaterialCode) || text(demand.sourceType),
      shortage: num(demand.netRequirement) > 0 && !order
    }
  })
  return {
    id: text(run.id),
    runNo: text(run.runNo),
    createdAt: text(run.runAt).slice(0, 19),
    durationMs: 0,
    params: {
      demandDate: '',
      horizonDays: 0,
      lotPolicy: 'LOT_FOR_LOT',
      includeInventory: true,
      safetyStockMode: 'MATERIAL',
      planScope: 'CONFIRMED_MPS'
    },
    results,
    summary: {
      materialCount: results.length,
      grossRequirement: results.reduce((total, item) => total + item.grossRequirement, 0),
      netRequirement: results.reduce((total, item) => total + item.netRequirement, 0),
      plannedOrderQty: results.reduce((total, item) => total + item.plannedOrderQty, 0),
      plannedOrders: orders.length,
      shortageItems: results.filter(item => item.shortage).length
    }
  }
}

/** 视图 MRP 参数 → 契约 MrpRunRequest（当前契约按 MPS 运行，展望期/批量策略由 MPS 计划期决定） */
export function toMrpRequest(mpsId) {
  return {
    mpsId: text(mpsId),
    remark: '制造域工作台 MRP 运算（按已发布 MPS 展开）'
  }
}

// ---------------------------------------------------------------- 产能负荷
/** 契约产能负荷为「工作中心 × 日期」扁平行，视图为「工作中心 × 周」矩阵 */
export function toCapacityView(payload) {
  const loads = listOf(payload)
  const empty = {
    weeks: [],
    rows: [],
    summary: { avgUtilization: 0, overloadCount: 0, totalLoad: 0, totalCapacity: 0, bottleneck: '' }
  }
  if (!loads.length) {
    return empty
  }
  const dates = loads.map(item => parseDay(item.loadDate)).filter(Boolean).sort((a, b) => a - b)
  if (!dates.length) {
    return empty
  }
  const weeks = []
  const weekByStart = new Map()
  let cursor = mondayOf(dates[0])
  const lastMonday = mondayOf(dates[dates.length - 1])
  for (let index = 0; index < 6 && cursor <= lastMonday; index++) {
    const end = addDays(cursor, 6)
    const week = {
      key: `W${index + 1}`,
      label: `W${index + 1}`,
      range: `${dayText(cursor).slice(5).replace('-', '/')}–${dayText(end).slice(5).replace('-', '/')}`
    }
    weeks.push(week)
    weekByStart.set(dayText(cursor), week)
    cursor = addDays(cursor, 7)
  }

  const centers = new Map()
  loads.forEach(item => {
    const date = parseDay(item.loadDate)
    const week = date ? weekByStart.get(dayText(mondayOf(date))) : null
    if (!week) {
      return
    }
    const code = text(item.workCenterCode)
    const key = code || text(item.workCenterId)
    if (!centers.has(key)) {
      centers.set(key, {
        workCenterCode: code,
        workCenterName: text(item.workCenterName) || code,
        cells: new Map()
      })
    }
    const center = centers.get(key)
    const cell = center.cells.get(week.key) || { loadMinutes: 0, capacityMinutes: 0 }
    cell.loadMinutes += num(item.requiredMinutes)
    cell.capacityMinutes += num(item.availableMinutes)
    center.cells.set(week.key, cell)
  })

  const rows = [...centers.values()].map(center => {
    const cells = weeks.map(week => {
      const cell = center.cells.get(week.key) || { loadMinutes: 0, capacityMinutes: 0 }
      const loadHours = round(cell.loadMinutes / 60, 1)
      const capacityHours = round(cell.capacityMinutes / 60, 1)
      const utilization = cell.capacityMinutes ? cell.loadMinutes / cell.capacityMinutes : 0
      return {
        week: week.key,
        label: week.label,
        loadHours,
        capacityHours,
        utilization: round(utilization, 4),
        state: utilization > 1 ? 'OVER' : (utilization >= 0.85 ? 'SATURATED' : 'IDLE')
      }
    })
    const totalLoad = round(cells.reduce((total, cell) => total + cell.loadHours, 0), 1)
    const totalCapacity = round(cells.reduce((total, cell) => total + cell.capacityHours, 0), 1)
    return {
      workCenterCode: center.workCenterCode,
      workCenterName: center.workCenterName,
      capacityHours: round(Math.max(...cells.map(cell => cell.capacityHours), 0), 1),
      cells,
      totalLoad,
      totalCapacity,
      utilization: totalCapacity ? round(totalLoad / totalCapacity, 4) : 0
    }
  })

  const totalLoad = round(rows.reduce((total, row) => total + row.totalLoad, 0), 1)
  const totalCapacity = round(rows.reduce((total, row) => total + row.totalCapacity, 0), 1)
  const bottleneck = rows.slice().sort((left, right) => right.utilization - left.utilization)[0]
  return {
    weeks,
    rows,
    summary: {
      avgUtilization: totalCapacity ? round(totalLoad / totalCapacity, 4) : 0,
      overloadCount: rows.reduce((total, row) => total + row.cells.filter(cell => cell.state === 'OVER').length, 0),
      totalLoad,
      totalCapacity,
      bottleneck: bottleneck ? bottleneck.workCenterName : ''
    }
  }
}

// ---------------------------------------------------------------- APS
/** 契约排程为「工序级扁平行」，视图为「工作中心泳道 + 任务」 */
export function toApsView(payload, orders = []) {
  const items = listOf(payload, ['items', 'schedules', 'records'])
  const orderMap = new Map(listOf(orders).map(order => [text(order.orderNo), order]))
  const lines = new Map()
  items.forEach(item => {
    const code = text(item.workCenterCode) || text(item.workCenterId)
    if (!lines.has(code)) {
      lines.set(code, {
        workCenterCode: code,
        workCenterName: text(item.workCenterName) || code,
        tasks: []
      })
    }
    const order = orderMap.get(text(item.orderNo))
    lines.get(code).tasks.push({
      id: text(item.id),
      orderNo: text(item.orderNo),
      materialCode: text(item.materialCode),
      materialName: text(item.materialName),
      qty: num(pick(order, ['quantity'], 0)),
      unit: text(pick(order, ['unit'], '')),
      start: text(item.plannedStart).slice(0, 10),
      end: text(item.plannedEnd).slice(0, 10),
      status: mapEnum(WORK_ORDER_STATUS_TO_VIEW, pick(item, ['status'], 'PLANNED'), 'PLANNED'),
      priority: priorityLabel(item.priority),
      operationSeq: num(item.operationSeq),
      operationName: text(item.operationName),
      minutes: num(item.requiredMinutes)
    })
  })
  const rows = [...lines.values()].map(row => ({
    ...row,
    tasks: row.tasks.sort((left, right) =>
      left.start.localeCompare(right.start) || left.operationSeq - right.operationSeq)
  }))
  const tasks = rows.flatMap(row => row.tasks)
  const starts = tasks.map(task => task.start).filter(Boolean).sort()
  const ends = tasks.map(task => task.end).filter(Boolean).sort()
  return {
    from: starts[0] || '',
    to: ends[ends.length - 1] || '',
    version: text(pick(payload, ['scheduleNo'], items[0]?.scheduleNo || '')),
    updatedAt: '',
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

export function toScheduleRequest(runId, params = {}) {
  return {
    runId: text(runId),
    priorityRule: text(params.priorityRule) || 'DUE_DATE',
    startDate: params.startDate || null,
    horizonDays: num(params.horizonDays) || 30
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
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    planStart: text(pick(raw, ['planStart', 'plannedStart', 'plannedStartDate', 'startDate'])).slice(0, 10),
    planEnd: text(pick(raw, ['planEnd', 'plannedEnd', 'plannedEndDate', 'endDate'])).slice(0, 10),
    status: mapEnum(WORK_ORDER_STATUS_TO_VIEW, pick(raw, ['status', 'state'], 'PLANNED'), 'PLANNED'),
    sourceMpsNo: text(pick(raw, ['sourceMpsNo', 'mpsNo', 'mpsId', 'sourceNo'], '')),
    sourceType: text(pick(raw, ['sourceType'], '')),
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
