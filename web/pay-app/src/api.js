// 薪酬接口客户端：默认演示数据，显式开关切换真实接口 /api/pay/**
// - 环境变量 VITE_PAY_MOCK=0/1
// - URL ?payMock=0/1（兼容 ?mock=0/1）
// - 界面右上角开关写入 localStorage fl.pay.mock
// - 未显式指定时：工作台嵌入且已有登录态走真实接口，独立预览无令牌走演示数据
// 路径与 ecosystem/contracts/openapi/pay.yaml 预期布局保持一致（/api/pay/**）。
import { mockTransport } from './mock/transport'
import {
  toBankBatches,
  toEmployee,
  toEmployeePage,
  toEmployeeRequest,
  toOverview,
  toPayrollPeriods,
  toPayrollRows,
  toPayrollRun,
  toPayrollRuns,
  toPayslip,
  toPayslips,
  toSalaryItem,
  toSalaryItemRequest,
  toSalaryItems,
  toSocialConfig,
  toSocialConfigRequest,
  toTaxData,
  toActionResult
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.pay.mock'

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_PAY_MOCK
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
    const flag = search.get('payMock') ?? search.get('mock')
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

function fileNameFrom(disposition, fallback) {
  const text = String(disposition || '')
  const utf8 = text.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1])
    } catch {
      return utf8[1]
    }
  }
  const plain = text.match(/filename="?([^";]+)"?/i)
  return plain ? plain[1] : fallback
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
      throw new Error('薪酬接口返回非 JSON 数据，请确认网关与 /api/pay 服务已就绪')
    }
    return unwrap(payload)
  }

  async function download(path, fallbackName) {
    if (mockLayer) {
      return mockLayer.handle(path, { method: 'GET' })
    }
    const headers = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    const response = await fetch(`${apiBase}${path}`, { method: 'GET', headers })
    if (!response.ok) {
      throw new Error(`文件生成失败（HTTP ${response.status}）`)
    }
    return {
      fileName: fileNameFrom(response.headers.get('Content-Disposition'), fallbackName),
      content: await response.text()
    }
  }

  return {
    mock: Boolean(mockLayer),

    dashboard: async (period = '') => toOverview(await request(withQuery('/api/pay/dashboard', { period }))),

    employees: async (params = {}) => toEmployeePage(await request(withQuery('/api/pay/employees', params))),

    employee: async id => toEmployee(await request(`/api/pay/employees/${id}`)),

    updateSalary: async (id, body) =>
      toEmployee(
        await request(`/api/pay/employees/${id}/salary`, {
          method: 'PUT',
          body: toEmployeeRequest(body)
        })
      ),

    salaryItems: async () => toSalaryItems(await request('/api/pay/config/items')),

    createSalaryItem: async body =>
      toSalaryItem(
        await request('/api/pay/config/items', { method: 'POST', body: toSalaryItemRequest(body) })
      ),

    updateSalaryItem: async (id, body) =>
      toSalaryItem(
        await request(`/api/pay/config/items/${id}`, {
          method: 'PUT',
          body: toSalaryItemRequest(body)
        })
      ),

    socialConfig: async () => toSocialConfig(await request('/api/pay/config/social-insurance')),

    updateSocialConfig: async body =>
      toSocialConfig(
        await request('/api/pay/config/social-insurance', {
          method: 'PUT',
          body: toSocialConfigRequest(body)
        })
      ),

    payrollPeriods: async () => toPayrollPeriods(await request('/api/pay/payroll/periods')),

    payrollRuns: async (period = '') => toPayrollRuns(await request(withQuery('/api/pay/payroll/runs', { period }))),

    createPayrollRun: async period =>
      toPayrollRun(await request('/api/pay/payroll/runs', { method: 'POST', body: { period } })),

    payrollRows: async (runId, params = {}) =>
      toPayrollRows(await request(withQuery(`/api/pay/payroll/runs/${runId}/rows`, params))),

    payrollAction: async (runId, action, body = {}) =>
      toActionResult(
        await request(`/api/pay/payroll/runs/${runId}/${action}`, { method: 'POST', body })
      ),

    payslips: async (params = {}) => toPayslips(await request(withQuery('/api/pay/payslips', params))),

    payslip: async (id, params = {}) =>
      toPayslip(await request(withQuery(`/api/pay/payslips/${id}`, params))),

    exportPayslips: async (params = {}) =>
      download(withQuery('/api/pay/payslips/export', params), `工资条_${params.period || 'current'}.csv`),

    taxDetails: async (params = {}) =>
      toTaxData(await request(withQuery('/api/pay/tax/details', params))),

    bankBatches: async (period = '') =>
      toBankBatches(await request(withQuery('/api/pay/bank-files', { period }))),

    createBankBatch: async (period, bank = '招商银行') =>
      toBankBatches(
        { items: [await request('/api/pay/bank-files', { method: 'POST', body: { period, bank } })] }
      )[0],

    downloadBankFile: async (id, fileName = '代发工资.xls') =>
      download(`/api/pay/bank-files/${id}/download`, fileName)
  }
}
