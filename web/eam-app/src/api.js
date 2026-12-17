// 固定资产接口客户端：默认演示数据，显式开关切换真实接口 /api/eam/**
// - 环境变量 VITE_EAM_MOCK=0/1
// - URL ?eamMock=0/1（兼容 ?mock=0/1）
// - 界面右上角开关写入 localStorage fl.eam.mock
// - 未显式指定时：工作台嵌入且已有登录态走真实接口，独立预览无令牌走演示数据
import { mockTransport } from './mock/transport'
import {
  toActionRequest,
  toAsset,
  toAssetPage,
  toAssetRequest,
  toCategoryRequest,
  toDepreciationPreview,
  toDepreciationRuns,
  toInventoryPlan,
  toInventoryPlans,
  toInventoryRequest,
  toLocationRequest,
  toMeta,
  toOverview
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.eam.mock'

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_EAM_MOCK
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
    const flag = search.get('eamMock') ?? search.get('mock')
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
  return !hasToken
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

export function createApi({ token, apiBase = BASE, mock = isMockEnabled(), transport } = {}) {
  const mockLayer = mock ? transport || mockTransport : null

  async function request(path, { method = 'GET', body } = {}) {
    if (mockLayer) {
      return mockLayer.handle(path, { method, body })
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
      throw new Error('固定资产接口返回非 JSON 数据，请确认网关与 /api/eam 服务已就绪')
    }
    return unwrap(payload)
  }

  return {
    mock: Boolean(mockLayer),

    metaOptions: async () => toMeta(await request('/api/eam/meta')),

    overview: async (period = '') => toOverview(await request(withQuery('/api/eam/overview', { period }))),

    assets: async (params = {}) =>
      toAssetPage(await request(withQuery('/api/eam/assets', params))),

    asset: async id => toAsset(await request(`/api/eam/assets/${id}`)),

    createAsset: async body =>
      toAsset(await request('/api/eam/assets', { method: 'POST', body: toAssetRequest(body) })),

    assetAction: async (id, action, body = {}) =>
      toAsset(
        await request(`/api/eam/assets/${id}/${action}`, {
          method: 'POST',
          body: toActionRequest(action, body)
        })
      ),

    depreciationPreview: async (period = '') =>
      toDepreciationPreview(
        await request(withQuery('/api/eam/depreciations/preview', { period }))
      ),

    depreciations: async (period = '') =>
      toDepreciationRuns(await request(withQuery('/api/eam/depreciations', { period }))),

    depreciationDetail: async id => request(`/api/eam/depreciations/${id}`),

    runDepreciation: async (period, operator = '') =>
      request('/api/eam/depreciations', { method: 'POST', body: { period, operator } }),

    inventories: async () => toInventoryPlans(await request('/api/eam/inventories')),

    inventoryPlan: async id =>
      toInventoryPlan(await request(`/api/eam/inventories/${id}`), { withTasks: true }),

    createInventory: async body =>
      toInventoryPlan(
        await request('/api/eam/inventories', { method: 'POST', body: toInventoryRequest(body) })
      ),

    checkInventoryTask: async (planId, taskId, body = {}) =>
      request(`/api/eam/inventories/${planId}/tasks/${taskId}/check`, { method: 'POST', body }),

    handleInventoryDifference: async (planId, taskId, body = {}) =>
      request(`/api/eam/inventories/${planId}/tasks/${taskId}/handle`, { method: 'POST', body }),

    categories: async () => (await request('/api/eam/categories'))?.items || [],

    createCategory: body =>
      request('/api/eam/categories', { method: 'POST', body: toCategoryRequest(body) }),

    updateCategory: (id, body) =>
      request(`/api/eam/categories/${id}`, { method: 'PUT', body: toCategoryRequest(body) }),

    locations: async () => (await request('/api/eam/locations'))?.items || [],

    createLocation: body =>
      request('/api/eam/locations', { method: 'POST', body: toLocationRequest(body) }),

    updateLocation: (id, body) =>
      request(`/api/eam/locations/${id}`, { method: 'PUT', body: toLocationRequest(body) })
  }
}
