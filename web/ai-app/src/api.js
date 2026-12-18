// 智能域应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_AI_MOCK=0、?aiMock=0、界面右上角开关（localStorage fl.ai.mock）
import { createMockTransport } from './mock/transport'
import {
  toAnomalyDetail,
  toAnomalyList,
  toAssistantAnswer,
  toAssistantSession,
  toAssistantSessions,
  toAuditBatchResult,
  toAuditOverview,
  toAuditReviewResult,
  toAuditTicketDetail,
  toFollowUpResult,
  toForecastOverview,
  toForecastRunResult,
  toRiskCustomerDetail,
  toRiskOverview
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.ai.mock'

export function isMockEnabled() {
  const env = import.meta.env.VITE_AI_MOCK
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
    const flag = search.get('aiMock') ?? search.get('mock')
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
      throw new Error('智能域接口返回非 JSON 数据，请确认网关与 /api/ai 服务已就绪')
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

    // 经营预测
    forecast: params => call(
      withQuery('/api/ai/forecast/overview', {
        metric: params?.metric,
        dimension: params?.dimension,
        periods: params?.periods,
        modelId: params?.modelId
      }),
      {},
      toForecastOverview
    ),
    runForecast: body => call(
      '/api/ai/forecast/runs',
      { method: 'POST', body },
      toForecastRunResult
    ),

    // 风险预警
    riskCustomers: params => call(
      withQuery('/api/ai/risk/customers', {
        level: params?.level,
        owner: params?.owner,
        keyword: params?.keyword,
        page: params?.page,
        size: params?.size
      }),
      {},
      toRiskOverview
    ),
    riskCustomer: id => call(
      `/api/ai/risk/customers/${encodeURIComponent(id)}`,
      {},
      toRiskCustomerDetail
    ),
    followUpCustomer: (id, body) => call(
      `/api/ai/risk/customers/${encodeURIComponent(id)}/follow-ups`,
      { method: 'POST', body },
      toFollowUpResult
    ),
    anomalies: params => call(
      withQuery('/api/ai/risk/anomalies', {
        level: params?.level,
        status: params?.status,
        keyword: params?.keyword
      }),
      {},
      toAnomalyList
    ),
    anomaly: id => call(
      `/api/ai/risk/anomalies/${encodeURIComponent(id)}`,
      {},
      toAnomalyDetail
    ),

    // 智能审单
    auditOverview: params => call(
      withQuery('/api/ai/audit/overview', {
        status: params?.status,
        level: params?.level,
        type: params?.type,
        keyword: params?.keyword
      }),
      {},
      toAuditOverview
    ),
    auditTicket: id => call(
      `/api/ai/audit/tickets/${encodeURIComponent(id)}`,
      {},
      toAuditTicketDetail
    ),
    reviewTicket: (id, body) => call(
      `/api/ai/audit/tickets/${encodeURIComponent(id)}/review`,
      { method: 'POST', body },
      toAuditReviewResult
    ),
    batchReview: body => call(
      '/api/ai/audit/reviews/batch',
      { method: 'POST', body },
      toAuditBatchResult
    ),

    // 智能问答
    assistantSessions: () => call(
      '/api/ai/assistant/sessions',
      {},
      toAssistantSessions
    ),
    assistantSession: id => call(
      `/api/ai/assistant/sessions/${encodeURIComponent(id)}`,
      {},
      toAssistantSession
    ),
    ask: body => call(
      '/api/ai/assistant/ask',
      { method: 'POST', body },
      toAssistantAnswer
    )
  }
}
