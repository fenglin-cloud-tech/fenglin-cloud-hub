// 制造域应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_MOM_MOCK=0、?momMock=0、界面右上角开关（localStorage fl.mom.mock）
// 真实模式的路径与请求体按 /api/mom/** 的 REST 约定实现，字段差异集中在 backend.js；
// 后端契约 mom.yaml 并行产出后将在此收敛，组件与视图模型不变。
import { createMockTransport } from './mock/transport'
import {
  toAps,
  toBom,
  toBomPage,
  toCapacity,
  toEcn,
  toEcnPage,
  toEcnRequest,
  toMps,
  toMpsPage,
  toMpsRequest,
  toMpsUpdateRequest,
  toMrpRequest,
  toMrpRun,
  toOperationRequest,
  toRouting,
  toWorkOrder,
  toWorkOrderPage
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.mom.mock'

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

  async function bomDetail(id) {
    if (mock) {
      return call(`/api/mom/boms/${id}`, {}, toBom)
    }
    // 契约未定：详情聚合按子资源容错拉取，缺失时回落到详情内嵌字段
    const [detail, versions, routing, ecns] = await Promise.all([
      request(`/api/mom/boms/${id}`),
      request(`/api/mom/boms/${id}/versions`).catch(() => null),
      request(`/api/mom/boms/${id}/routing`).catch(() => null),
      request(withQuery('/api/mom/ecns', { bomId: id })).catch(() => null)
    ])
    return toBom({
      ...(detail || {}),
      versions: versions ?? detail?.versions,
      route: routing ?? detail?.route,
      ecns: ecns?.items ?? ecns ?? detail?.ecns
    })
  }

  return {
    mock,

    // BOM 清单与详情
    boms: params => call(
      withQuery('/api/mom/boms', params),
      {},
      toBomPage
    ),
    bom: id => bomDetail(id),
    releaseBom: (id, body = {}) => call(
      `/api/mom/boms/${id}/release`,
      { method: 'POST', body },
      toBom
    ),

    // 工艺路线与工序参数
    routing: bomId => call(
      `/api/mom/boms/${bomId}/routing`,
      {},
      toRouting
    ),
    updateOperation: (bomId, operationId, body) => call(
      `/api/mom/boms/${bomId}/routing/operations/${operationId}`,
      { method: 'PUT', body: mock ? body : toOperationRequest(body) },
      toRouting
    ),
    releaseRoute: (bomId, body = {}) => call(
      `/api/mom/boms/${bomId}/routing/release`,
      { method: 'POST', body },
      toRouting
    ),

    // ECN 变更
    ecns: params => call(
      withQuery('/api/mom/ecns', params),
      {},
      toEcnPage
    ),
    createEcn: body => call(
      '/api/mom/ecns',
      { method: 'POST', body: mock ? body : toEcnRequest(body) },
      toEcn
    ),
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

    // MPS 主计划
    mpsList: params => call(
      withQuery('/api/mom/mps', params),
      {},
      toMpsPage
    ),
    createMps: body => call(
      '/api/mom/mps',
      { method: 'POST', body: mock ? body : toMpsRequest(body) },
      toMps
    ),
    updateMps: (id, body) => call(
      `/api/mom/mps/${id}`,
      { method: 'PUT', body: mock ? body : toMpsUpdateRequest(body) },
      toMps
    ),
    confirmMps: id => call(
      `/api/mom/mps/${id}/confirm`,
      { method: 'POST', body: {} },
      toMps
    ),

    // MRP 运算
    latestMrpRun: () => call('/api/mom/mrp/runs/latest', {}, toMrpRun),
    runMrp: params => call(
      '/api/mom/mrp/runs',
      { method: 'POST', body: mock ? params : toMrpRequest(params) },
      toMrpRun
    ),

    // 产能负荷
    capacity: () => call('/api/mom/capacity/load', {}, toCapacity),

    // APS 排程
    apsSchedule: () => call('/api/mom/aps/schedule', {}, toAps),
    rescheduleAps: () => call('/api/mom/aps/reschedule', { method: 'POST', body: {} }, toAps),

    // 工单下达
    workOrders: params => call(
      withQuery('/api/mom/work-orders', params),
      {},
      toWorkOrderPage
    ),
    releaseWorkOrder: id => call(
      `/api/mom/work-orders/${id}/release`,
      { method: 'POST', body: {} },
      toWorkOrder
    ),

    // 兼容旧视图的通用列表映射（保留给未来子资源）
    mapList
  }
}
