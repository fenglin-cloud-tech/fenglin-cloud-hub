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

// ---------------------------------------------------------------- 通用比率
/** 契约比率可能为 0~1 或百分点，统一为 0~1 */
export function ratio(value, fallback = 0) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return fallback
  }
  return number > 1 ? number / 100 : number
}

function minutesBetween(start, end) {
  const from = parseDay(start) ? new Date(text(start)) : null
  const to = parseDay(end) ? new Date(text(end)) : null
  if (!from || !to || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return 0
  }
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 60000))
}

// ---------------------------------------------------------------- 车间执行
const DISPATCH_STATUS = {
  PENDING: 'PENDING',
  CREATED: 'PENDING',
  DRAFT: 'PENDING',
  DISPATCHED: 'DISPATCHED',
  ASSIGNED: 'DISPATCHED',
  RELEASED: 'DISPATCHED',
  IN_PROGRESS: 'IN_PROGRESS',
  RUNNING: 'IN_PROGRESS',
  DONE: 'DONE',
  FINISHED: 'DONE',
  COMPLETED: 'DONE',
  CLOSED: 'DONE'
}

export function toDispatch(raw = {}) {
  const planQty = num(pick(raw, ['planQty', 'plannedQty', 'quantity', 'planQuantity'], 0))
  const reportedGood = num(pick(raw, ['reportedGood', 'goodQty', 'completedQty'], 0))
  const reportedDefect = num(pick(raw, ['reportedDefect', 'defectQty', 'scrapQty'], 0))
  return {
    id: text(pick(raw, ['id', 'dispatchId', 'taskId'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo', 'productionOrderNo'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode', 'itemCode'])),
    materialName: text(pick(raw, ['materialName', 'productName', 'itemName'])),
    operationSeq: text(pick(raw, ['operationSeq', 'seqNo', 'sequence'], '')),
    operationName: text(pick(raw, ['operationName', 'processName', 'name'], '')),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    planQty,
    reportedGood,
    reportedDefect,
    planStart: text(pick(raw, ['planStart', 'plannedStart', 'plannedStartDate'])).slice(0, 10),
    planEnd: text(pick(raw, ['planEnd', 'plannedEnd', 'plannedEndDate'])).slice(0, 10),
    team: text(pick(raw, ['team', 'teamId', 'groupId'], '')),
    teamName: text(pick(raw, ['teamName', 'groupName'], '')),
    operator: text(pick(raw, ['operator', 'operatorName', 'assignee'], '')),
    shift: text(pick(raw, ['shift', 'shiftCode'], '')),
    priority: priorityLabel(pick(raw, ['priority'], 'MEDIUM')),
    status: mapEnum(DISPATCH_STATUS, pick(raw, ['status', 'state'], 'PENDING'), 'PENDING'),
    barcodePrefix: text(pick(raw, ['barcodePrefix'], '')),
    lastReportAt: text(pick(raw, ['lastReportAt', 'lastReportedAt'], '')).slice(0, 19)
  }
}

export function toDispatchPage(payload) {
  const items = mapItems(payload, toDispatch)
  const summary = payload?.summary || {}
  const goodQty = num(pick(summary, ['goodQty'], items.reduce((total, item) => total + item.reportedGood, 0)))
  const defectQty = num(pick(summary, ['defectQty'], items.reduce((total, item) => total + item.reportedDefect, 0)))
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      pending: num(pick(summary, ['pending'], items.filter(item => item.status === 'PENDING').length)),
      dispatched: num(pick(summary, ['dispatched'], items.filter(item => item.status === 'DISPATCHED').length)),
      inProgress: num(pick(summary, ['inProgress'], items.filter(item => item.status === 'IN_PROGRESS').length)),
      done: num(pick(summary, ['done'], items.filter(item => item.status === 'DONE').length)),
      planQty: num(pick(summary, ['planQty'], items.reduce((total, item) => total + item.planQty, 0))),
      goodQty,
      defectQty,
      yieldRate: ratio(pick(summary, ['yieldRate'], goodQty + defectQty ? goodQty / (goodQty + defectQty) : 0))
    }
  }
}

