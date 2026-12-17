import { createMockTransport } from './mock/transport'
import { createAttendanceMockTransport } from './attendance/mock'
import { dateKey, monthKey } from './attendance/utils'
import {
  monthBounds,
  toAttendanceMeta,
  toCalendar,
  toClockRequest,
  toClockResult,
  toClose,
  toException,
  toExceptions,
  toLeave,
  toLeaveRequest,
  toLeaves,
  toOvertime,
  toOvertimeRequest,
  toOvertimes,
  toRecords,
  toResolveRequest,
  toScheduleRequest,
  toSchedules,
  toShift,
  toShiftPage,
  toShiftRequest,
  toSummary,
  toTeam,
  toToday
} from './attendance/backend'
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

  // 真实接口：统一经 attendance/backend.js 适配为与 mock 相同的视图模型
  let attendanceMetaCache = null
  async function loadAttendanceMeta() {
    if (!attendanceMetaCache) {
      const [meta, employees] = await Promise.all([
        request('/api/hcm/attendance/meta'),
        request(withQuery('/api/hcm/employees', { page: 1, size: 200 })).catch(() => null)
      ])
      attendanceMetaCache = toAttendanceMeta(meta, employees?.items || [])
    }
    return attendanceMetaCache
  }

  function statusParam(status) {
    if (!status || status === 'ALL') {
      return 'ALL'
    }
    return status === 'CANCELED' ? 'CANCELLED' : status
  }

  const attendanceReal = {
    attendanceMeta: () => loadAttendanceMeta(),
    attendanceToday: async () => {
      const today = await request('/api/hcm/attendance/today')
      const month = String(today?.date || '').slice(0, 7)
      const calendar = month
        ? await request(withQuery('/api/hcm/attendance/calendar', { month })).catch(() => null)
        : null
      return toToday(today, calendar)
    },
    clockAttendance: async body =>
      toClockResult(await request('/api/hcm/attendance/clock', {
        method: 'POST',
        body: toClockRequest(body)
      })),
    attendanceRecords: async (params = {}) => {
      const month = params.month || monthKey()
      const bounds = monthBounds(month)
      const query = { ...bounds }
      if (params.employeeId) {
        query.employeeId = params.employeeId
      }
      const [records, calendar] = await Promise.all([
        request(withQuery('/api/hcm/attendance/records', query)),
        request(withQuery('/api/hcm/attendance/calendar', {
          month,
          ...(params.employeeId ? { employeeId: params.employeeId } : {})
        })).catch(() => null)
      ])
      return toRecords(records, calendar, month)
    },
    attendanceCalendar: async (params = {}) => {
      const month = params.month || monthKey()
      const data = await request(withQuery('/api/hcm/attendance/calendar', { ...params, month }))
      return toCalendar(data, { ...params, month })
    },
    attendanceShifts: async () => toShiftPage(await request('/api/hcm/attendance/shifts')),
    createAttendanceShift: async body =>
      toShift(await request('/api/hcm/attendance/shifts', {
        method: 'POST',
        body: toShiftRequest(body)
      })),
    updateAttendanceShift: async (id, body) =>
      toShift(await request(`/api/hcm/attendance/shifts/${id}`, {
        method: 'PUT',
        body: toShiftRequest(body, id)
      })),
    attendanceSchedules: async (params = {}) => {
      const month = params.month || monthKey()
      const bounds = monthBounds(month)
      const query = { ...bounds }
      if (params.employeeId) {
        query.employeeId = params.employeeId
      }
      if (params.departmentId) {
        query.departmentId = params.departmentId
      }
      return toSchedules(await request(withQuery('/api/hcm/attendance/schedules', query)))
    },
    createAttendanceSchedule: async body =>
      toSchedules(await request('/api/hcm/attendance/schedules', {
        method: 'POST',
        body: toScheduleRequest(body)
      })).items,
    attendanceLeaves: async (params = {}) => {
      const query = { status: statusParam(params.status) }
      if (params.employeeId) {
        query.employeeId = params.employeeId
      }
      if (params.from) {
        query.from = params.from
      }
      if (params.to) {
        query.to = params.to
      }
      return toLeaves(await request(withQuery('/api/hcm/attendance/leaves', query)))
    },
    createAttendanceLeave: async body => {
      const meta = await loadAttendanceMeta()
      const type = (meta.leaveTypes || []).find(item =>
        item.value === body.type || item.id === body.type || item.id === body.leaveTypeId
      )
      if (!type?.id) {
        throw new Error('未找到假期类型，请刷新后重试')
      }
      return toLeave(await request('/api/hcm/attendance/leaves', {
        method: 'POST',
        body: toLeaveRequest(body, type.id)
      }))
    },
    approveAttendanceLeave: async (id, body = {}) =>
      toLeave(await request(`/api/hcm/attendance/leaves/${id}/approve`, { method: 'POST', body })),
    rejectAttendanceLeave: async (id, body = {}) =>
      toLeave(await request(`/api/hcm/attendance/leaves/${id}/reject`, { method: 'POST', body })),
    attendanceOvertimes: async (params = {}) => {
      const query = { status: statusParam(params.status) }
      if (params.employeeId) {
        query.employeeId = params.employeeId
      }
      return toOvertimes(await request(withQuery('/api/hcm/attendance/overtimes', query)))
    },
    createAttendanceOvertime: async body =>
      toOvertime(await request('/api/hcm/attendance/overtimes', {
        method: 'POST',
        body: toOvertimeRequest(body)
      })),
    approveAttendanceOvertime: async (id, body = {}) =>
      toOvertime(await request(`/api/hcm/attendance/overtimes/${id}/approve`, {
        method: 'POST',
        body
      })),
    rejectAttendanceOvertime: async (id, body = {}) =>
      toOvertime(await request(`/api/hcm/attendance/overtimes/${id}/reject`, {
        method: 'POST',
        body
      })),
    attendanceExceptions: async (params = {}) => {
      const query = { status: statusParam(params.status) }
      if (params.employeeId) {
        query.employeeId = params.employeeId
      }
      if (params.from) {
        query.from = params.from
      }
      if (params.to) {
        query.to = params.to
      }
      return toExceptions(await request(withQuery('/api/hcm/attendance/exceptions', query)))
    },
    appealAttendanceException: async (id, body) =>
      toException(await request(`/api/hcm/attendance/exceptions/${id}/appeal`, {
        method: 'POST',
        body
      })),
    resolveAttendanceException: async (id, body) =>
      toException(await request(`/api/hcm/attendance/exceptions/${id}/resolve`, {
        method: 'POST',
        body: toResolveRequest(body)
      })),
    attendanceSummary: async (params = {}) =>
      toSummary(await request(withQuery('/api/hcm/attendance/summary', {
        ...params,
        month: params.month || monthKey()
      }))),
    closeAttendanceSummary: async (month, body = {}) =>
      toClose(await request(`/api/hcm/attendance/summary/${month}/close`, {
        method: 'POST',
        body: { comment: body.operator || null }
      })),
    attendanceTeam: async (params = {}) => {
      const month = params.month || monthKey()
      const date = params.date || dateKey()
      const [team, leaves, overtimes, summary] = await Promise.all([
        request(withQuery('/api/hcm/attendance/team', { date })),
        request(withQuery('/api/hcm/attendance/leaves', { status: 'PENDING' })).catch(() => []),
        request(withQuery('/api/hcm/attendance/overtimes', { status: 'PENDING' })).catch(() => []),
        request(withQuery('/api/hcm/attendance/summary', { month })).catch(() => null)
      ])
      return toTeam(team, leaves, overtimes, summary)
    }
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
    ...attendanceReal,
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
