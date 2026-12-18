// 合同接口客户端：默认演示数据，显式开关切换真实接口 /api/grc/**
// - 环境变量 VITE_GRC_MOCK=0/1
// - URL ?grcMock=0/1（兼容 ?mock=0/1）
// - 界面右上角开关写入 localStorage fl.grc.mock
// - 未显式指定时：工作台嵌入且已有登录态走真实接口，独立预览无令牌走演示数据
// 路径与 ecosystem/contracts/openapi/grc.yaml 预期布局保持一致（/api/grc/**）。
import { mockTransport } from './mock/transport'
import {
  toActionRequest,
  toAdvanceCaseRequest,
  toAuditAdvanceRequest,
  toAuditControls,
  toAuditIssues,
  toAuditPlan,
  toAuditPlans,
  toAuditRisks,
  toClause,
  toClauses,
  toConsultation,
  toConsultationRequest,
  toConsultations,
  toContract,
  toContractDetail,
  toContractPage,
  toContractRequest,
  toIpAssets,
  toIssueRectifyRequest,
  toLawyers,
  toLegalCase,
  toLegalCases,
  toLegalFees,
  toLegalRiskRequest,
  toLegalRisks,
  toLegalFeeRequest,
  toMeta,
  toOverview,
  toParties,
  toParty,
  toReminders,
  toTemplate,
  toTemplates,
  toWhistleAdvanceRequest,
  toWhistleCases,
  toWorkpapers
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
      throw new Error('治理接口返回非 JSON 数据，请确认网关与 /api/grc 服务已就绪')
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
      await request('/api/grc/reminders/scan', { method: 'POST', body: { withinDays: days } }),

    /* ---------- 法务与诉讼（契约待发布，按 REST 约定先行） ---------- */
    legalCases: async (params = {}) =>
      toLegalCases(await request(withQuery('/api/grc/legal/cases', params))),

    legalCase: async id => toLegalCase(await request(`/api/grc/legal/cases/${id}`)),

    advanceLegalCase: async (id, body = {}) =>
      toLegalCase(
        await request(`/api/grc/legal/cases/${id}/advance`, {
          method: 'POST',
          body: toAdvanceCaseRequest(body)
        })
      ),

    lawyers: async (params = {}) =>
      toLawyers(await request(withQuery('/api/grc/legal/lawyers', params))),

    consultations: async (params = {}) =>
      toConsultations(await request(withQuery('/api/grc/legal/consultations', params))),

    createConsultation: async body =>
      toConsultation(
        await request('/api/grc/legal/consultations', {
          method: 'POST',
          body: toConsultationRequest(body)
        })
      ),

    ipAssets: async (params = {}) =>
      toIpAssets(await request(withQuery('/api/grc/legal/ip-assets', params))),

    legalRisks: async (params = {}) =>
      toLegalRisks(await request(withQuery('/api/grc/legal/risks', params))),

    createLegalRisk: async body =>
      toLegalRisks(
        [await request('/api/grc/legal/risks', { method: 'POST', body: toLegalRiskRequest(body) })]
      )[0],

    legalFees: async (params = {}) =>
      toLegalFees(await request(withQuery('/api/grc/legal/fees', params))),

    createLegalFee: async body =>
      toLegalFees(
        { items: [await request('/api/grc/legal/fees', { method: 'POST', body: toLegalFeeRequest(body) })] }
      ).items[0],

    /* ---------- 内控与审计（契约待发布，按 REST 约定先行） ---------- */
    auditRisks: async (params = {}) =>
      toAuditRisks(await request(withQuery('/api/grc/audit/risk-matrix', params))),

    auditControls: async (params = {}) =>
      toAuditControls(await request(withQuery('/api/grc/audit/controls', params))),

    auditPlans: async (params = {}) =>
      toAuditPlans(await request(withQuery('/api/grc/audit/plans', params))),

    auditPlan: async id => toAuditPlan(await request(`/api/grc/audit/plans/${id}`)),

    advanceAuditPlan: async (id, body = {}) =>
      toAuditPlan(
        await request(`/api/grc/audit/plans/${id}/advance`, {
          method: 'POST',
          body: toAuditAdvanceRequest(body)
        })
      ),

    workpapers: async (params = {}) =>
      toWorkpapers(await request(withQuery('/api/grc/audit/workpapers', params))),

    auditIssues: async (params = {}) =>
      toAuditIssues(await request(withQuery('/api/grc/audit/issues', params))),

    rectifyAuditIssue: async (id, body = {}) =>
      toAuditIssues(
        {
          items: [
            await request(`/api/grc/audit/issues/${id}/rectify`, {
              method: 'POST',
              body: toIssueRectifyRequest(body)
            })
          ]
        }
      ).items[0],

    whistleCases: async (params = {}) =>
      toWhistleCases(await request(withQuery('/api/grc/audit/whistleblowing', params))),

    advanceWhistleCase: async (id, body = {}) =>
      toWhistleCases(
        [
          await request(`/api/grc/audit/whistleblowing/${id}/advance`, {
            method: 'POST',
            body: toWhistleAdvanceRequest(body)
          })
        ]
      )[0]
  }
}