export function toReport(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'reportId'], '')),
    reportNo: text(pick(raw, ['reportNo', 'no', 'code'])),
    dispatchId: text(pick(raw, ['dispatchId', 'taskId'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'])),
    materialName: text(pick(raw, ['materialName', 'productName'], '')),
    operationName: text(pick(raw, ['operationName', 'processName'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    operator: text(pick(raw, ['operator', 'operatorName', 'reportedBy'], '')),
    shift: text(pick(raw, ['shift', 'shiftCode'], '')),
    goodQty: num(pick(raw, ['goodQty', 'qualifiedQty'], 0)),
    defectQty: num(pick(raw, ['defectQty', 'unqualifiedQty', 'scrapQty'], 0)),
    workHours: num(pick(raw, ['workHours', 'hours', 'laborHours'], 0)),
    defectReason: text(pick(raw, ['defectReason', 'defectCode', 'reason'], '')),
    reportedAt: text(pick(raw, ['reportedAt', 'reportTime', 'createdAt'], '')).slice(0, 19)
  }
}

export function toReportPage(payload) {
  const items = mapItems(payload, toReport)
  const summary = payload?.summary || {}
  const goodQty = num(pick(summary, ['goodQty'], items.reduce((total, item) => total + item.goodQty, 0)))
  const defectQty = num(pick(summary, ['defectQty'], items.reduce((total, item) => total + item.defectQty, 0)))
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      goodQty,
      defectQty,
      workHours: num(pick(summary, ['workHours'], items.reduce((total, item) => total + item.workHours, 0))),
      defectRate: ratio(pick(summary, ['defectRate'], goodQty + defectQty ? defectQty / (goodQty + defectQty) : 0))
    }
  }
}

const BARCODE_STATUS = {
  CREATED: 'CREATED',
  PRINTED: 'CREATED',
  IN_PROCESS: 'IN_PROCESS',
  PROCESSING: 'IN_PROCESS',
  WIP: 'IN_PROCESS',
  FINISHED: 'FINISHED',
  DONE: 'FINISHED',
  COMPLETED: 'FINISHED',
  HOLD: 'HOLD',
  FROZEN: 'HOLD'
}

export function toBarcode(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'barcodeId'], '')),
    barcode: text(pick(raw, ['barcode', 'code', 'sn', 'barcodeNo'])),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode'])),
    materialName: text(pick(raw, ['materialName', 'productName'])),
    batchNo: text(pick(raw, ['batchNo', 'lotNo', 'batch'])),
    qty: num(pick(raw, ['qty', 'quantity'], 0)),
    unit: text(pick(raw, ['unit', 'uom'], 'PCS')),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    status: mapEnum(BARCODE_STATUS, pick(raw, ['status', 'state'], 'CREATED'), 'CREATED'),
    printedAt: text(pick(raw, ['printedAt', 'createdAt', 'printTime'], '')).slice(0, 19),
    operator: text(pick(raw, ['operator', 'operatorName', 'printedBy'], ''))
  }
}

export function toBarcodePage(payload) {
  const items = mapItems(payload, toBarcode)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      inProcess: num(pick(summary, ['inProcess'], items.filter(item => item.status === 'IN_PROCESS').length)),
      finished: num(pick(summary, ['finished'], items.filter(item => item.status === 'FINISHED').length)),
      hold: num(pick(summary, ['hold'], items.filter(item => item.status === 'HOLD').length)),
      qty: num(pick(summary, ['qty'], items.reduce((total, item) => total + item.qty, 0)))
    }
  }
}

