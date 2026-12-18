// 项目域应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_PM_MOCK=0、?pmMock=0、界面右上角开关（localStorage fl.pm.mock）
import { createMockTransport } from './mock/transport'
import {
  toApprovalRequest,
  toBaseline,
  toBillingPlan,
  toBudget,
  toChange,
  toChangeRequest,
  toCharter,
  toCharterRequest,
  toCost,
  toCostRequest,
  toFinance,
  toIssue,
  toIssueRequest,
  toMilestone,
  toProject,
  toProjectPage,
  toProjectQuery,
  toProjectRequest,
  toResource,
  toRevenue,
  toRevenueRequest,
  toTask,
  toTaskRequest,
  toTimesheet,
  toTimesheetQuery,
  toTimesheetRequest
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.pm.mock'

// 后端 /api/pm/meta 未就绪时的兜底选项，与契约枚举一致
const REAL_META = {
  managers: [],
  taskOwners: [],
  departments: ['交付中心', '产品研发中心', '行业解决方案部', '运维服务部', '企业服务部'],
  expenseCategories: ['差旅费', '会议费', '培训费', '外包服务', '办公费'],
  procurementCategories: ['服务器硬件', '第三方许可', '云资源', '实施外采', '测试设备']
}

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_PM_MOCK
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
    const flag = search.get('pmMock') ?? search.get('mock')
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
  // 未显式指定时：工作台嵌入且已有登录态 → 真实接口；独立预览无令牌 → 演示数据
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
      throw new Error('项目域接口返回非 JSON 数据，请确认网关与 /api/pm 服务已就绪')
    }
    return unwrap(payload)
  }

  // mock 传输层直接返回视图模型；真实模式统一经 backend.js 适配
  async function call(path, options, adapter) {
    const data = await request(path, options)
    return mock ? data : (adapter ? adapter(data) : data)
  }

  async function decide(path, body, adapter) {
    if (mock) {
      return call(path, { method: 'POST', body }, adapter)
    }
    // 契约未就绪：按 REST 约定拆分 approve / reject 动作接口
    const rejected = String(body?.decision || 'APPROVE').toUpperCase().startsWith('REJECT')
    return call(
      `${path}${rejected ? '/reject' : '/approve'}`,
      { method: 'POST', body: toApprovalRequest(body) },
      adapter
    )
  }

  return {
    mock,

    meta: () => (mock
      ? call('/api/pm/meta', {}, payload => payload)
      : request('/api/pm/meta').then(payload => ({ ...REAL_META, ...(payload || {}) }))
        .catch(() => REAL_META)),

    // 项目台账 / 立项
    projects: params => call(
      withQuery('/api/pm/projects', mock ? params : toProjectQuery(params)),
      {},
      toProjectPage
    ),
    project: id => call(`/api/pm/projects/${id}`, {}, toProject),
    createProject: body => call(
      '/api/pm/projects',
      { method: 'POST', body: mock ? body : toProjectRequest(body) },
      toProject
    ),
    updateProject: (id, body) => call(
      `/api/pm/projects/${id}`,
      { method: 'PUT', body: mock ? body : toProjectRequest(body) },
      toProject
    ),
    submitProject: id => call(
      `/api/pm/projects/${id}/submit`,
      { method: 'POST', body: {} },
      toProject
    ),
    approveProject: (id, body) => decide(`/api/pm/projects/${id}`, body, toProject),

    // 项目章程
    charter: id => call(`/api/pm/projects/${id}/charter`, {}, toCharter),
    saveCharter: (id, body) => call(
      `/api/pm/projects/${id}/charter`,
      { method: 'PUT', body: mock ? body : toCharterRequest(body) },
      toCharter
    ),

    // WBS 任务
    tasks: params => (params?.projectId
      ? call(
        withQuery(`/api/pm/projects/${params.projectId}/tasks`, mock ? params : { status: params.status, keyword: params.keyword }),
        {},
        payload => mapList(payload, toTask)
      )
      : call(withQuery('/api/pm/tasks', mock ? params : toTaskQuery(params)), {}, payload => mapList(payload, toTask))),
    createTask: (projectId, body) => call(
      `/api/pm/projects/${projectId}/tasks`,
      { method: 'POST', body: mock ? body : toTaskRequest(body) },
      toTask
    ),
    updateTask: (taskId, body) => call(
      `/api/pm/tasks/${taskId}`,
      { method: 'PUT', body: mock ? body : toTaskRequest(body) },
      toTask
    ),

    // 里程碑 / 基线 / 资源 / 预算
    milestones: projectId => call(
      `/api/pm/projects/${projectId}/milestones`,
      {},
      payload => mapList(payload, toMilestone)
    ),
    createMilestone: (projectId, body) => call(
      `/api/pm/projects/${projectId}/milestones`,
      { method: 'POST', body },
      toMilestone
    ),
    baselines: projectId => call(
      `/api/pm/projects/${projectId}/baselines`,
      {},
      payload => mapList(payload, toBaseline)
    ),
    createBaseline: (projectId, body) => call(
      `/api/pm/projects/${projectId}/baselines`,
      { method: 'POST', body },
      toBaseline
    ),
    resources: projectId => call(
      `/api/pm/projects/${projectId}/resources`,
      {},
      payload => mapList(payload, toResource)
    ),
    saveResources: (projectId, rows) => call(
      `/api/pm/projects/${projectId}/resources`,
      { method: 'PUT', body: { items: rows } },
      payload => mapList(payload, toResource)
    ),
    budget: projectId => call(
      `/api/pm/projects/${projectId}/budget`,
      {},
      toBudget
    ),
    saveBudget: (projectId, body) => call(
      `/api/pm/projects/${projectId}/budget`,
      { method: 'PUT', body },
      toBudget
    ),
    finance: projectId => call(
      `/api/pm/projects/${projectId}/finance`,
      {},
      toFinance
    ),

    // 工时
    timesheets: params => (mock
      ? call(withQuery('/api/pm/timesheets', params), {}, payload => ({
        items: (payload?.items || []).map(toTimesheet),
        total: payload?.total || 0
      }))
      : call(withQuery('/api/pm/timesheets', toTimesheetQuery(params)), {}, payload => ({
        items: mapList(payload, toTimesheet),
        total: payload?.total || mapList(payload, toTimesheet).length
      }))),
    createTimesheet: body => call(
      '/api/pm/timesheets',
      { method: 'POST', body: mock ? body : toTimesheetRequest(body) },
      toTimesheet
    ),
    submitTimesheet: id => call(
      `/api/pm/timesheets/${id}/submit`,
      { method: 'POST', body: {} },
      toTimesheet
    ),
    approveTimesheet: (id, body) => decide(`/api/pm/timesheets/${id}`, body, toTimesheet),

    // 问题与风险
    issues: projectId => call(
      `/api/pm/projects/${projectId}/issues`,
      {},
      payload => mapList(payload, toIssue)
    ),
    createIssue: (projectId, body) => call(
      `/api/pm/projects/${projectId}/issues`,
      { method: 'POST', body: mock ? body : toIssueRequest(body) },
      toIssue
    ),
    updateIssue: (issueId, body) => call(
      `/api/pm/issues/${issueId}`,
      { method: 'PUT', body: mock ? body : toIssueRequest(body) },
      toIssue
    ),

    // 变更请求
    changes: projectId => call(
      `/api/pm/projects/${projectId}/changes`,
      {},
      payload => mapList(payload, toChange)
    ),
    createChange: (projectId, body) => call(
      `/api/pm/projects/${projectId}/changes`,
      { method: 'POST', body: mock ? body : toChangeRequest(body) },
      toChange
    ),
    approveChange: (changeId, body) => decide(`/api/pm/changes/${changeId}`, body, toChange),

    // 成本
    costs: projectId => call(
      `/api/pm/projects/${projectId}/costs`,
      {},
      payload => mapList(payload, toCost)
    ),
    createCost: (projectId, body) => call(
      `/api/pm/projects/${projectId}/costs`,
      { method: 'POST', body: mock ? body : toCostRequest(body) },
      toCost
    ),

    // 收入确认
    revenues: projectId => call(
      `/api/pm/projects/${projectId}/revenues`,
      {},
      payload => mapList(payload, toRevenue)
    ),
    createRevenue: (projectId, body) => call(
      `/api/pm/projects/${projectId}/revenues`,
      { method: 'POST', body: mock ? body : toRevenueRequest(body) },
      toRevenue
    ),

    // 开票计划
    billingPlans: projectId => call(
      `/api/pm/projects/${projectId}/billing-plans`,
      {},
      payload => mapList(payload, toBillingPlan)
    ),
    updateBillingPlan: (id, body) => call(
      `/api/pm/billing-plans/${id}`,
      { method: 'PUT', body },
      toBillingPlan
    )
  }
}

function toTaskQuery(params = {}) {
  return {
    projectId: params.projectId || undefined,
    status: params.status && params.status !== 'ALL' ? params.status : undefined,
    keyword: params.keyword || undefined
  }
}
