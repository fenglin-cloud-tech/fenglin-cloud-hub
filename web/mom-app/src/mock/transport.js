// 本地 mock 传输层：与 /api/mom/** 的 REST 约定同形，返回与真实适配层一致的视图模型
// 通过 VITE_MOM_MOCK、?momMock=、localStorage fl.mom.mock 或界面开关显式切换
import { createSeed } from './data'
import { addDays, daysBetween, isWeekend, round, today } from '../format'

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function fail(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function splitPath(path) {
  const [rawPath, rawQuery = ''] = String(path).split('?')
  const query = {}
  new URLSearchParams(rawQuery).forEach((value, key) => {
    if (value !== '') {
      query[key] = value
    }
  })
  return { pathname: rawPath.replace(/\/+$/, ''), query }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 10000)}`
}

function nowText() {
  return new Date().toISOString().slice(0, 19)
}

function requireText(value, message) {
  if (!String(value || '').trim()) {
    throw fail(400, 'FL400400', message)
  }
  return String(value).trim()
}

function includesKeyword(keyword, values) {
  if (!keyword) {
    return true
  }
  const text = String(keyword).trim().toLowerCase()
  return values.some(value => String(value || '').toLowerCase().includes(text))
}

function paginate(items, query, defaultSize = 10) {
  const page = Math.max(1, Number(query.page) || 1)
  const size = Math.max(1, Number(query.size) || defaultSize)
  const start = (page - 1) * size
  return { items: items.slice(start, start + size), total: items.length, page, size }
}

function flattenLines(lines = [], depth = 1) {
  const rows = []
  lines.forEach(item => {
    rows.push({ ...item, depth })
    if (item.children?.length) {
      rows.push(...flattenLines(item.children, depth + 1))
    }
  })
  return rows
}

function bomStats(bom) {
  const flat = flattenLines(bom.lines || [])
  return {
    lineCount: flat.length,
    levelCount: flat.reduce((max, item) => Math.max(max, item.depth), 0),
    substituteCount: flat.reduce((total, item) => total + (item.substitutes?.length || 0), 0)
  }
}

function bomListItem(bom) {
  return {
    id: bom.id,
    bomNo: bom.bomNo,
    name: bom.name,
    materialCode: bom.materialCode,
    materialName: bom.materialName,
    spec: bom.spec,
    unit: bom.unit,
    version: bom.version,
    status: bom.status,
    effectDate: bom.effectDate,
    expiryDate: bom.expiryDate,
    plant: bom.plant,
    owner: bom.owner,
    scrapRate: bom.scrapRate,
    yieldRate: bom.yieldRate,
    description: bom.description,
    ...bomStats(bom)
  }
}

function routeSummary(route) {
  if (!route) {
    return null
  }
  return {
    id: route.id,
    code: route.code,
    name: route.name,
    version: route.version,
    status: route.status,
    effectDate: route.effectDate,
    owner: route.owner,
    operationCount: route.operations.length
  }
}

function buildMrpResults(state, params, runSeq) {
  const demandDate = params.demandDate || today()
  const includeInventory = params.includeInventory !== false
  const safetyStockMode = params.safetyStockMode || 'MATERIAL'
  const policy = params.lotPolicy || 'LOT_FOR_LOT'
  return state.mrpMaterials.map((base, index) => {
    const onHand = includeInventory ? base.onHand : 0
    const scheduledReceipts = includeInventory ? base.scheduledReceipts : 0
    const safetyStock = safetyStockMode === 'NONE' ? 0 : base.safetyStock
    const netRequirement = Math.max(0, base.grossRequirement + safetyStock - onHand - scheduledReceipts)
    let plannedOrderQty = netRequirement
    if (policy === 'FIXED' && netRequirement > 0) {
      plannedOrderQty = Math.ceil(netRequirement / 500) * 500
    }
    if (policy === 'WEEKLY' && netRequirement > 0) {
      plannedOrderQty = Math.ceil(netRequirement / 1000) * 1000
    }
    const orderDate = addDays(demandDate, -base.leadTimeDays)
    return {
      id: `mrp_${runSeq}_${index + 1}`,
      materialCode: base.materialCode,
      materialName: base.materialName,
      unit: base.unit,
      demandDate,
      grossRequirement: base.grossRequirement,
      onHand,
      scheduledReceipts,
      safetyStock,
      netRequirement: round(netRequirement, 0),
      plannedOrderQty,
      orderType: base.orderType,
      leadTimeDays: base.leadTimeDays,
      orderDate,
      source: base.source,
      shortage: plannedOrderQty > 0 && orderDate < today()
    }
  })
}

function mrpSummary(results) {
  return {
    materialCount: results.length,
    grossRequirement: results.reduce((total, item) => total + item.grossRequirement, 0),
    netRequirement: results.reduce((total, item) => total + item.netRequirement, 0),
    plannedOrderQty: results.reduce((total, item) => total + item.plannedOrderQty, 0),
    plannedOrders: results.filter(item => item.plannedOrderQty > 0).length,
    shortageItems: results.filter(item => item.shortage).length
  }
}

function buildMrpRun(state, params, runNo, createdAt, durationMs) {
  const runSeq = state.mrpRuns.length + 1
  const results = buildMrpResults(state, params, runSeq)
  return {
    id: `run_${Date.now().toString(36)}${runSeq}`,
    runNo,
    createdAt,
    durationMs,
    params,
    results,
    summary: mrpSummary(results)
  }
}

function scheduleSummary(schedule) {
  const tasks = schedule.rows.flatMap(row => row.tasks)
  return {
    workCenterCount: schedule.rows.length,
    taskCount: tasks.length,
    planned: tasks.filter(item => item.status === 'PLANNED').length,
    released: tasks.filter(item => item.status === 'RELEASED').length,
    inProgress: tasks.filter(item => item.status === 'IN_PROGRESS').length
  }
}

export function createMockTransport(seed = createSeed(), options = {}) {
  const latency = options.delay ?? 80
  const state = clone(seed)

  if (!state.mrpRuns.length) {
    const run = buildMrpRun(
      state,
      { ...state.mrpParams },
      'MRP-20261218-01',
      '2026-12-18T08:40:00',
      1280
    )
    state.mrpRuns.push(run)
  }

  function bomOf(id) {
    const bom = state.boms.find(item => item.id === id)
    if (!bom) {
      throw fail(404, 'FL404404', 'BOM 不存在')
    }
    return bom
  }

  function routeOfBom(bomId) {
    return state.routes.find(item => item.bomId === bomId)
  }

  function ecnOf(id) {
    const item = state.ecns.find(ecn => ecn.id === id)
    if (!item) {
      throw fail(404, 'FL404404', 'ECN 不存在')
    }
    return item
  }

  function bomDetail(bom) {
    const route = routeOfBom(bom.id)
    return {
      ...bom,
      ...bomStats(bom),
      route: routeSummary(route),
      ecns: state.ecns
        .filter(item => item.bomId === bom.id)
        .slice()
        .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    }
  }

  function routeDetail(route) {
    return {
      ...route,
      operationCount: route.operations.length,
      totalSetupMinutes: route.operations.reduce((total, item) => total + Number(item.setupMinutes || 0), 0),
      totalRunMinutes: route.operations.reduce((total, item) => total + Number(item.runMinutes || 0), 0),
      parameterCount: route.operations.reduce((total, item) => total + item.parameters.length, 0)
    }
  }

  function listBoms(query) {
    const source = state.boms.filter(item =>
      (query.status ? item.status === query.status : true)
      && includesKeyword(query.keyword, [item.bomNo, item.name, item.materialCode, item.materialName, item.owner, item.plant]))
    const summary = {
      total: state.boms.length,
      released: state.boms.filter(item => item.status === 'RELEASED').length,
      draft: state.boms.filter(item => item.status === 'DRAFT').length,
      inactive: state.boms.filter(item => item.status === 'INACTIVE').length,
      substituteCount: state.boms.reduce((total, item) => total + bomStats(item).substituteCount, 0),
      levelCount: state.boms.reduce((max, item) => Math.max(max, bomStats(item).levelCount), 0),
      avgScrapRate: round(
        state.boms.reduce((total, item) => total + Number(item.scrapRate || 0), 0) / (state.boms.length || 1),
        2
      )
    }
    return { ...paginate(source.map(bomListItem), query), summary }
  }

  function listEcns(query) {
    const source = state.ecns
      .filter(item => (query.status ? item.status === query.status : true))
      .filter(item => (query.type ? item.type === query.type : true))
      .filter(item => (query.bomId ? item.bomId === query.bomId : true))
      .filter(item => includesKeyword(query.keyword, [item.ecnNo, item.title, item.bomNo, item.bomName, item.applicant]))
      .slice()
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    const summary = {
      total: state.ecns.length,
      pending: state.ecns.filter(item => item.status === 'PENDING').length,
      approved: state.ecns.filter(item => item.status === 'APPROVED').length,
      rejected: state.ecns.filter(item => item.status === 'REJECTED').length,
      draft: state.ecns.filter(item => item.status === 'DRAFT').length
    }
    return { ...paginate(source, query), summary }
  }

  function listMps(query) {
    const source = state.mps
      .filter(item => (query.status ? item.status === query.status : true))
      .filter(item => (query.period ? item.period === query.period : true))
      .filter(item => includesKeyword(query.keyword, [item.mpsNo, item.materialCode, item.materialName, item.planner]))
      .slice()
      .sort((left, right) => String(left.demandDate).localeCompare(String(right.demandDate)))
    const summary = {
      total: state.mps.length,
      draft: state.mps.filter(item => item.status === 'DRAFT').length,
      confirmed: state.mps.filter(item => item.status === 'CONFIRMED').length,
      closed: state.mps.filter(item => item.status === 'CLOSED').length,
      plannedQty: state.mps.reduce((total, item) => total + Number(item.quantity || 0), 0),
      confirmedQty: state.mps
        .filter(item => item.status === 'CONFIRMED')
        .reduce((total, item) => total + Number(item.quantity || 0), 0)
    }
    return { ...paginate(source, query), summary }
  }

  function listWorkOrders(query) {
    const source = state.workOrders
      .filter(item => (query.status ? item.status === query.status : true))
      .filter(item => includesKeyword(query.keyword, [item.orderNo, item.materialCode, item.materialName, item.workCenterName]))
      .slice()
      .sort((left, right) => String(left.planStart).localeCompare(String(right.planStart)))
    const summary = {
      total: state.workOrders.length,
      planned: state.workOrders.filter(item => item.status === 'PLANNED').length,
      released: state.workOrders.filter(item => item.status === 'RELEASED').length,
      inProgress: state.workOrders.filter(item => item.status === 'IN_PROGRESS').length,
      done: state.workOrders.filter(item => item.status === 'DONE').length,
      pendingRelease: state.workOrders.filter(item => item.status === 'PLANNED').length
    }
    return { ...paginate(source, query), summary }
  }

  function capacityPayload() {
    const weeks = state.capacity.weeks
    const rows = state.capacity.rows.map(row => {
      const cells = weeks.map((week, index) => {
        const loadHours = row.loads[index] || 0
        const utilization = row.capacityHours ? loadHours / row.capacityHours : 0
        return {
          week: week.key,
          label: week.label,
          loadHours,
          capacityHours: row.capacityHours,
          utilization: round(utilization, 4),
          state: utilization > 1 ? 'OVER' : utilization >= 0.85 ? 'SATURATED' : 'IDLE'
        }
      })
      const totalLoad = cells.reduce((total, cell) => total + cell.loadHours, 0)
      const totalCapacity = row.capacityHours * weeks.length
      return {
        workCenterCode: row.workCenterCode,
        workCenterName: row.workCenterName,
        capacityHours: row.capacityHours,
        cells,
        totalLoad,
        totalCapacity,
        utilization: totalCapacity ? round(totalLoad / totalCapacity, 4) : 0
      }
    })
    const totalLoad = rows.reduce((total, row) => total + row.totalLoad, 0)
    const totalCapacity = rows.reduce((total, row) => total + row.totalCapacity, 0)
    const bottleneck = rows
      .slice()
      .sort((left, right) => right.utilization - left.utilization)[0]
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

  function nextMonday(value) {
    let date = String(value).slice(0, 10)
    while (isWeekend(date)) {
      date = addDays(date, 1)
    }
    return date
  }

  function apsPayload() {
    return {
      ...state.aps,
      summary: scheduleSummary(state.aps)
    }
  }

  function rescheduleAps() {
    const { from, to } = state.aps
    state.aps.rows = state.aps.rows.map(row => ({
      ...row,
      tasks: row.tasks.map(task => {
        const duration = daysBetween(task.start, task.end)
        if (!isWeekend(task.start) && !isWeekend(task.end)) {
          return task
        }
        let start = nextMonday(task.start)
        let end = addDays(start, duration)
        if (end > to) {
          // 窗口末端没有足够工作日时，向前回退到最近的工作日区间
          end = to
          while (isWeekend(end)) {
            end = addDays(end, -1)
          }
          start = addDays(end, -duration)
          while (isWeekend(start)) {
            start = addDays(start, -1)
          }
        }
        if (start < from) {
          start = from
        }
        return { ...task, start, end }
      })
    }))
    const suffix = String.fromCharCode(state.aps.version.charCodeAt(state.aps.version.length - 1) + 1)
    state.aps.version = `${state.aps.version.slice(0, -1)}${suffix}`
    state.aps.updatedAt = nowText()
    return apsPayload()
  }

  function createEcn(body, actor) {
    const bom = bomOf(requireText(body.bomId, '请选择关联 BOM'))
    const maxNo = state.ecns.reduce((max, item) => {
      const number = Number(String(item.ecnNo).replace(/\D/g, '').slice(-4))
      return Math.max(max, Number.isFinite(number) ? number : 0)
    }, 0)
    const item = {
      id: nextId('ecn'),
      ecnNo: `ECN-2026-${String(maxNo + 1).padStart(4, '0')}`,
      bomId: bom.id,
      bomNo: bom.bomNo,
      bomName: bom.name,
      type: body.type || 'BOM',
      title: requireText(body.title, '请填写变更标题'),
      reason: requireText(body.reason, '请填写变更原因'),
      applicant: actor || '当前用户',
      createdAt: nowText(),
      effectDate: body.effectDate || addDays(today(), 7),
      status: 'PENDING',
      approver: '',
      decidedAt: '',
      comment: '',
      impactLines: Number(body.impactLines || 0)
    }
    state.ecns.unshift(item)
    return item
  }

  async function routeRequest(pathname, query, method, body, actor) {
    // ---------------- BOM
    if (pathname === '/api/mom/boms' && method === 'GET') {
      return listBoms(query)
    }
    const bomMatch = pathname.match(/^\/api\/mom\/boms\/([^/]+)$/)
    if (bomMatch && method === 'GET') {
      return bomDetail(bomOf(bomMatch[1]))
    }
    const bomRelease = pathname.match(/^\/api\/mom\/boms\/([^/]+)\/release$/)
    if (bomRelease && method === 'POST') {
      const bom = bomOf(bomRelease[1])
      if (bom.status !== 'DRAFT') {
        throw fail(409, 'FL409101', '仅草稿 BOM 可发布')
      }
      bom.status = 'RELEASED'
      bom.effectDate = body?.effectDate || today()
      const version = bom.versions.find(item => item.version === bom.version)
      if (version) {
        version.status = 'RELEASED'
        version.effectDate = bom.effectDate
        version.releasedBy = actor || '当前用户'
      }
      return bomDetail(bom)
    }
    // ---------------- 工艺路线
    const routingMatch = pathname.match(/^\/api\/mom\/boms\/([^/]+)\/routing$/)
    if (routingMatch && method === 'GET') {
      const route = routeOfBom(routingMatch[1])
      if (!route) {
        throw fail(404, 'FL404404', '该 BOM 尚未维护工艺路线')
      }
      return routeDetail(route)
    }
    const operationMatch = pathname.match(/^\/api\/mom\/boms\/([^/]+)\/routing\/operations\/([^/]+)$/)
    if (operationMatch && method === 'PUT') {
      const route = routeOfBom(operationMatch[1])
      if (!route) {
        throw fail(404, 'FL404404', '该 BOM 尚未维护工艺路线')
      }
      if (route.status === 'INACTIVE') {
        throw fail(409, 'FL409102', '已停用工艺路线不可编辑')
      }
      const operation = route.operations.find(item => item.id === operationMatch[2])
      if (!operation) {
        throw fail(404, 'FL404404', '工序不存在')
      }
      if (body.setupMinutes !== undefined) {
        operation.setupMinutes = Number(body.setupMinutes)
      }
      if (body.runMinutes !== undefined) {
        operation.runMinutes = Number(body.runMinutes)
      }
      if (body.queueMinutes !== undefined) {
        operation.queueMinutes = Number(body.queueMinutes)
      }
      if (Array.isArray(body.parameters)) {
        operation.parameters = body.parameters
          .filter(item => String(item?.name || '').trim())
          .map(item => ({ name: String(item.name).trim(), value: String(item.value || '').trim() }))
      }
      return routeDetail(route)
    }
    const routeRelease = pathname.match(/^\/api\/mom\/boms\/([^/]+)\/routing\/release$/)
    if (routeRelease && method === 'POST') {
      const route = routeOfBom(routeRelease[1])
      if (!route) {
        throw fail(404, 'FL404404', '该 BOM 尚未维护工艺路线')
      }
      if (route.status !== 'DRAFT') {
        throw fail(409, 'FL409103', '仅草稿工艺路线可发布')
      }
      route.status = 'RELEASED'
      route.effectDate = body?.effectDate || today()
      return routeDetail(route)
    }
    // ---------------- ECN
    if (pathname === '/api/mom/ecns' && method === 'GET') {
      return listEcns(query)
    }
    if (pathname === '/api/mom/ecns' && method === 'POST') {
      return createEcn(body || {}, actor)
    }
    const ecnSubmit = pathname.match(/^\/api\/mom\/ecns\/([^/]+)\/submit$/)
    if (ecnSubmit && method === 'POST') {
      const item = ecnOf(ecnSubmit[1])
      if (item.status !== 'DRAFT') {
        throw fail(409, 'FL409104', '仅草稿 ECN 可提交审批')
      }
      item.status = 'PENDING'
      return item
    }
    const ecnDecision = pathname.match(/^\/api\/mom\/ecns\/([^/]+)\/(approve|reject)$/)
    if (ecnDecision && method === 'POST') {
      const item = ecnOf(ecnDecision[1])
      if (item.status !== 'PENDING') {
        throw fail(409, 'FL409105', '仅待审批 ECN 可执行审批')
      }
      item.status = ecnDecision[2] === 'approve' ? 'APPROVED' : 'REJECTED'
      item.approver = actor || '当前用户'
      item.decidedAt = nowText()
      item.comment = String(body?.comment || '')
      return item
    }
    const ecnApply = pathname.match(/^\/api\/mom\/ecns\/([^/]+)\/apply$/)
    if (ecnApply && method === 'POST') {
      const item = ecnOf(ecnApply[1])
      if (item.status !== 'APPROVED') {
        throw fail(409, 'FL409107', '仅审批通过的 ECN 可生效')
      }
      item.status = 'EFFECTIVE'
      item.effectiveAt = nowText()
      return item
    }
    // ---------------- MPS
    if (pathname === '/api/mom/mps' && method === 'GET') {
      return listMps(query)
    }
    if (pathname === '/api/mom/mps' && method === 'POST') {
      const period = requireText(body.period, '请选择计划期间')
      const sequence = state.mps.filter(item => item.period === period).length + 1
      const item = {
        id: nextId('mps'),
        mpsNo: `MPS-${period}-${String(sequence).padStart(2, '0')}`,
        materialCode: requireText(body.materialCode, '请填写物料编码'),
        materialName: requireText(body.materialName, '请填写物料名称'),
        unit: body.unit || '台',
        period,
        demandDate: requireText(body.demandDate, '请选择需求日期'),
        quantity: Number(body.quantity || 0),
        status: 'DRAFT',
        priority: body.priority || 'MEDIUM',
        planner: actor || body.planner || '当前用户',
        remark: String(body.remark || '')
      }
      if (!(item.quantity > 0)) {
        throw fail(400, 'FL400401', '计划数量必须大于 0')
      }
      state.mps.push(item)
      return item
    }
    const mpsMatch = pathname.match(/^\/api\/mom\/mps\/([^/]+)$/)
    if (mpsMatch && method === 'PUT') {
      const item = state.mps.find(mps => mps.id === mpsMatch[1])
      if (!item) {
        throw fail(404, 'FL404404', 'MPS 计划不存在')
      }
      if (item.status === 'CLOSED') {
        throw fail(409, 'FL409106', '已关闭计划不可编辑')
      }
      const allowed = ['quantity', 'demandDate', 'priority', 'remark', 'materialName', 'unit']
      allowed.forEach(key => {
        if (body[key] !== undefined) {
          item[key] = key === 'quantity' ? Number(body[key]) : body[key]
        }
      })
      if (!(Number(item.quantity) > 0)) {
        throw fail(400, 'FL400402', '计划数量必须大于 0')
      }
      return item
    }
    const mpsConfirm = pathname.match(/^\/api\/mom\/mps\/([^/]+)\/confirm$/)
    if (mpsConfirm && method === 'POST') {
      const item = state.mps.find(mps => mps.id === mpsConfirm[1])
      if (!item) {
        throw fail(404, 'FL404404', 'MPS 计划不存在')
      }
      if (item.status !== 'DRAFT') {
        throw fail(409, 'FL409107', '仅草稿计划可确认')
      }
      item.status = 'CONFIRMED'
      item.confirmedAt = nowText()
      return item
    }
    // ---------------- MRP
    if (pathname === '/api/mom/mrp/runs/latest' && method === 'GET') {
      return state.mrpRuns[state.mrpRuns.length - 1]
    }
    if (pathname === '/api/mom/mrp/runs' && method === 'POST') {
      const params = {
        demandDate: body?.demandDate || state.mrpParams.demandDate,
        horizonDays: Number(body?.horizonDays || state.mrpParams.horizonDays),
        lotPolicy: body?.lotPolicy || state.mrpParams.lotPolicy,
        includeInventory: body?.includeInventory !== false,
        safetyStockMode: body?.safetyStockMode || state.mrpParams.safetyStockMode,
        planScope: body?.planScope || state.mrpParams.planScope
      }
      const day = today().replace(/-/g, '')
      const sequence = state.mrpRuns.filter(item => item.runNo.includes(day)).length + 1
      const run = buildMrpRun(
        state,
        params,
        `MRP-${day}-${String(sequence).padStart(2, '0')}`,
        nowText(),
        620 + Math.floor(Math.random() * 900)
      )
      state.mrpRuns.push(run)
      return run
    }
    const mrpRun = pathname.match(/^\/api\/mom\/mrp\/runs\/([^/]+)$/)
    if (mrpRun && method === 'GET') {
      const run = state.mrpRuns.find(item => item.id === mrpRun[1])
      if (!run) {
        throw fail(404, 'FL404404', 'MRP 运行记录不存在')
      }
      return run
    }
    // ---------------- 产能 / APS
    if (pathname === '/api/mom/capacity/load' && method === 'GET') {
      return capacityPayload()
    }
    if (pathname === '/api/mom/aps/schedule' && method === 'GET') {
      return apsPayload()
    }
    if (pathname === '/api/mom/aps/reschedule' && method === 'POST') {
      return rescheduleAps()
    }
    // ---------------- 工单
    if (pathname === '/api/mom/work-orders' && method === 'GET') {
      return listWorkOrders(query)
    }
    const workOrderRelease = pathname.match(/^\/api\/mom\/work-orders\/([^/]+)\/release$/)
    if (workOrderRelease && method === 'POST') {
      const order = state.workOrders.find(item => item.id === workOrderRelease[1])
      if (!order) {
        throw fail(404, 'FL404404', '工单不存在')
      }
      if (order.status !== 'PLANNED') {
        throw fail(409, 'FL409108', '仅计划状态工单可下达')
      }
      order.status = 'RELEASED'
      order.releasedAt = nowText()
      order.releasedBy = actor || '当前用户'
      return order
    }
    throw fail(404, 'FL404404', `未实现的接口 ${method} ${pathname}`)
  }

  return {
    handles: path => String(path).startsWith('/api/mom'),
    async handle(path, { method = 'GET', body, actor = '当前用户' } = {}) {
      if (latency) {
        await delay(latency)
      }
      const { pathname, query } = splitPath(path)
      return routeRequest(pathname, query, String(method).toUpperCase(), body, actor)
    }
  }
}