export function toWipRow(raw = {}) {
  const inputQty = num(pick(raw, ['inputQty', 'planQty', 'quantity'], 0))
  const goodQty = num(pick(raw, ['goodQty', 'completedQty'], 0))
  const defectQty = num(pick(raw, ['defectQty'], 0))
  return {
    id: text(pick(raw, ['id', 'wipId'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode'])),
    materialName: text(pick(raw, ['materialName', 'productName'])),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    operationName: text(pick(raw, ['operationName', 'processName'], '')),
    inputQty,
    goodQty,
    defectQty,
    progress: ratio(pick(raw, ['progress', 'completionRate'], inputQty ? (goodQty + defectQty) / inputQty : 0)),
    status: mapEnum(DISPATCH_STATUS, pick(raw, ['status', 'state'], 'PENDING'), 'PENDING'),
    wipAgeHours: num(pick(raw, ['wipAgeHours', 'ageHours', 'stayHours'], 0)),
    planEnd: text(pick(raw, ['planEnd', 'plannedEnd'], '')).slice(0, 10)
  }
}

export function toWipView(payload) {
  const items = listOf(payload).map(toWipRow)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      orders: num(pick(summary, ['orders', 'total'], items.length)),
      active: num(pick(summary, ['active'], items.filter(item => item.status !== 'DONE').length)),
      inputQty: num(pick(summary, ['inputQty'], items.reduce((total, item) => total + item.inputQty, 0))),
      goodQty: num(pick(summary, ['goodQty'], items.reduce((total, item) => total + item.goodQty, 0))),
      defectQty: num(pick(summary, ['defectQty'], items.reduce((total, item) => total + item.defectQty, 0))),
      avgProgress: ratio(pick(summary, ['avgProgress'], 0)),
      delayed: num(pick(summary, ['delayed'], 0))
    }
  }
}

const ANDON_STATUS = {
  OPEN: 'OPEN',
  CREATED: 'OPEN',
  NEW: 'OPEN',
  ACK: 'ACK',
  ACKNOWLEDGED: 'ACK',
  PROCESSING: 'ACK',
  CLOSED: 'CLOSED',
  RESOLVED: 'CLOSED',
  DONE: 'CLOSED'
}

export function toAndon(raw = {}) {
  const raisedAt = text(pick(raw, ['raisedAt', 'createdAt', 'reportTime'], '')).slice(0, 19)
  const ackAt = text(pick(raw, ['ackAt', 'acknowledgedAt'], '')).slice(0, 19)
  return {
    id: text(pick(raw, ['id', 'andonId'], '')),
    andonNo: text(pick(raw, ['andonNo', 'no', 'code'])),
    type: mapEnum({
      EQUIPMENT: 'EQUIPMENT', MATERIAL: 'MATERIAL', QUALITY: 'QUALITY',
      PROCESS: 'PROCESS', SAFETY: 'SAFETY'
    }, pick(raw, ['type', 'andonType'], 'EQUIPMENT'), 'EQUIPMENT'),
    level: mapEnum({ HIGH: 'HIGH', MEDIUM: 'MEDIUM', LOW: 'LOW', 1: 'HIGH', 2: 'MEDIUM', 3: 'LOW' },
      pick(raw, ['level', 'severity'], 'MEDIUM'), 'MEDIUM'),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    equipmentCode: text(pick(raw, ['equipmentCode'], '')),
    equipmentName: text(pick(raw, ['equipmentName'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'], '')),
    description: text(pick(raw, ['description', 'content', 'remark'], '')),
    status: mapEnum(ANDON_STATUS, pick(raw, ['status', 'state'], 'OPEN'), 'OPEN'),
    raisedBy: text(pick(raw, ['raisedBy', 'reportedBy', 'createdBy'], '')),
    raisedAt,
    ackBy: text(pick(raw, ['ackBy', 'acknowledgedBy'], '')),
    ackAt,
    resolvedBy: text(pick(raw, ['resolvedBy', 'closedBy'], '')),
    resolvedAt: text(pick(raw, ['resolvedAt', 'closedAt'], '')).slice(0, 19),
    resolution: text(pick(raw, ['resolution', 'solution', 'closeRemark'], '')),
    responseMinutes: num(pick(raw, ['responseMinutes'], ackAt && raisedAt ? minutesBetween(raisedAt, ackAt) : 0))
  }
}

export function toAndonPage(payload) {
  const items = mapItems(payload, toAndon)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      open: num(pick(summary, ['open'], items.filter(item => item.status === 'OPEN').length)),
      ack: num(pick(summary, ['ack'], items.filter(item => item.status === 'ACK').length)),
      closed: num(pick(summary, ['closed'], items.filter(item => item.status === 'CLOSED').length)),
      high: num(pick(summary, ['high'], items.filter(item => item.level === 'HIGH' && item.status !== 'CLOSED').length)),
      avgResponseMinutes: num(pick(summary, ['avgResponseMinutes'], 0))
    }
  }
}

export function toExecutionDashboard(payload = {}) {
  const summary = payload.summary || {}
  return {
    summary: {
      planQty: num(pick(summary, ['planQty'], 0)),
      goodQty: num(pick(summary, ['goodQty'], 0)),
      defectQty: num(pick(summary, ['defectQty'], 0)),
      yieldRate: ratio(pick(summary, ['yieldRate'], 0)),
      completionRate: ratio(pick(summary, ['completionRate'], 0)),
      activeOrders: num(pick(summary, ['activeOrders'], 0)),
      openAndons: num(pick(summary, ['openAndons'], 0)),
      highAndons: num(pick(summary, ['highAndons'], 0)),
      operators: num(pick(summary, ['operators'], 0))
    },
    hourly: listOf(payload.hourly).map(item => ({
      hour: text(pick(item, ['hour', 'time', 'label'], '')),
      goodQty: num(pick(item, ['goodQty', 'output'], 0)),
      defectQty: num(pick(item, ['defectQty', 'defect'], 0))
    })),
    workCenters: listOf(payload.workCenters).map(item => ({
      workCenterCode: text(pick(item, ['workCenterCode', 'workCenter'], '')),
      workCenterName: text(pick(item, ['workCenterName', 'centerName'], '')),
      planQty: num(pick(item, ['planQty'], 0)),
      goodQty: num(pick(item, ['goodQty'], 0)),
      defectQty: num(pick(item, ['defectQty'], 0)),
      orders: num(pick(item, ['orders', 'orderCount'], 0)),
      progress: ratio(pick(item, ['progress'], 0))
    })),
    defects: listOf(payload.defects).map(item => ({
      reason: text(pick(item, ['reason', 'defectReason', 'code'], '')),
      qty: num(pick(item, ['qty', 'count'], 0))
    })),
    andons: listOf(payload.andons).map(toAndon)
  }
}

// ---------------------------------------------------------------- 质量管理
const INSPECTION_STATUS = {
  PENDING: 'PENDING',
  WAITING: 'PENDING',
  CREATED: 'PENDING',
  PASS: 'PASS',
  PASSED: 'PASS',
  ACCEPTED: 'PASS',
  QUALIFIED: 'PASS',
  FAIL: 'FAIL',
  FAILED: 'FAIL',
  REJECTED: 'FAIL',
  UNQUALIFIED: 'FAIL',
  CONCESSION: 'CONCESSION',
  CONCESSIONAL: 'CONCESSION',
  DEVIATION: 'CONCESSION'
}

export function toInspectionItem(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'itemId'], '')),
    name: text(pick(raw, ['name', 'itemName', 'inspectionItem'])),
    standard: text(pick(raw, ['standard', 'spec', 'requirement'], '')),
    method: text(pick(raw, ['method', 'inspectionMethod'], '')),
    unit: text(pick(raw, ['unit', 'uom'], '')),
    measured: text(pick(raw, ['measured', 'measuredValue', 'actualValue'], '')),
    result: mapEnum({ PASS: 'PASS', OK: 'PASS', FAIL: 'FAIL', NG: 'FAIL', NA: 'NA' },
      pick(raw, ['result', 'judge'], 'PASS'), 'PASS')
  }
}

