// 数据域应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_BI_MOCK=0、?biMock=0、界面右上角开关（localStorage fl.bi.mock）
import { createMockTransport } from './mock/transport'
import {
  toAssetPage,
  toDashboardDetail,
  toDashboardPage,
  toDatasetList,
  toGlossaryList,
  toMetricDetail,
  toMetricPage,
  toQualityRuleList,
  toQueryResult,
  toReport,
  toReportPage,
  toSubscription
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.bi.mock'

export function isMockEnabled() {
  const env = import.meta.env.VITE_BI_MOCK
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
    const flag = search.get('biMock') ?? search.get('mock')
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
  // 默认使用演示数据，真实模式必须显式切换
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
    const textContent = await response.text()
    let payload = null
    try {
      payload = textContent ? JSON.parse(textContent) : null
    } catch {
      payload = null
    }
    if (!response.ok) {
      const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
      error.code = payload?.code
      error.status = response.status
      throw error
    }
    if (payload === null && textContent) {
      throw new Error('数据域接口返回非 JSON 数据，请确认网关与 /api/bi 服务已就绪')
    }
    return unwrap(payload)
  }

  // mock 传输层直接返回视图模型；真实模式统一经 backend.js 适配
  async function call(path, options, adapter) {
    const data = await request(path, options)
    return mock ? data : (adapter ? adapter(data) : data)
  }

  return {
    mock,
    transport: mockTransport,

    meta: () => call('/api/bi/meta', {}, value => value),

    // 经营分析驾驶舱
    dashboards: params => call(
      withQuery('/api/bi/dashboards', {
        keyword: params?.keyword,
        status: params?.status,
        domain: params?.domain,
        page: params?.page,
        size: params?.size
      }),
      {},
      toDashboardPage
    ),
    dashboard: (id, filters = {}) => call(
      withQuery(`/api/bi/dashboards/${id}`, filters),
      {},
      toDashboardDetail
    ),
    refreshDashboard: (id, filters = {}) => call(
      withQuery(`/api/bi/dashboards/${id}/refresh`, filters),
      { method: 'POST', body: {} },
      toDashboardDetail
    ),
    publishDashboard: id => call(
      `/api/bi/dashboards/${id}/publish`,
      { method: 'POST', body: {} },
      toDashboardDetail
    ),

    // 自助分析
    datasets: () => call('/api/bi/datasets', {}, toDatasetList),
    dataset: id => call(`/api/bi/datasets/${id}`, {}, value => value),
    query: body => call('/api/bi/query', { method: 'POST', body }, toQueryResult),
    reports: params => call(
      withQuery('/api/bi/reports', {
        keyword: params?.keyword,
        page: params?.page,
        size: params?.size
      }),
      {},
      toReportPage
    ),
    saveReport: body => call('/api/bi/reports', { method: 'POST', body }, toReport),
    subscribeReport: (id, body) => call(
      `/api/bi/reports/${id}/subscriptions`,
      { method: 'POST', body },
      toSubscription
    ),
    reportResult: async report => {
      const data = await request('/api/bi/query', { method: 'POST', body: { datasetId: report.datasetId, ...report.query } })
      return mock ? data : toQueryResult(data)
    },

    // 指标与数据资产
    metrics: params => call(
      withQuery('/api/bi/metrics', {
        keyword: params?.keyword,
        domain: params?.domain,
        status: params?.status,
        page: params?.page,
        size: params?.size
      }),
      {},
      toMetricPage
    ),
    metric: id => call(`/api/bi/metrics/${id}`, {}, toMetricDetail),
    assets: params => call(
      withQuery('/api/bi/assets', {
        keyword: params?.keyword,
        type: params?.type,
        page: params?.page,
        size: params?.size
      }),
      {},
      toAssetPage
    ),
    qualityRules: params => call(
      withQuery('/api/bi/quality-rules', { keyword: params?.keyword, status: params?.status }),
      {},
      toQualityRuleList
    ),
    glossary: params => call(
      withQuery('/api/bi/glossary', { keyword: params?.keyword }),
      {},
      toGlossaryList
    )
  }
}
