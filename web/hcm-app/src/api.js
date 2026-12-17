import { createMockTransport } from './mock/transport'
import { createAttendanceMockTransport } from './attendance/mock'
import {
  toDepartmentRequest,
  toDepartmentUpdate,
  toDirectoryPage,
  toEmployeeDetail,
  toEmployeePage,
  toMetaView,
  toOffboardRequest,
  toOnboardRequest,
  toOrgView,
  toPositionRequest,
  toPositionUpdate,
  toRegularizeRequest,
  toRosterQuery,
  toTransferRequest
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.hcm.mock'

/**
 * mock 开关（默认开启，显式切换）：
 * - 环境变量 VITE_HCM_MOCK=0 关闭
 * - URL ?hcmMock=0 / ?mock=0 关闭，=1 开启
 * - 界面右上角「演示数据 / 真实接口」写入 localStorage
 */
export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_HCM_MOCK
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
    if (stored === '1') {
      return true
    }
  } catch {
    return true
  }
  // 未显式指定时：由工作台嵌入且已有登录态 → 真实接口；独立预览无令牌 → 演示数据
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

export function createApi({ token, tenantId, apiBase = BASE, mock = isMockEnabled(), transport, attendanceTransport } = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null
  const attendanceMock = mock ? (attendanceTransport || createAttendanceMockTransport()) : null

  async function request(path, { method = 'GET', body } = {}) {
    if (attendanceMock && attendanceMock.handles(path)) {
      return attendanceMock.handle(path, { method, body })
    }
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

  // 考勤与排班：mock 与真实接口共用同一组路径，响应结构由后端契约约束
  const attendance = {
    attendanceMeta: () => request('/api/hcm/attendance/meta'),
    attendanceToday: () => request('/api/hcm/attendance/today'),
    clockAttendance: body => request('/api/hcm/attendance/clock', { method: 'POST', body }),
    attendanceRecords: (params = {}) => request(withQuery('/api/hcm/attendance/records', params)),
    attendanceCalendar: (params = {}) => request(withQuery('/api/hcm/attendance/calendar', params)),
    attendanceShifts: () => request('/api/hcm/attendance/shifts'),
    createAttendanceShift: body => request('/api/hcm/attendance/shifts', { method: 'POST', body }),
    updateAttendanceShift: (id, body) =>
      request(`/api/hcm/attendance/shifts/${id}`, { method: 'PUT', body }),
    attendanceSchedules: (params = {}) => request(withQuery('/api/hcm/attendance/schedules', params)),
    createAttendanceSchedule: body =>
      request('/api/hcm/attendance/schedules', { method: 'POST', body }),
    attendanceLeaves: (params = {}) => request(withQuery('/api/hcm/attendance/leaves', params)),
    createAttendanceLeave: body => request('/api/hcm/attendance/leaves', { method: 'POST', body }),
    approveAttendanceLeave: (id, body = {}) =>
      request(`/api/hcm/attendance/leaves/${id}/approve`, { method: 'POST', body }),
    rejectAttendanceLeave: (id, body = {}) =>
      request(`/api/hcm/attendance/leaves/${id}/reject`, { method: 'POST', body }),
    attendanceOvertimes: (params = {}) => request(withQuery('/api/hcm/attendance/overtimes', params)),
    createAttendanceOvertime: body =>
      request('/api/hcm/attendance/overtimes', { method: 'POST', body }),
    approveAttendanceOvertime: (id, body = {}) =>
      request(`/api/hcm/attendance/overtimes/${id}/approve`, { method: 'POST', body }),
    rejectAttendanceOvertime: (id, body = {}) =>
      request(`/api/hcm/attendance/overtimes/${id}/reject`, { method: 'POST', body }),
    attendanceExceptions: (params = {}) => request(withQuery('/api/hcm/attendance/exceptions', params)),
    appealAttendanceException: (id, body) =>
      request(`/api/hcm/attendance/exceptions/${id}/appeal`, { method: 'POST', body }),
    resolveAttendanceException: (id, body) =>
      request(`/api/hcm/attendance/exceptions/${id}/resolve`, { method: 'POST', body }),
    attendanceSummary: (params = {}) => request(withQuery('/api/hcm/attendance/summary', params)),
    closeAttendanceSummary: (month, body = {}) =>
      request(`/api/hcm/attendance/summary/${month}/close`, { method: 'POST', body }),
    attendanceTeam: (params = {}) => request(withQuery('/api/hcm/attendance/team', params))
  }

  // mock 数据已按视图模型构造，真实接口需经 backend.js 适配到同一套字段
  if (mockTransport) {
    return {
      mock: true,
      ...attendance,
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
      directory: (params = {}) => request(withQuery('/api/hcm/employees', { ...params, size: params.size || 100 })),
      metaOptions: () => request('/api/hcm/meta/options')
    }
  }

  return {
    mock: false,
    ...attendance,
    orgTree: async () => {
      const [tree, headcounts] = await Promise.all([
        request('/api/hcm/org/tree'),
        request('/api/hcm/headcount').catch(() => [])
      ])
      return toOrgView(tree, headcounts || [])
    },
    departments: (params = {}) => request(withQuery('/api/hcm/departments', params)),
    createDepartment: body =>
      request('/api/hcm/departments', { method: 'POST', body: toDepartmentRequest(body) }),
    updateDepartment: (id, body) =>
      request(`/api/hcm/departments/${id}`, { method: 'PUT', body: toDepartmentUpdate(body) }),
    positions: (params = {}) => request(withQuery('/api/hcm/positions', params)),
    createPosition: body =>
      request('/api/hcm/positions', { method: 'POST', body: toPositionRequest(body) }),
    updatePosition: (id, body) =>
      request(`/api/hcm/positions/${id}`, { method: 'PUT', body: toPositionUpdate(body) }),
    employees: async (params = {}) =>
      toEmployeePage(await request(withQuery('/api/hcm/employees', toRosterQuery(params)))),
    employee: async id => {
      const [detail, timeline] = await Promise.all([
        request(`/api/hcm/employees/${id}`),
        request(`/api/hcm/employees/${id}/timeline`).catch(() => ({ items: [] }))
      ])
      return toEmployeeDetail(detail, timeline?.items || [])
    },
    createEmployee: async body =>
      toEmployeeDetail(await request('/api/hcm/employees', { method: 'POST', body: toOnboardRequest(body) })),
    regularize: async (id, body) =>
      toEmployeeDetail(await request(`/api/hcm/employees/${id}/regularize`, {
        method: 'POST',
        body: toRegularizeRequest(body)
      })),
    transfer: async (id, body) =>
      toEmployeeDetail(await request(`/api/hcm/employees/${id}/transfer`, {
        method: 'POST',
        body: toTransferRequest(body)
      })),
    offboard: async (id, body) =>
      toEmployeeDetail(await request(`/api/hcm/employees/${id}/offboard`, {
        method: 'POST',
        body: toOffboardRequest(body)
      })),
    timeline: id => request(`/api/hcm/employees/${id}/timeline`),
    directory: async (params = {}) => toDirectoryPage(await request(withQuery('/api/hcm/directory', params))),
    metaOptions: async () => {
      await request('/api/hcm/meta/options').catch(() => null)
      return toMetaView()
    }
  }
}