export function toInspection(raw = {}) {
  const sampleSize = num(pick(raw, ['sampleSize', 'sampleQty'], 0))
  const rejectQty = num(pick(raw, ['rejectQty', 'defectQty', 'unqualifiedQty'], 0))
  return {
    id: text(pick(raw, ['id', 'inspectionId'], '')),
    inspectionNo: text(pick(raw, ['inspectionNo', 'no', 'code'])),
    type: mapEnum({ IQC: 'IQC', IPQC: 'IPQC', OQC: 'OQC' }, pick(raw, ['type', 'inspectionType'], 'IPQC'), 'IPQC'),
    materialCode: text(pick(raw, ['materialCode', 'productCode'])),
    materialName: text(pick(raw, ['materialName', 'productName'])),
    batchNo: text(pick(raw, ['batchNo', 'lotNo', 'batch'])),
    supplier: text(pick(raw, ['supplier', 'supplierName', 'vendor'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'], '')),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    lotSize: num(pick(raw, ['lotSize', 'lotQty'], 0)),
    sampleSize,
    aql: num(pick(raw, ['aql'], 1.0)),
    acceptQty: num(pick(raw, ['acceptQty', 'acceptedQty'], sampleSize - rejectQty)),
    rejectQty,
    status: mapEnum(INSPECTION_STATUS, pick(raw, ['status', 'state'], 'PENDING'), 'PENDING'),
    inspector: text(pick(raw, ['inspector', 'inspectorName', 'createdBy'], '')),
    createdAt: text(pick(raw, ['createdAt', 'inspectionTime'], '')).slice(0, 19),
    decidedAt: text(pick(raw, ['decidedAt', 'judgedAt', 'closedAt'], '')).slice(0, 19),
    comment: text(pick(raw, ['comment', 'judgeRemark', 'remark'], '')),
    items: listOf(pick(raw, ['items', 'inspectionItems', 'details'], [])).map(toInspectionItem)
  }
}

export function toInspectionPage(payload) {
  const items = mapItems(payload, toInspection)
  const summary = payload?.summary || {}
  const decided = items.filter(item => item.status !== 'PENDING')
  const accepted = decided.filter(item => ['PASS', 'CONCESSION'].includes(item.status))
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      pending: num(pick(summary, ['pending'], items.filter(item => item.status === 'PENDING').length)),
      pass: num(pick(summary, ['pass'], items.filter(item => item.status === 'PASS').length)),
      fail: num(pick(summary, ['fail'], items.filter(item => item.status === 'FAIL').length)),
      concession: num(pick(summary, ['concession'], items.filter(item => item.status === 'CONCESSION').length)),
      passRate: ratio(pick(summary, ['passRate'], decided.length ? accepted.length / decided.length : 0)),
      samples: num(pick(summary, ['samples'], items.reduce((total, item) => total + item.sampleSize, 0)))
    }
  }
}

export function toSamplingPlan(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'planId'], '')),
    level: text(pick(raw, ['level', 'inspectionLevel'], 'II')),
    lotRange: text(pick(raw, ['lotRange'], '')),
    lotFrom: num(pick(raw, ['lotFrom', 'lotSizeFrom'], 0)),
    lotTo: num(pick(raw, ['lotTo', 'lotSizeTo'], 0)),
    sampleSize: num(pick(raw, ['sampleSize', 'sampleQty'], 0)),
    aql: num(pick(raw, ['aql'], 1.0)),
    accept: num(pick(raw, ['accept', 'ac', 'acceptQty'], 0)),
    reject: num(pick(raw, ['reject', 're', 'rejectQty'], 0)),
    appliesTo: text(pick(raw, ['appliesTo', 'scope', 'remark'], ''))
  }
}

export function toSamplingPage(payload) {
  const items = listOf(payload).map(toSamplingPlan)
  return { items, total: items.length }
}

const NCR_STATUS = {
  OPEN: 'OPEN',
  CREATED: 'OPEN',
  NEW: 'OPEN',
  ANALYSIS: 'ANALYSIS',
  ANALYZING: 'ANALYSIS',
  ROOT_CAUSE: 'ANALYSIS',
  ACTION: 'ACTION',
  CORRECTIVE: 'ACTION',
  IMPLEMENTING: 'ACTION',
  CLOSED: 'CLOSED',
  DONE: 'CLOSED'
}

export function toNcr(raw = {}) {
  const eightD = listOf(pick(raw, ['eightD', 'steps', 'd8'], [])).map((item, index) => ({
    stage: text(pick(item, ['stage', 'code'], `D${index + 1}`)),
    title: text(pick(item, ['title', 'name'], '')),
    content: text(pick(item, ['content', 'description', 'detail'], '')),
    owner: text(pick(item, ['owner', 'assignee'], '')),
    date: text(pick(item, ['date', 'completedAt'], '')).slice(0, 10),
    done: item?.done === true || item?.completed === true || text(pick(item, ['status'], '')) === 'DONE'
  }))
  return {
    id: text(pick(raw, ['id', 'ncrId'], '')),
    ncrNo: text(pick(raw, ['ncrNo', 'no', 'code'])),
    source: text(pick(raw, ['source', 'sourceType'], 'IPQC')),
    inspectionNo: text(pick(raw, ['inspectionNo', 'inspectionCode'], '')),
    materialCode: text(pick(raw, ['materialCode', 'productCode'])),
    materialName: text(pick(raw, ['materialName', 'productName'])),
    batchNo: text(pick(raw, ['batchNo', 'lotNo'], '')),
    defectQty: num(pick(raw, ['defectQty', 'qty'], 0)),
    lotQty: num(pick(raw, ['lotQty', 'lotSize'], 0)),
    severity: mapEnum({ CRITICAL: 'CRITICAL', MAJOR: 'MAJOR', MINOR: 'MINOR' },
      pick(raw, ['severity', 'level'], 'MAJOR'), 'MAJOR'),
    status: mapEnum(NCR_STATUS, pick(raw, ['status', 'state'], 'OPEN'), 'OPEN'),
    title: text(pick(raw, ['title', 'subject', 'description'], '')),
    owner: text(pick(raw, ['owner', 'assignee', 'createdBy'], '')),
    createdAt: text(pick(raw, ['createdAt', 'openAt'], '')).slice(0, 19),
    dueDate: text(pick(raw, ['dueDate', 'targetDate'], '')).slice(0, 10),
    closedAt: text(pick(raw, ['closedAt'], '')).slice(0, 19),
    containment: text(pick(raw, ['containment', 'interimAction'], '')),
    rootCause: text(pick(raw, ['rootCause'], '')),
    corrective: text(pick(raw, ['corrective', 'correctiveAction'], '')),
    preventive: text(pick(raw, ['preventive', 'preventiveAction'], '')),
    eightD
  }
}

