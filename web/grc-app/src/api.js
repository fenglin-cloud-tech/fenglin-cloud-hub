// 合同接口客户端：默认演示数据，显式开关切换真实接口 /api/grc/**
// - 环境变量 VITE_GRC_MOCK=0/1
// - URL ?grcMock=0/1（兼容 ?mock=0/1）
// - 界面右上角开关写入 localStorage fl.grc.mock
// - 未显式指定时：工作台嵌入且已有登录态走真实接口，独立预览无令牌走演示数据
// 路径与 ecosystem/contracts/openapi/grc.yaml 预期布局保持一致（/api/grc/**）。
import { mockTransport } from './mock/transport'
import {
  toActionRequest,
  toClause,
  toClauses,
  toContract,
  toContractDetail,
  toContractPage,
  toContractRequest,
  toMeta,
  toOverview,
  toParties,
  toParty,
  toReminders,
  toTemplate,
  toTemplates
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.grc.mock'

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_GRC_MOCK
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
    const flag = search.get('grcMock') ?? search.get('mock')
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
      throw new Error('合同接口返回非 JSON 数据，请确认网关与 /api/grc 服务已就绪')
    }
    return unwrap(payload)
  }

  return {
    mock: Boolean(mockLayer),

    metaOptions: async () => toMeta(await request('/api/grc/meta/options')),

    overview: async () => toOverview(await request('/api/grc/overview')),

    contracts: async (params = {}) => {
      const { status, type, counterpartyId, owner, expireFrom, expireTo, ...rest } = params
      return toContractPage(
        await request(
          withQuery('/api/grc/contracts', {
            ...rest,
            type: type === 'ALL' ? '' : type,
            status: status === 'ALL' ? '' : status,
            counterpartyId,
            owner,
            expireFrom,
            expireTo
          })
        )
      )
    },

    contract: async id => toContractDetail(await request(`/api/grc/contracts/${id}`)),

    createContract: async body =>
      toContract(await request('/api/grc/contracts', { method: 'POST', body: toContractRequest(body) })),

    updateContract: async (id, body) =>
      toContract(
        await request(`/api/grc/contracts/${id}`, { method: 'PUT', body: toContractRequest(body) })
      ),

    contractAction: async (id, action, body = {}) => {
      // 契约中变更动作为 /changes，其余动作与动作名同名
      const path = action === 'change' ? 'changes' : action
      return toContract(
        await request(`/api/grc/contracts/${id}/${path}`, {
          method: 'POST',
          body: toActionRequest(action, body)
        })
      )
    },

    templates: async () => toTemplates(await request('/api/grc/templates')),

    clauses: async () => toClauses(await request('/api/grc/clauses')),

    createClause: async body =>
      toClause(await request('/api/grc/clauses', { method: 'POST', body })),

    parties: async () => toParties(await request('/api/grc/counterparties')),

    createParty: async body =>
      toParty(await request('/api/grc/counterparties', { method: 'POST', body })),

    reminders: async (days = 30) => toReminders(await request(withQuery('/api/grc/reminders', { days }))),

    scanReminders: async (days = 30) =>
      await request('/api/grc/reminders/scan', { method: 'POST', body: { withinDays: days } })
  }
}
