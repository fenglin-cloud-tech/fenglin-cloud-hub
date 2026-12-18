// 制造域应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_MOM_MOCK=0、?momMock=0、界面右上角开关（localStorage fl.mom.mock）
// 真实模式路径与请求体严格对齐契约 ecosystem/contracts/openapi/mom.yaml（/api/mom/**）；
// 字段、枚举、百分比口径与聚合结构差异集中在 ./backend.js，组件与视图模型不变。
import { createMockTransport } from './mock/transport'
import {
  toAndon,
  toAndonPage,
  toApsView,
  toBarcodePage,
  toBom,
  toBomPage,
  toCapacityView,
  toDispatch,
  toDispatchPage,
  toDowntimeView,
  toEcn,
  toEcnPage,
  toEcnRequest,
  toEquipmentPage,
  toExecutionDashboard,
  toInspection,
  toInspectionPage,
  toMaintenancePage,
  toMaintenancePlan,
  toMps,
  toMpsListPage,
  toMpsRequest,
  toMrpRequest,
  toMrpRunDetail,
  toNcr,
  toNcrPage,
  toOeeView,
  toOperationUpdateRequest,
  toRepairOrder,
  toRepairPage,
  toReport,
  toReportPage,
  toRouting,
  toSamplingPage,
  toScheduleRequest,
  toSpareIssue,
  toSpareIssuePage,
  toSparePage,
  toSpcChart,
  toSpcList,
  toTrace,
  toWipView,
  toWorkOrder,
  toWorkOrderPage
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.mom.mock'

// 视图枚举 → 契约枚举
const BOM_STATUS_PARAM = { DRAFT: 'DRAFT', RELEASED: 'RELEASED', INACTIVE: 'OBSOLETE' }
const MPS_STATUS_PARAM = { DRAFT: 'DRAFT', CONFIRMED: 'RELEASED', CLOSED: 'CLOSED' }
const WORK_ORDER_STATUS_PARAM = { PLANNED: 'DRAFT', RELEASED: 'RELEASED', IN_PROGRESS: 'IN_PROGRESS', DONE: '' }

function versionLabel(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? `V${number}.0` : String(value || '')
}

/** 契约 Bom 只有直接组件行，结构层级需从多级树推导 */
function treeDepth(children = []) {
  if (!children.length) {
    return 0
  }
  return 1 + Math.max(...children.map(node => treeDepth(node.children)))
}

export function isMockEnabled() {
  const env = import.meta.env.VITE_MOM_MOCK
  if (env === '0' || env === 'false') {
    return false
  }
  if (env === '1' || env === 'true') {
    return true
  }
  if (typeof window === 'undefined') {
    return true
  }
  try {
    const search = new URLSearchParams(window.location.search)
    const flag = search.get('momMock') ?? search.get('mock')
    if (flag === '0' || flag === 'false') {
      return false
    }
    if (flag === '1' || flag === 'true') {
      return true
    }
    const stored = window.localStorage.getItem(MOCK_STORAGE_KEY)
    if (stored === '0') {
      return false
    }
    if (stored === '1') {
      return true
    }
  } catch {
    return true
  }
  // 默认演示数据；工作台以显式 mock 属性覆盖
  return true
}

export function persistMockEnabled(enabled) {
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // 隐私模式下忽略
  }
}

function withQuery(path, params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'ALL') {
      search.append(key, value)
    }
  })
  const text = search.toString()
  return text ? `${path}?${text}` : path
}

function unwrap(payload) {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return payload.data
  }
  return payload
}

function mapList(payload, mapper) {
  const items = Array.isArray(payload) ? payload : (payload?.items || payload?.records || payload?.list || [])
  return (items || []).map(mapper)
}