export function toNcrPage(payload) {
  const items = mapItems(payload, toNcr)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      open: num(pick(summary, ['open'], items.filter(item => item.status === 'OPEN').length)),
      analysis: num(pick(summary, ['analysis'], items.filter(item => item.status === 'ANALYSIS').length)),
      action: num(pick(summary, ['action'], items.filter(item => item.status === 'ACTION').length)),
      closed: num(pick(summary, ['closed'], items.filter(item => item.status === 'CLOSED').length)),
      overdue: num(pick(summary, ['overdue'], 0))
    }
  }
}

export function toTrace(raw = {}) {
  return {
    batchNo: text(pick(raw, ['batchNo', 'lotNo', 'batch'])),
    materialCode: text(pick(raw, ['materialCode', 'productCode'])),
    materialName: text(pick(raw, ['materialName', 'productName'])),
    qty: num(pick(raw, ['qty', 'quantity'], 0)),
    unit: text(pick(raw, ['unit', 'uom'], '')),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'], '')),
    workCenter: text(pick(raw, ['workCenter', 'workCenterName'], '')),
    status: text(pick(raw, ['status', 'state'], '')),
    supplier: text(pick(raw, ['supplier', 'supplierName'], '')),
    receivedAt: text(pick(raw, ['receivedAt', 'createdAt'], '')).slice(0, 19),
    operations: listOf(pick(raw, ['operations', 'processes', 'routes'], [])).map(item => ({
      seq: text(pick(item, ['seq', 'seqNo', 'sequence'], '')),
      name: text(pick(item, ['name', 'operationName', 'processName'], '')),
      workCenter: text(pick(item, ['workCenter', 'workCenterName', 'centerName'], '')),
      operator: text(pick(item, ['operator', 'operatorName'], '')),
      start: text(pick(item, ['start', 'startTime'], '')).slice(0, 19),
      end: text(pick(item, ['end', 'endTime'], '')).slice(0, 19),
      goodQty: num(pick(item, ['goodQty', 'qualifiedQty'], 0)),
      defectQty: num(pick(item, ['defectQty', 'unqualifiedQty'], 0)),
      equipment: text(pick(item, ['equipment', 'equipmentCode'], ''))
    })),
    materials: listOf(pick(raw, ['materials', 'inputMaterials', 'components'], [])).map(item => ({
      materialCode: text(pick(item, ['materialCode', 'componentCode'], '')),
      materialName: text(pick(item, ['materialName', 'componentName'], '')),
      batchNo: text(pick(item, ['batchNo', 'lotNo'], '')),
      supplier: text(pick(item, ['supplier', 'supplierName'], '')),
      qty: num(pick(item, ['qty', 'quantity'], 0))
    })),
    inspections: listOf(pick(raw, ['inspections', 'inspectionRecords'], [])).map(item => ({
      inspectionNo: text(pick(item, ['inspectionNo', 'no'], '')),
      type: text(pick(item, ['type', 'inspectionType'], '')),
      result: mapEnum(INSPECTION_STATUS, pick(item, ['result', 'status'], 'PENDING'), 'PENDING'),
      at: text(pick(item, ['at', 'time', 'createdAt'], '')).slice(0, 19),
      inspector: text(pick(item, ['inspector', 'inspectorName'], ''))
    })),
    shipments: listOf(pick(raw, ['shipments', 'outbounds'], [])).map(item => ({
      shipmentNo: text(pick(item, ['shipmentNo', 'no', 'deliveryNo'], '')),
      customer: text(pick(item, ['customer', 'customerName'], '')),
      qty: num(pick(item, ['qty', 'quantity'], 0)),
      date: text(pick(item, ['date', 'shipDate'], '')).slice(0, 10),
      status: text(pick(item, ['status', 'state'], ''))
    }))
  }
}

