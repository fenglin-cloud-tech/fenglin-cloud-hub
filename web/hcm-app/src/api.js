import { createMockTransport } from './mock/transport'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.hcm.mock'

/**
 * mock 开关（默认开启，显式切换）：
 * - 环境变量 VITE_HCM_MOCK=0 关闭
 * - URL ?hcmMock=0 / ?mock=0 关闭，=1 开启
 * - 界面右上角「演示数据 / 真实接口」写入 localStorage
 */
export function isMockEnabled() {
  const env = import.meta.env.VITE_HCM_MOCK
  if (env === '0' || env === 'false') {
    return false
  }
  if (typeof window === 'undefined') {
    return true
  }
  try {
    const search = new URLSearchParams(window.location.search)
    const flag = search.get('hcmMock') ?? search.get('mock')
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
  } catch {
    return true
  }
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
    if (value !== undefined && value !== null && value !== '') {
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

export function createApi({ token, tenantId, apiBase = BASE, mock = isMockEnabled(), transport } = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null

  async function request(path, { method = 'GET', body } = {}) {
    if (mockTransport) {
      return mockTransport.handle(path, { method, body })
    }
    const headers = { 'Content-Type': 'application/json' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    const response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const text = await response.text()
    let payload = null
    try {
      payload = text ? JSON.parse(text) : null
    } catch {
      payload = null
    }
    if (!response.ok) {
      const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
      error.code = payload?.code
      error.status = response.status
      throw error
    }
    if (payload === null && text) {
      throw new Error('组织人事接口返回非 JSON 数据，请确认网关与 /api/hcm 服务已就绪')
    }
    return unwrap(payload)
  }

  return {
    mock: Boolean(mockTransport),
    orgTree: () => request('/api/hcm/org/tree'),
    departments: (params = {}) => request(withQuery('/api/hcm/departments', params)),
    createDepartment: body => request('/api/hcm/departments', { method: 'POST', body }),
    updateDepartment: (id, body) => request(`/api/hcm/departments/${id}`, { method: 'PUT', body }),
    positions: (params = {}) => request(withQuery('/api/hcm/positions', params)),
    createPosition: body => request('/api/hcm/positions', { method: 'POST', body }),
    updatePosition: (id, body) => request(`/api/hcm/positions/${id}`, { method: 'PUT', body }),
    employees: (params = {}) => request(withQuery('/api/hcm/employees', params)),
    employee: id => request(`/api/hcm/employees/${id}`),
    createEmployee: body => request('/api/hcm/employees', { method: 'POST', body }),
    regularize: (id, body) => request(`/api/hcm/employees/${id}/regularize`, { method: 'POST', body }),
    transfer: (id, body) => request(`/api/hcm/employees/${id}/transfer`, { method: 'POST', body }),
    offboard: (id, body) => request(`/api/hcm/employees/${id}/offboard`, { method: 'POST', body }),
    timeline: id => request(`/api/hcm/employees/${id}/timeline`),
    metaOptions: () => request('/api/hcm/meta/options')
  }
}