export function createApi({
  token,
  tenantId,
  userName = '',
  apiBase = BASE,
  mock = isMockEnabled(),
  transport
} = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null
  const cache = { plantId: '', materials: new Map() }

  async function request(path, { method = 'GET', body } = {}) {
    if (mockTransport && mockTransport.handles(path)) {
      return mockTransport.handle(path, { method, body, actor: userName })
    }
    const headers = { 'Content-Type': 'application/json' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    if (tenantId) {
      headers['X-FL-Tenant-Id'] = tenantId
    }
    const response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const raw = await response.text()
    let payload = null
    try {
      payload = raw ? JSON.parse(raw) : null
    } catch {
      payload = null
    }
    if (!response.ok) {
      const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
      error.code = payload?.code
      error.status = response.status
      throw error
    }
    if (payload === null && raw) {
      throw new Error('制造域接口返回非 JSON 数据，请确认网关与 /api/mom 服务已就绪')
    }
    return unwrap(payload)
  }

  // mock 传输层直接返回视图模型；真实模式统一经 backend.js 适配
  async function call(path, options, adapter) {
    const data = await request(path, options)
    return mock ? data : (adapter ? adapter(data) : data)
  }

  // ------------------------------------------------ 真实模式公共解析
  async function firstPlantId() {
    if (cache.plantId) {
      return cache.plantId
    }
    const plants = await request('/api/mom/plants')
    const plant = (plants || [])[0]
    if (!plant) {
      throw new Error('制造域未维护工厂主数据，无法创建主生产计划')
    }
    cache.plantId = plant.id
    return cache.plantId
  }

  async function materialByCode(code) {
    const keyword = String(code || '').trim()
    if (!keyword) {
      throw new Error('请填写物料编码')
    }
    if (cache.materials.has(keyword)) {
      return cache.materials.get(keyword)
    }
    const list = await request(withQuery('/api/mom/materials', { keyword }))
    const material = (list || []).find(item => item.code === keyword)
    if (!material) {
      throw new Error(`物料编码 ${keyword} 不存在，请先在制造主数据中维护`)
    }
    cache.materials.set(keyword, material)
    return material
  }

  /** 工艺路线按物料维护（契约无 /boms/{id}/routing 子资源） */
  async function routingRawOfBom(bomId) {
    const bom = await request(`/api/mom/boms/${bomId}`)
    const list = await request(withQuery('/api/mom/routings', { materialId: bom.materialId }))
    const rows = Array.isArray(list) ? list : []
    return {
      bom,
      routing: rows.find(item => item.status === 'DRAFT') || rows[0] || null
    }
  }

  async function latestRunId() {
    const runs = await request('/api/mom/mrp/runs')
    return (Array.isArray(runs) ? runs : [])[0]?.id || ''
  }

  async function bomDetail(id) {
    if (mock) {
      return call(`/api/mom/boms/${id}`, {}, toBom)
    }
    const detail = await request(`/api/mom/boms/${id}`)
    const [tree, versions, routingList, ecnList] = await Promise.all([
      request(`/api/mom/boms/${id}/tree`).catch(() => null),
      request(withQuery('/api/mom/boms', { materialId: detail?.materialId })).catch(() => null),
      request(withQuery('/api/mom/routings', { materialId: detail?.materialId })).catch(() => null),
      request('/api/mom/ecns').catch(() => null)
    ])
    const route = (routingList || []).find(item => item.status === 'RELEASED')
      || (routingList || [])[0] || null
    const detailLines = Array.isArray(detail?.lines) ? detail.lines : []
    const lineByCode = new Map(detailLines.map(line => [line.componentCode, line]))
    const groups = new Map()
    detailLines.forEach(line => {
      if (!line?.substituteGroup) {
        return
      }
      if (!groups.has(line.substituteGroup)) {
        groups.set(line.substituteGroup, [])
      }
      if (line.substitute) {
        groups.get(line.substituteGroup).push({
          materialCode: line.componentCode,
          materialName: line.componentName,
          priority: line.substituteRank,
          ratio: 100,
          remark: line.remark
        })
      }
    })
    // 多级树把替代料也当作组件行返回，视图按「主料 + 替代料标签」展示
    const attach = (node, level) => {
      const line = lineByCode.get(node.materialCode)
      return {
        ...node,
        id: `${level}-${node.materialCode}`,
        seq: String(level),
        substitutes: line?.substituteGroup && !line.substitute
          ? (groups.get(line.substituteGroup) || [])
          : [],
        children: (node.children || [])
          .filter(child => !lineByCode.get(child.materialCode)?.substitute)
          .map(child => attach(child, level + 1))
      }
    }
    const treeLines = (tree?.children || [])
      .filter(node => !lineByCode.get(node.materialCode)?.substitute)
      .map(node => attach(node, 1))
    return toBom({
      ...detail,
      name: detail?.materialName,
      version: versionLabel(detail?.version),
      lines: treeLines.length ? treeLines : detailLines,
      lineCount: detail?.lineCount,
      substituteCount: detailLines.filter(line => line.substitute).length,
      versions: (versions || []).map(item => ({
        version: versionLabel(item.version),
        status: item.status,
        effectiveFrom: item.effectiveFrom,
        releasedBy: item.releasedBy,
        description: item.description
      })),
      route: route ? { ...route, version: versionLabel(route.version) } : null,
      ecns: (ecnList || []).filter(item => item.targetBomId === id)
    })
  }

  return {
    mock,

    // BOM 清单与详情
    boms: async params => {
      if (mock) {
        return call(withQuery('/api/mom/boms', params), {}, toBomPage)
      }
      const list = await request(withQuery('/api/mom/boms', {
        keyword: params.keyword,
        materialId: params.materialId,
        status: BOM_STATUS_PARAM[params.status] || ''
      }))
      // 清单里的结构层级/替代料来自多级树与替代料行，最多补齐 12 条，避免逐条 N+1
      const items = await Promise.all((list || []).map(async (item, index) => {
        const substituteCount = (item.lines || []).filter(line => line.substitute).length
        if (index >= 12 || !(item.lines || []).length) {
          return { ...item, substituteCount }
        }
        const tree = await request(`/api/mom/boms/${item.id}/tree`).catch(() => null)
        return {
          ...item,
          substituteCount,
          levelCount: treeDepth(tree?.children || []) || undefined
        }
      }))
      return toBomPage(items)
    },
    bom: id => bomDetail(id),
    releaseBom: async (id, body = {}) => {
      if (mock) {
        return call(`/api/mom/boms/${id}/release`, { method: 'POST', body }, toBom)
      }
      await request(`/api/mom/boms/${id}/release`, { method: 'POST' })
      return bomDetail(id)
    },

    // 工艺路线与工序参数
    routing: async bomId => {
      if (mock) {
        return call(`/api/mom/boms/${bomId}/routing`, {}, toRouting)
      }
      const { routing } = await routingRawOfBom(bomId)
      if (!routing) {
        const error = new Error('该物料未维护工艺路线')
        error.status = 404
        throw error
      }
      return toRouting({ ...routing, bomId, version: versionLabel(routing.version) })
    },
    updateOperation: async (bomId, operationId, body) => {
      if (mock) {
        return call(`/api/mom/boms/${bomId}/routing/operations/${operationId}`,
          { method: 'PUT', body }, toRouting)
      }
      const { routing } = await routingRawOfBom(bomId)
      if (!routing) {
        throw new Error('该物料未维护工艺路线')
      }
      if (!(routing.operations || []).some(item => item.id === operationId)) {
        throw new Error('工序不存在或已被覆盖，请刷新后重试')
      }
      const updated = await request(`/api/mom/routings/${routing.id}`, {
        method: 'PUT',
        body: toOperationUpdateRequest(routing, operationId, body)
      })
      return toRouting({ ...updated, bomId, version: versionLabel(updated.version) })
    },
    releaseRoute: async (bomId, body = {}) => {
      if (mock) {
        return call(`/api/mom/boms/${bomId}/routing/release`, { method: 'POST', body }, toRouting)
      }
      const { routing } = await routingRawOfBom(bomId)
      if (!routing) {
        throw new Error('该物料未维护工艺路线')
      }
      const released = await request(`/api/mom/routings/${routing.id}/release`, { method: 'POST' })
      return toRouting({ ...released, bomId, version: versionLabel(released.version) })
    },

    // ECN 变更
    ecns: async params => {
      if (mock) {
        return call(withQuery('/api/mom/ecns', params), {}, toEcnPage)
      }
      const list = await request(withQuery('/api/mom/ecns', {
        keyword: params.keyword,
        status: params.status
      }))
      const items = params.type
        ? (list || []).filter(item => (item.changeType || 'BOM') === params.type)
        : (list || [])
      return toEcnPage(items)
    },
    createEcn: async body => {
      if (mock) {
        return call('/api/mom/ecns', { method: 'POST', body }, toEcn)
      }
      const bom = await request(`/api/mom/boms/${body.bomId}`)
      const created = await request('/api/mom/ecns', {
        method: 'POST',
        body: toEcnRequest(body, bom)
      })
      return toEcn(created)
    },
    submitEcn: id => call(
      `/api/mom/ecns/${id}/submit`,
      { method: 'POST', body: {} },
      toEcn
    ),
    decideEcn: (id, body = {}) => {
      const rejected = String(body.decision || 'APPROVE').toUpperCase().startsWith('REJECT')
      return call(
        `/api/mom/ecns/${id}/${rejected ? 'reject' : 'approve'}`,
        { method: 'POST', body: { comment: body.comment || '' } },
        toEcn
      )
    },
    applyEcn: id => call(
      `/api/mom/ecns/${id}/apply`,
      { method: 'POST', body: {} },
      toEcn
    ),

    // MPS 主计划
    mpsList: async params => {
      if (mock) {
        return call(withQuery('/api/mom/mps', params), {}, toMpsListPage)
      }
      const list = await request(withQuery('/api/mom/mps', {
        keyword: params.keyword,
        status: MPS_STATUS_PARAM[params.status] || '',
        plantId: params.plantId
      }))
      const page = toMpsListPage(list)
      if (!params.period) {
        return page
      }
      const items = page.items.filter(item => item.period === params.period)
      return { ...page, items, total: items.length }
    },
    createMps: async body => {
      if (mock) {
        return call('/api/mom/mps', { method: 'POST', body }, toMps)
      }
      const [material, plantId] = await Promise.all([materialByCode(body.materialCode), firstPlantId()])
      const created = await request('/api/mom/mps', {
        method: 'POST',
        body: toMpsRequest(body, material, plantId)
      })
      return toMps({ ...created, ...(created.lines || [])[0] })
    },
    updateMps: async (id, body) => {
      if (mock) {
        return call(`/api/mom/mps/${id}`, { method: 'PUT', body }, toMps)
      }
      // 契约只提供追加需求行 / 发布 / 关闭，没有需求行修改接口
      throw new Error('真实接口未提供 MPS 需求行修改（仅支持追加需求行、发布与关闭）')
    },
    confirmMps: async id => {
      if (mock) {
        return call(`/api/mom/mps/${id}/confirm`, { method: 'POST', body: {} }, toMps)
      }
      const released = await request(`/api/mom/mps/${id}/release`, { method: 'POST' })
      return toMps({ ...released, ...(released.lines || [])[0] })
    },

    // MRP 运算
    latestMrpRun: async () => {
      if (mock) {
        return call('/api/mom/mrp/runs/latest', {}, toMrpRunDetail)
      }
      const runs = await request('/api/mom/mrp/runs')
      const run = (Array.isArray(runs) ? runs : [])[0]
      if (!run) {
        const error = new Error('尚无 MRP 运行记录')
        error.status = 404
        throw error
      }
      return toMrpRunDetail(await request(`/api/mom/mrp/runs/${run.id}`))
    },
    runMrp: async params => {
      if (mock) {
        return call('/api/mom/mrp/runs', { method: 'POST', body: params }, toMrpRunDetail)
      }
      const released = await request(withQuery('/api/mom/mps', { status: 'RELEASED' }))
      const mps = (released || [])[0]
      if (!mps) {
        throw new Error('没有已发布的主生产计划，请先在 MPS 主计划确认计划')
      }
      return toMrpRunDetail(await request('/api/mom/mrp/runs', {
        method: 'POST',
        body: toMrpRequest(mps.id)
      }))
    },

    // 产能负荷
    capacity: async () => {
      if (mock) {
        return call('/api/mom/capacity/load', {}, toCapacityView)
      }
      return toCapacityView(await request('/api/mom/capacity/loads'))
    },

    // APS 排程
    apsSchedule: async () => {
      if (mock) {
        return call('/api/mom/aps/schedule', {}, toApsView)
      }
      const [schedules, orders] = await Promise.all([
        request('/api/mom/schedules'),
        request('/api/mom/production-orders').catch(() => [])
      ])
      return toApsView(schedules, orders)
    },
    rescheduleAps: async () => {
      if (mock) {
        return call('/api/mom/aps/reschedule', { method: 'POST', body: {} }, toApsView)
      }
      const runId = await latestRunId()
      if (!runId) {
        throw new Error('请先执行 MRP 运算，再按计划订单排程')
      }
      const [result, orders] = await Promise.all([
        request('/api/mom/schedules', { method: 'POST', body: toScheduleRequest(runId) }),
        request('/api/mom/production-orders').catch(() => [])
      ])
      return toApsView(result, orders)
    },

    // 工单下达
    workOrders: params => {
      if (mock) {
        return call(withQuery('/api/mom/work-orders', params), {}, toWorkOrderPage)
      }
      return call(withQuery('/api/mom/production-orders', {
        keyword: params.keyword,
        status: WORK_ORDER_STATUS_PARAM[params.status] || ''
      }), {}, toWorkOrderPage)
    },
    releaseWorkOrder: async id => {
      if (mock) {
        return call(`/api/mom/work-orders/${id}/release`, { method: 'POST', body: {} }, toWorkOrder)
      }
      return toWorkOrder(await request(`/api/mom/production-orders/${id}/release`, { method: 'POST' }))
    },

    // ------------------------------------------------ 车间执行
    executionDispatches: params => call(
      withQuery('/api/mom/execution/dispatches', {
        keyword: params.keyword,
        status: params.status,
        workCenter: params.workCenter,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toDispatchPage
    ),
    dispatchTask: (id, body = {}) => call(
      `/api/mom/execution/dispatches/${id}/dispatch`,
      { method: 'POST', body: { team: body.team, operator: body.operator, shift: body.shift } },
      toDispatch
    ),
    executionReports: params => call(
      withQuery('/api/mom/execution/reports', {
        keyword: params.keyword,
        page: params.page || 1,
        size: params.size || 50
      }),
      {},
      toReportPage
    ),
    submitReport: body => call(
      '/api/mom/execution/reports',
      {
        method: 'POST',
        body: {
          dispatchId: body.dispatchId,
          orderNo: body.orderNo,
          goodQty: Number(body.goodQty || 0),
          defectQty: Number(body.defectQty || 0),
          workHours: Number(body.workHours || 0),
          defectReason: body.defectReason || '',
          operator: body.operator || ''
        }
      },
      toReport
    ),
    barcodes: params => call(
      withQuery('/api/mom/execution/barcodes', {
        keyword: params.keyword,
        status: params.status,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toBarcodePage
    ),
    wipRows: params => call(
      withQuery('/api/mom/execution/wip', {
        keyword: params.keyword,
        status: params.status,
        workCenter: params.workCenter
      }),
      {},
      toWipView
    ),
    andons: params => call(
      withQuery('/api/mom/execution/andons', {
        keyword: params.keyword,
        status: params.status,
        type: params.type,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toAndonPage
    ),
    raiseAndon: body => call(
      '/api/mom/execution/andons',
      {
        method: 'POST',
        body: {
          type: body.type,
          level: body.level,
          workCenterCode: body.workCenterCode,
          workCenterName: body.workCenterName,
          equipmentCode: body.equipmentCode || '',
          equipmentName: body.equipmentName || '',
          orderNo: body.orderNo || '',
          description: body.description
        }
      },
      toAndon
    ),
    ackAndon: id => call(`/api/mom/execution/andons/${id}/ack`, { method: 'POST', body: {} }, toAndon),
    resolveAndon: (id, body = {}) => call(
      `/api/mom/execution/andons/${id}/resolve`,
      { method: 'POST', body: { resolution: body.resolution || '' } },
      toAndon
    ),
    executionDashboard: () => call('/api/mom/execution/dashboard', {}, toExecutionDashboard),

    // ------------------------------------------------ 质量管理
    qualityInspections: params => call(
      withQuery('/api/mom/quality/inspections', {
        keyword: params.keyword,
        type: params.type,
        status: params.status,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toInspectionPage
    ),
    qualityInspection: id => call(`/api/mom/quality/inspections/${id}`, {}, toInspection),
    judgeInspection: (id, body = {}) => call(
      `/api/mom/quality/inspections/${id}/judge`,
      {
        method: 'POST',
        body: {
          decision: body.decision,
          acceptQty: Number(body.acceptQty || 0),
          rejectQty: Number(body.rejectQty || 0),
          comment: body.comment || ''
        }
      },
      toInspection
    ),
    samplingPlans: () => call('/api/mom/quality/sampling-plans', {}, toSamplingPage),
    ncrs: params => call(
      withQuery('/api/mom/quality/ncrs', {
        keyword: params.keyword,
        status: params.status,
        severity: params.severity,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toNcrPage
    ),
    createNcr: body => call(
      '/api/mom/quality/ncrs',
      {
        method: 'POST',
        body: {
          inspectionId: body.inspectionId || '',
          inspectionNo: body.inspectionNo || '',
          source: body.source || '',
          materialCode: body.materialCode || '',
          materialName: body.materialName || '',
          batchNo: body.batchNo || '',
          defectQty: Number(body.defectQty || 0),
          lotQty: Number(body.lotQty || 0),
          severity: body.severity || 'MAJOR',
          title: body.title,
          owner: body.owner || '',
          dueDate: body.dueDate || '',
          containment: body.containment || ''
        }
      },
      toNcr
    ),
    advanceEightD: (id, body = {}) => call(
      `/api/mom/quality/ncrs/${id}/eightd`,
      {
        method: 'POST',
        body: {
          stage: body.stage,
          content: body.content || '',
          owner: body.owner || '',
          done: body.done !== false,
          date: body.date || ''
        }
      },
      toNcr
    ),
    batchTrace: batchNo => call(
      withQuery('/api/mom/quality/trace', { batchNo }),
      {},
      toTrace
    ),
    traceBatches: async () => {
      const data = await request('/api/mom/quality/trace/batches')
      const items = Array.isArray(data) ? data : (data?.items || [])
      return items.map(item => ({
        batchNo: item.batchNo || item.lotNo || '',
        materialName: item.materialName || item.productName || '',
        orderNo: item.orderNo || item.workOrderNo || '',
        status: item.status || item.state || ''
      }))
    },
    spcCharts: () => call('/api/mom/quality/spc', {}, toSpcList),
    spcChart: key => call(`/api/mom/quality/spc/${encodeURIComponent(key)}`, {}, toSpcChart),

    // ------------------------------------------------ 设备与 TPM
    equipmentAssets: params => call(
      withQuery('/api/mom/equipment/assets', {
        keyword: params.keyword,
        status: params.status,
        criticality: params.criticality
      }),
      {},
      toEquipmentPage
    ),
    maintenancePlans: params => call(
      withQuery('/api/mom/equipment/maintenance', {
        keyword: params.keyword,
        status: params.status,
        type: params.type,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toMaintenancePage
    ),
    executeMaintenance: (id, body = {}) => call(
      `/api/mom/equipment/maintenance/${id}/execute`,
      {
        method: 'POST',
        body: {
          result: body.result || 'OK',
          remark: body.remark || '',
          operator: body.operator || ''
        }
      },
      toMaintenancePlan
    ),
    repairOrders: params => call(
      withQuery('/api/mom/equipment/repairs', {
        keyword: params.keyword,
        status: params.status,
        level: params.level,
        page: params.page || 1,
        size: params.size || 100
      }),
      {},
      toRepairPage
    ),
    createRepair: body => call(
      '/api/mom/equipment/repairs',
      {
        method: 'POST',
        body: {
          equipmentCode: body.equipmentCode,
          faultType: body.faultType || '',
          level: body.level || 'NORMAL',
          description: body.description,
          assignee: body.assignee || ''
        }
      },
      toRepairOrder
    ),
    closeRepair: (id, body = {}) => call(
      `/api/mom/equipment/repairs/${id}/close`,
      {
        method: 'POST',
        body: {
          solution: body.solution || '',
          downMinutes: Number(body.downMinutes || 0),
          assignee: body.assignee || ''
        }
      },
      toRepairOrder
    ),
    spareParts: params => call(
      withQuery('/api/mom/equipment/spares', { keyword: params.keyword }),
      {},
      toSparePage
    ),
    spareIssues: () => call('/api/mom/equipment/spare-issues', {}, toSpareIssuePage),
    issueSpare: body => call(
      '/api/mom/equipment/spare-issues',
      {
        method: 'POST',
        body: {
          partNo: body.partNo,
          qty: Number(body.qty || 0),
          equipmentCode: body.equipmentCode || '',
          repairNo: body.repairNo || '',
          applicant: body.applicant || ''
        }
      },
      toSpareIssue
    ),
    downtimeRecords: params => call(
      withQuery('/api/mom/equipment/downtime', {
        keyword: params.keyword,
        reasonType: params.reasonType
      }),
      {},
      toDowntimeView
    ),
    oee: () => call('/api/mom/equipment/oee', {}, toOeeView),

    // 兼容旧视图的通用列表映射（保留给未来子资源）
    mapList
  }
}