export function toSpcChart(raw = {}) {
  const values = pick(raw, ['points', 'values', 'samples'], [])
  const points = Array.isArray(values)
    ? values.map((item, index) => {
      const value = typeof item === 'number' ? item : num(pick(item, ['value', 'measuredValue'], 0))
      return {
        index: index + 1,
        value,
        outOfControl: typeof item === 'object' && item !== null
          ? Boolean(item.outOfControl ?? item.abnormal)
          : false
      }
    })
    : []
  const ucl = num(pick(raw, ['ucl', 'upperControlLimit'], 0))
  const lcl = num(pick(raw, ['lcl', 'lowerControlLimit'], 0))
  const marked = points.map(item => ({
    ...item,
    outOfControl: item.outOfControl || item.value > ucl || item.value < lcl
  }))
  return {
    key: text(pick(raw, ['key', 'chartKey', 'code'], '')),
    name: text(pick(raw, ['name', 'chartName', 'title'], '')),
    unit: text(pick(raw, ['unit', 'uom'], '')),
    chartType: text(pick(raw, ['chartType', 'type'], 'X̄-R')),
    workCenter: text(pick(raw, ['workCenter', 'workCenterName'], '')),
    equipment: text(pick(raw, ['equipment', 'equipmentCode'], '')),
    sampleSize: num(pick(raw, ['sampleSize', 'subgroupSize'], 5)),
    usl: num(pick(raw, ['usl', 'upperSpecLimit'], 0)),
    lsl: num(pick(raw, ['lsl', 'lowerSpecLimit'], 0)),
    cl: num(pick(raw, ['cl', 'centerLine'], 0)),
    ucl,
    lcl,
    sigma: num(pick(raw, ['sigma'], 0)),
    cp: num(pick(raw, ['cp'], 0)),
    cpk: num(pick(raw, ['cpk'], 0)),
    outOfControl: marked.filter(item => item.outOfControl).length,
    points: marked
  }
}

export function toSpcList(payload) {
  const items = listOf(payload).map(toSpcChart)
  return { items, total: items.length }
}

// ---------------------------------------------------------------- 设备与 TPM
const EQUIPMENT_STATUS = {
  RUNNING: 'RUNNING',
  ACTIVE: 'RUNNING',
  NORMAL: 'RUNNING',
  IDLE: 'IDLE',
  STANDBY: 'IDLE',
  MAINTENANCE: 'MAINTENANCE',
  MAINTAINING: 'MAINTENANCE',
  REPAIRING: 'MAINTENANCE',
  FAULT: 'FAULT',
  BREAKDOWN: 'FAULT',
  ERROR: 'FAULT',
  SCRAPPED: 'SCRAPPED',
  RETIRED: 'SCRAPPED'
}

export function toEquipmentAsset(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'equipmentId', 'assetId'], '')),
    code: text(pick(raw, ['code', 'equipmentCode', 'assetCode'])),
    name: text(pick(raw, ['name', 'equipmentName', 'assetName'])),
    model: text(pick(raw, ['model', 'spec', 'specification'], '')),
    category: text(pick(raw, ['category', 'type', 'categoryName'], '')),
    workCenterCode: text(pick(raw, ['workCenterCode', 'workCenter'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    location: text(pick(raw, ['location', 'position'], '')),
    status: mapEnum(EQUIPMENT_STATUS, pick(raw, ['status', 'state'], 'RUNNING'), 'RUNNING'),
    vendor: text(pick(raw, ['vendor', 'manufacturer', 'supplier'], '')),
    commissionedAt: text(pick(raw, ['commissionedAt', 'startDate', 'onlineDate'], '')).slice(0, 10),
    criticality: text(pick(raw, ['criticality', 'criticalLevel'], 'C')),
    mtbfHours: num(pick(raw, ['mtbfHours', 'mtbf'], 0)),
    mttrMinutes: num(pick(raw, ['mttrMinutes', 'mttr'], 0)),
    oee: ratio(pick(raw, ['oee'], 0)),
    owner: text(pick(raw, ['owner', 'ownerName'], ''))
  }
}

export function toEquipmentPage(payload) {
  const items = mapItems(payload, toEquipmentAsset)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      running: num(pick(summary, ['running'], items.filter(item => item.status === 'RUNNING').length)),
      idle: num(pick(summary, ['idle'], items.filter(item => item.status === 'IDLE').length)),
      maintenance: num(pick(summary, ['maintenance'], items.filter(item => item.status === 'MAINTENANCE').length)),
      fault: num(pick(summary, ['fault'], items.filter(item => item.status === 'FAULT').length)),
      critical: num(pick(summary, ['critical'], items.filter(item => item.criticality === 'A').length)),
      avgOee: ratio(pick(summary, ['avgOee'], items.length
        ? items.reduce((total, item) => total + item.oee, 0) / items.length
        : 0))
    }
  }
}

const MAINTENANCE_STATUS = {
  PENDING: 'PENDING',
  PLAN: 'PENDING',
  SCHEDULED: 'PENDING',
  OVERDUE: 'OVERDUE',
  DONE: 'DONE',
  COMPLETED: 'DONE',
  FINISHED: 'DONE'
}

export function toMaintenancePlan(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'planId'], '')),
    planNo: text(pick(raw, ['planNo', 'no', 'code'])),
    equipmentCode: text(pick(raw, ['equipmentCode', 'assetCode'], '')),
    equipmentName: text(pick(raw, ['equipmentName', 'assetName'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    type: mapEnum({ DAILY: 'DAILY', WEEKLY: 'WEEKLY', MONTHLY: 'MONTHLY' },
      pick(raw, ['type', 'planType', 'maintenanceType'], 'DAILY'), 'DAILY'),
    cycleDays: num(pick(raw, ['cycleDays', 'cycle'], 1)),
    nextDue: text(pick(raw, ['nextDue', 'nextDueDate', 'dueDate'], '')).slice(0, 10),
    status: mapEnum(MAINTENANCE_STATUS, pick(raw, ['status', 'state'], 'PENDING'), 'PENDING'),
    owner: text(pick(raw, ['owner', 'ownerName', 'assignee'], '')),
    lastDoneAt: text(pick(raw, ['lastDoneAt', 'lastExecuteAt'], '')).slice(0, 19),
    lastResult: text(pick(raw, ['lastResult', 'result'], '')),
    lastRemark: text(pick(raw, ['lastRemark', 'remark'], '')),
    items: listOf(pick(raw, ['items', 'checkItems', 'tasks'], [])).map(item => ({
      name: text(pick(item, ['name', 'itemName'], '')),
      standard: text(pick(item, ['standard', 'requirement', 'spec'], ''))
    }))
  }
}

export function toMaintenancePage(payload) {
  const items = mapItems(payload, toMaintenancePlan)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      pending: num(pick(summary, ['pending'], items.filter(item => item.status === 'PENDING').length)),
      overdue: num(pick(summary, ['overdue'], items.filter(item => item.status === 'OVERDUE').length)),
      done: num(pick(summary, ['done'], items.filter(item => item.status === 'DONE').length)),
      compliance: ratio(pick(summary, ['compliance'], items.length
        ? items.filter(item => item.status === 'DONE').length / items.length
        : 0))
    }
  }
}

const REPAIR_STATUS = {
  OPEN: 'OPEN',
  CREATED: 'OPEN',
  NEW: 'OPEN',
  PROCESSING: 'PROCESSING',
  REPAIRING: 'PROCESSING',
  IN_PROGRESS: 'PROCESSING',
  WAITING_PARTS: 'WAITING_PARTS',
  WAITING: 'WAITING_PARTS',
  DONE: 'DONE',
  CLOSED: 'DONE',
  FINISHED: 'DONE'
}

export function toRepairOrder(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'repairId', 'orderId'], '')),
    repairNo: text(pick(raw, ['repairNo', 'no', 'code'])),
    equipmentCode: text(pick(raw, ['equipmentCode', 'assetCode'], '')),
    equipmentName: text(pick(raw, ['equipmentName', 'assetName'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    faultType: text(pick(raw, ['faultType', 'category'], '')),
    level: mapEnum({ URGENT: 'URGENT', HIGH: 'URGENT', NORMAL: 'NORMAL', MEDIUM: 'NORMAL', PLAN: 'PLAN', LOW: 'PLAN' },
      pick(raw, ['level', 'priority'], 'NORMAL'), 'NORMAL'),
    description: text(pick(raw, ['description', 'faultDescription', 'content'], '')),
    reportedBy: text(pick(raw, ['reportedBy', 'createdBy', 'applicant'], '')),
    reportedAt: text(pick(raw, ['reportedAt', 'createdAt'], '')).slice(0, 19),
    status: mapEnum(REPAIR_STATUS, pick(raw, ['status', 'state'], 'OPEN'), 'OPEN'),
    assignee: text(pick(raw, ['assignee', 'owner', 'technician'], '')),
    downMinutes: num(pick(raw, ['downMinutes', 'downtimeMinutes'], 0)),
    solution: text(pick(raw, ['solution', 'closeRemark', 'resolution'], '')),
    closedAt: text(pick(raw, ['closedAt', 'finishedAt'], '')).slice(0, 19),
    partsUsed: listOf(pick(raw, ['partsUsed', 'parts'], [])).map(item => ({
      partNo: text(pick(item, ['partNo', 'code'], '')),
      name: text(pick(item, ['name', 'partName'], '')),
      qty: num(pick(item, ['qty', 'quantity'], 0))
    }))
  }
}

export function toRepairPage(payload) {
  const items = mapItems(payload, toRepairOrder)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      open: num(pick(summary, ['open'], items.filter(item => item.status === 'OPEN').length)),
      processing: num(pick(summary, ['processing'], items.filter(item => item.status === 'PROCESSING').length)),
      waitingParts: num(pick(summary, ['waitingParts'], items.filter(item => item.status === 'WAITING_PARTS').length)),
      done: num(pick(summary, ['done'], items.filter(item => item.status === 'DONE').length)),
      downMinutes: num(pick(summary, ['downMinutes'], items.reduce((total, item) => total + item.downMinutes, 0)))
    }
  }
}

export function toSparePart(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'partId'], '')),
    partNo: text(pick(raw, ['partNo', 'no', 'code'])),
    name: text(pick(raw, ['name', 'partName'], '')),
    spec: text(pick(raw, ['spec', 'specification', 'model'], '')),
    unit: text(pick(raw, ['unit', 'uom'], 'PCS')),
    stock: num(pick(raw, ['stock', 'stockQty', 'onHand'], 0)),
    safetyStock: num(pick(raw, ['safetyStock', 'minStock'], 0)),
    location: text(pick(raw, ['location', 'bin'], '')),
    unitPrice: num(pick(raw, ['unitPrice', 'price'], 0)),
    lastIssuedAt: text(pick(raw, ['lastIssuedAt', 'lastIssueAt'], '')).slice(0, 19),
    leadTimeDays: num(pick(raw, ['leadTimeDays', 'leadTime'], 0))
  }
}

export function toSparePage(payload) {
  const items = mapItems(payload, toSparePart)
  const summary = payload?.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'count'], items.length)),
    summary: {
      total: num(pick(summary, ['total'], items.length)),
      lowStock: num(pick(summary, ['lowStock'], items.filter(item => item.stock < item.safetyStock).length)),
      stockValue: num(pick(summary, ['stockValue'], items.reduce((total, item) => total + item.stock * item.unitPrice, 0))),
      issuedQty: num(pick(summary, ['issuedQty'], 0))
    }
  }
}

export function toSpareIssue(raw = {}) {
  return {
    id: text(pick(raw, ['id', 'issueId'], '')),
    issueNo: text(pick(raw, ['issueNo', 'no', 'code'])),
    partNo: text(pick(raw, ['partNo', 'partCode'], '')),
    partName: text(pick(raw, ['partName', 'name'], '')),
    qty: num(pick(raw, ['qty', 'quantity'], 0)),
    equipmentCode: text(pick(raw, ['equipmentCode'], '')),
    repairNo: text(pick(raw, ['repairNo'], '')),
    applicant: text(pick(raw, ['applicant', 'operator', 'createdBy'], '')),
    issuedAt: text(pick(raw, ['issuedAt', 'createdAt'], '')).slice(0, 19),
    status: text(pick(raw, ['status', 'state'], 'ISSUED'))
  }
}

export function toSpareIssuePage(payload) {
  const items = listOf(payload).map(toSpareIssue)
  return { items, total: items.length }
}

export function toDowntimeRecord(raw = {}) {
  const start = text(pick(raw, ['start', 'startTime', 'beginTime'], '')).slice(0, 19)
  const end = text(pick(raw, ['end', 'endTime'], '')).slice(0, 19)
  return {
    id: text(pick(raw, ['id', 'recordId'], '')),
    recordNo: text(pick(raw, ['recordNo', 'no', 'code'])),
    equipmentCode: text(pick(raw, ['equipmentCode', 'assetCode'], '')),
    equipmentName: text(pick(raw, ['equipmentName', 'assetName'], '')),
    workCenterName: text(pick(raw, ['workCenterName', 'centerName'], '')),
    reasonType: mapEnum({
      FAULT: 'FAULT', BREAKDOWN: 'FAULT', SETUP: 'SETUP', CHANGEOVER: 'SETUP',
      MATERIAL: 'MATERIAL', MAINTENANCE: 'MAINTENANCE', NO_ORDER: 'NO_ORDER'
    }, pick(raw, ['reasonType', 'type', 'category'], 'FAULT'), 'FAULT'),
    reason: text(pick(raw, ['reason', 'description'], '')),
    start,
    end,
    minutes: num(pick(raw, ['minutes', 'durationMinutes'], start && end ? minutesBetween(start, end) : 0)),
    orderNo: text(pick(raw, ['orderNo', 'workOrderNo'], '')),
    remark: text(pick(raw, ['remark', 'note'], ''))
  }
}

export function toDowntimeView(payload) {
  const items = listOf(payload).map(toDowntimeRecord)
  const byReason = {}
  items.forEach(item => {
    byReason[item.reasonType] = (byReason[item.reasonType] || 0) + item.minutes
  })
  return {
    items,
    total: items.length,
    summary: {
      total: items.length,
      minutes: items.reduce((total, item) => total + item.minutes, 0),
      byReason
    }
  }
}

export function toOeeView(payload = {}) {
  const rows = listOf(payload, ['items', 'rows', 'records']).map(item => ({
    equipmentCode: text(pick(item, ['equipmentCode', 'code'], '')),
    equipmentName: text(pick(item, ['equipmentName', 'name'], '')),
    workCenterName: text(pick(item, ['workCenterName', 'centerName'], '')),
    plannedMinutes: num(pick(item, ['plannedMinutes', 'planMinutes'], 0)),
    runMinutes: num(pick(item, ['runMinutes', 'actualMinutes'], 0)),
    availability: ratio(pick(item, ['availability', 'availabilityRate'], 0)),
    performance: ratio(pick(item, ['performance', 'performanceRate'], 0)),
    quality: ratio(pick(item, ['quality', 'qualityRate'], 0)),
    oee: ratio(pick(item, ['oee'], 0)),
    downtimeMinutes: num(pick(item, ['downtimeMinutes', 'downtime'], 0)),
    setupMinutes: num(pick(item, ['setupMinutes', 'changeoverMinutes'], 0)),
    speedLossMinutes: num(pick(item, ['speedLossMinutes', 'speedLoss'], 0)),
    defectQty: num(pick(item, ['defectQty'], 0)),
    planQty: num(pick(item, ['planQty'], 0))
  }))
  const summary = payload?.summary || {}
  const avg = key => (rows.length ? round(rows.reduce((total, item) => total + item[key], 0) / rows.length, 4) : 0)
  const worst = rows.slice().sort((left, right) => left.oee - right.oee)[0]
  return {
    rows,
    summary: {
      availability: ratio(pick(summary, ['availability'], avg('availability'))),
      performance: ratio(pick(summary, ['performance'], avg('performance'))),
      quality: ratio(pick(summary, ['quality'], avg('quality'))),
      oee: ratio(pick(summary, ['oee'], avg('oee'))),
      plannedMinutes: num(pick(summary, ['plannedMinutes'], rows.reduce((total, item) => total + item.plannedMinutes, 0))),
      runMinutes: num(pick(summary, ['runMinutes'], rows.reduce((total, item) => total + item.runMinutes, 0))),
      downtimeMinutes: num(pick(summary, ['downtimeMinutes'], rows.reduce((total, item) => total + item.downtimeMinutes, 0))),
      setupMinutes: num(pick(summary, ['setupMinutes'], rows.reduce((total, item) => total + item.setupMinutes, 0))),
      speedLossMinutes: num(pick(summary, ['speedLossMinutes'], rows.reduce((total, item) => total + item.speedLossMinutes, 0))),
      worstEquipment: text(pick(summary, ['worstEquipment'], worst ? worst.equipmentName : ''))
    }
  }
}
