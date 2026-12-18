import { createMockTransport } from './mock/transport'
import { createAttendanceMockTransport } from './attendance/mock'
import { createRecruitMockTransport } from './recruit/mock'
import { createPerformanceMockTransport } from './performance/mock'
import { createTrainingMockTransport } from './training/mock'
import {
  toCertificateList as toTrainingCertificateList,
  toCertificateView as toTrainingCertificateView,
  toCheckinList as toTrainingCheckinList,
  toCheckinView as toTrainingCheckinView,
  toComplianceList as toTrainingComplianceList,
  toComplianceView as toTrainingComplianceView,
  toCoursePage as toTrainingCoursePage,
  toCourseRequest as toTrainingCourseRequest,
  toCourseView as toTrainingCourseView,
  toEnrollmentList as toTrainingEnrollmentList,
  toEnrollmentRequest as toTrainingEnrollmentRequest,
  toEnrollmentView as toTrainingEnrollmentView,
  toExamList as toTrainingExamList,
  toInstructorList as toTrainingInstructorList,
  toInstructorRequest as toTrainingInstructorRequest,
  toInstructorView as toTrainingInstructorView,
  toPlanList as toTrainingPlanList,
  toPlanRequest as toTrainingPlanRequest,
  toPlanView as toTrainingPlanView,
  toQuestionList as toTrainingQuestionList,
  toQuestionRequest as toTrainingQuestionRequest,
  toQuestionView as toTrainingQuestionView,
  toSessionList as toTrainingSessionList,
  toSessionRequest as toTrainingSessionRequest,
  toSessionView as toTrainingSessionView,
  toTrainingRecordList
} from './training/backend'
import {
  toCandidateConvertRequest as toRecruitConvertRequest,
  toCandidateDetail as toRecruitCandidateDetail,
  toCandidatePage as toRecruitCandidatePage,
  toFeedbackRequest as toRecruitFeedbackRequest,
  toInterviewList as toRecruitInterviewList,
  toInterviewRequest as toRecruitInterviewRequest,
  toOfferList as toRecruitOfferList,
  toOfferRequest as toRecruitOfferRequest,
  toRequisitionDetail as toRecruitRequisitionDetail,
  toRequisitionPage as toRecruitRequisitionPage,
  toRequisitionRequest as toRecruitRequisitionRequest,
  toRequisitionStatusRequest as toRecruitRequisitionStatusRequest,
  toRequisitionUpdate as toRecruitRequisitionUpdate,
  toRequisitionView as toRecruitRequisitionView,
  toOfferView as toRecruitOfferView,
  toInterviewView as toRecruitInterviewView
} from './recruit/backend'
import {
  toCalibrationList as toPerfCalibrationList,
  toCalibrationRequest as toPerfCalibrationRequest,
  toCycleDetail as toPerfCycleDetail,
  toCycleList as toPerfCycleList,
  toCycleView as toPerfCycleView,
  toGoalList as toPerfGoalList,
  toGoalProgressRequest as toPerfGoalProgressRequest,
  toGoalRequest as toPerfGoalRequest,
  toGoalUpdate as toPerfGoalUpdate,
  toGoalView as toPerfGoalView,
  toReviewList as toPerfReviewList,
  toReviewSubmitRequest as toPerfReviewSubmitRequest,
  toReviewView as toPerfReviewView
} from './performance/backend'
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

export function createApi({
  token,
  tenantId,
  userName = '',
  apiBase = BASE,
  mock = isMockEnabled(),
  transport,
  attendanceTransport,
  recruitTransport,
  performanceTransport,
  trainingTransport
} = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null
  const attendanceMock = mock ? (attendanceTransport || createAttendanceMockTransport()) : null
  const recruitMock = mock ? (recruitTransport || createRecruitMockTransport()) : null
  const performanceMock = mock ? (performanceTransport || createPerformanceMockTransport()) : null
  const trainingMock = mock ? (trainingTransport || createTrainingMockTransport()) : null

  async function request(path, { method = 'GET', body } = {}) {
    if (trainingMock && trainingMock.handles(path)) {
      return trainingMock.handle(path, { method, body })
    }
    if (attendanceMock && attendanceMock.handles(path)) {
      return attendanceMock.handle(path, { method, body })
    }
    if (recruitMock && recruitMock.handles(path)) {
      return recruitMock.handle(path, { method, body })
    }
    if (performanceMock && performanceMock.handles(path)) {
      return performanceMock.handle(path, { method, body })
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

  // 招聘与人才：mock 与真实接口共用同一组 /api/hcm/recruit/** 路径
  const recruit = {
    recruitMeta: () => request('/api/hcm/recruit/meta'),
    requisitions: (params = {}) => request(withQuery('/api/hcm/recruit/requisitions', params)),
    requisition: id => request(`/api/hcm/recruit/requisitions/${id}`),
    createRequisition: body =>
      request('/api/hcm/recruit/requisitions', { method: 'POST', body }),
    updateRequisition: (id, body) =>
      request(`/api/hcm/recruit/requisitions/${id}`, { method: 'PUT', body }),
    candidates: (params = {}) => request(withQuery('/api/hcm/recruit/candidates', params)),
    candidate: id => request(`/api/hcm/recruit/candidates/${id}`),
    moveCandidateStage: (id, stage) =>
      request(`/api/hcm/recruit/candidates/${id}/stage`, { method: 'POST', body: { stage } }),
    advanceCandidate: id =>
      request(`/api/hcm/recruit/candidates/${id}/advance`, { method: 'POST', body: {} }),
    rejectCandidate: (id, body) =>
      request(`/api/hcm/recruit/candidates/${id}/reject`, { method: 'POST', body }),
    restoreCandidate: id =>
      request(`/api/hcm/recruit/candidates/${id}/restore`, { method: 'POST', body: {} }),
    convertCandidate: (id, body = {}) =>
      request(`/api/hcm/recruit/candidates/${id}/convert`, { method: 'POST', body }),
    interviews: (params = {}) => request(withQuery('/api/hcm/recruit/interviews', params)),
    scheduleInterview: body =>
      request('/api/hcm/recruit/interviews', { method: 'POST', body }),
    submitInterviewFeedback: (id, body) =>
      request(`/api/hcm/recruit/interviews/${id}/feedback`, { method: 'POST', body }),
    offers: (params = {}) => request(withQuery('/api/hcm/recruit/offers', params)),
    createOffer: body => request('/api/hcm/recruit/offers', { method: 'POST', body }),
    approveOffer: (id, body = {}) =>
      request(`/api/hcm/recruit/offers/${id}/approve`, { method: 'POST', body }),
    rejectOffer: (id, body) =>
      request(`/api/hcm/recruit/offers/${id}/reject`, { method: 'POST', body }),
    acceptOffer: (id, body = {}) =>
      request(`/api/hcm/recruit/offers/${id}/accept`, { method: 'POST', body })
  }

  // 契约无 /meta 与员工检索接口：招聘元数据复用组织人事选项，面试官按姓名匹配员工
  let employeeCache = null
  async function loadEmployees() {
    if (!employeeCache) {
      employeeCache = await request(withQuery('/api/hcm/employees', { page: 1, size: 100 }))
        .then(data => data?.items || [])
        .catch(() => [])
    }
    return employeeCache
  }

  async function employeeIdByName(name) {
    const keyword = String(name || '').trim()
    if (!keyword) {
      return null
    }
    const employees = await loadEmployees()
    const matched = employees.find(item => item.name === keyword)
      || employees.find(item => item.name && item.name.includes(keyword))
    return matched?.id || null
  }

  function decodeTokenSubject(value) {
    try {
      const payload = String(value || '').split('.')[1]
      if (!payload || typeof atob !== 'function') {
        return ''
      }
      const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
      const text = decodeURIComponent(Array.from(atob(normalized))
        .map(char => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''))
      return JSON.parse(text).sub || ''
    } catch {
      return ''
    }
  }

  // 当前登录人对应的员工档案（契约无 /me 接口，用令牌 sub 匹配 IAM 绑定）
  let selfEmployeeIdCache
  async function resolveSelfEmployeeId() {
    if (selfEmployeeIdCache !== undefined) {
      return selfEmployeeIdCache
    }
    const subject = decodeTokenSubject(token)
    const employees = await loadEmployees()
    const matched = (userName
      ? employees.find(item => item.iamAccount?.username === userName)
      : null)
      || (subject
        ? employees.find(item => item.iamAccount?.userId === subject)
          || employees.find(item => item.iamAccount?.username === subject)
        : null)
    selfEmployeeIdCache = matched?.id || null
    return selfEmployeeIdCache
  }

  const recruitReal = {
    recruitMeta: () => request('/api/hcm/meta/options'),
    requisitions: async (params = {}) =>
      toRecruitRequisitionPage(await request(withQuery('/api/hcm/recruit/requisitions', {
        status: params.status || 'ALL',
        departmentId: params.departmentId,
        keyword: params.keyword,
        page: params.page,
        size: params.size
      }))),
    requisition: async id => {
      const [detail, candidates, offers] = await Promise.all([
        request(`/api/hcm/recruit/requisitions/${id}`),
        request(withQuery('/api/hcm/recruit/candidates', { requisitionId: id, size: 100 })),
        request(withQuery('/api/hcm/recruit/offers', { size: 100 }))
      ])
      return toRecruitRequisitionDetail(detail, candidates, offers)
    },
    createRequisition: async body =>
      toRecruitRequisitionView(await request('/api/hcm/recruit/requisitions', {
        method: 'POST',
        body: toRecruitRequisitionRequest({
          ...body,
          code: body.code || `REQ-${Date.now().toString().slice(-10)}`
        })
      })),
    updateRequisition: async (id, body) => {
      if (body?.status) {
        return toRecruitRequisitionView(await request(
          `/api/hcm/recruit/requisitions/${id}/status`, {
            method: 'POST',
            body: toRecruitRequisitionStatusRequest(body.status)
          }))
      }
      const current = await request(`/api/hcm/recruit/requisitions/${id}`)
      const patch = toRecruitRequisitionUpdate(body)
      return toRecruitRequisitionView(await request(`/api/hcm/recruit/requisitions/${id}`, {
        method: 'PUT',
        body: {
          requisitionNo: current.requisitionNo,
          title: patch.title ?? current.title,
          departmentId: current.departmentId,
          positionId: current.positionId,
          headcount: patch.headcount ?? current.headcount,
          employmentType: patch.employmentType ?? current.employmentType,
          ownerEmployeeId: current.ownerEmployeeId ?? null,
          description: patch.description ?? current.description
        }
      }))
    },
    candidates: async (params = {}) => {
      const [page, offers] = await Promise.all([
        request(withQuery('/api/hcm/recruit/candidates', {
          requisitionId: params.requisitionId,
          stage: params.stage || 'ALL',
          keyword: params.keyword,
          page: params.page,
          size: params.size || 100
        })),
        request(withQuery('/api/hcm/recruit/offers', { size: 100 }))
      ])
      const mapped = toRecruitCandidatePage(page, offers)
      if (!params.includeRejected) {
        mapped.items = mapped.items.filter(item => item.status !== 'REJECTED')
      }
      return mapped
    },
    candidate: async id =>
      toRecruitCandidateDetail(await request(`/api/hcm/recruit/candidates/${id}`)),
    moveCandidateStage: async (id, stage) => {
      if (stage === 'ONBOARD') {
        throw new Error('候选人接受 Offer 后请通过「转员工」办理入职')
      }
      const detail = await recruitReal.moveCandidateStageRaw(id, stage)
      return detail.candidate
    },
    moveCandidateStageRaw: async (id, stage, reason) =>
      toRecruitCandidateDetail(await request(`/api/hcm/recruit/candidates/${id}/stage`, {
        method: 'POST',
        body: { stage, reason: reason || null }
      })),
    advanceCandidate: async id => {
      const detail = toRecruitCandidateDetail(await request(`/api/hcm/recruit/candidates/${id}`))
      const order = ['NEW', 'SCREENING', 'INTERVIEW', 'OFFER']
      const index = order.indexOf(detail.candidate.stage)
      if (index < 0 || index >= order.length - 1) {
        throw new Error('候选人已处于最后阶段，请通过「转员工」完成入职')
      }
      return recruitReal.moveCandidateStage(id, order[index + 1])
    },
    rejectCandidate: async (id, body = {}) => {
      const detail = await recruitReal.moveCandidateStageRaw(id, 'REJECTED', body.reason)
      return detail.candidate
    },
    restoreCandidate: async () => {
      throw new Error('候选人状态机不支持从已淘汰恢复，请重新录入候选人')
    },
    convertCandidate: async (id, body = {}) =>
      toRecruitCandidateDetail(await request(`/api/hcm/recruit/candidates/${id}/convert`, {
        method: 'POST',
        body: toRecruitConvertRequest(body)
      })),
    interviews: async (params = {}) => {
      const stages = ['INTERVIEW', 'OFFER', 'HIRED']
      const pages = await Promise.all(stages.map(stage =>
        request(withQuery('/api/hcm/recruit/candidates', { stage, size: 100 }))))
      const candidates = pages.flatMap(page => page?.items || [])
      const lists = await Promise.all(candidates.map(item =>
        request(`/api/hcm/recruit/candidates/${item.id}/interviews`).catch(() => [])))
      const mapped = toRecruitInterviewList(lists.flatMap(list => (Array.isArray(list) ? list : [])), {
        items: candidates
      })
      if (params.status && params.status !== 'ALL') {
        mapped.items = mapped.items.filter(item => item.status === params.status)
      }
      return mapped
    },
    scheduleInterview: async body => {
      const interviewerEmployeeId = body.interviewerEmployeeId
        || await employeeIdByName(body.interviewer)
      return toRecruitInterviewView(await request(
        `/api/hcm/recruit/candidates/${body.candidateId}/interviews`, {
          method: 'POST',
          body: toRecruitInterviewRequest({ ...body, interviewerEmployeeId })
        }))
    },
    submitInterviewFeedback: async (id, body) =>
      toRecruitInterviewView(await request(`/api/hcm/recruit/interviews/${id}/feedback`, {
        method: 'POST',
        body: toRecruitFeedbackRequest(body)
      })),
    offers: async (params = {}) =>
      toRecruitOfferList(await request(withQuery('/api/hcm/recruit/offers', {
        status: params.status || 'ALL',
        page: params.page,
        size: params.size || 100
      }))),
    createOffer: async body => {
      const detail = toRecruitCandidateDetail(await request(
        `/api/hcm/recruit/candidates/${body.candidateId}/offers`, {
          method: 'POST',
          body: toRecruitOfferRequest(body)
        }))
      return detail.offers?.[detail.offers.length - 1] || null
    },
    approveOffer: async (id, body = {}) =>
      toRecruitOfferView(await request(`/api/hcm/recruit/offers/${id}/approve`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    rejectOffer: async (id, body = {}) =>
      toRecruitOfferView(await request(`/api/hcm/recruit/offers/${id}/reject`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    acceptOffer: async (id, body = {}) => {
      const offer = toRecruitOfferView(await request(`/api/hcm/recruit/offers/${id}/accept`, {
        method: 'POST',
        body: body || {}
      }))
      // 契约要求候选人处于 OFFER 阶段才能转员工：接受后补齐阶段（INTERVIEW → OFFER）
      const detail = toRecruitCandidateDetail(
        await request(`/api/hcm/recruit/candidates/${offer.candidateId}`))
      if (detail.candidate.stage === 'INTERVIEW') {
        await request(`/api/hcm/recruit/candidates/${offer.candidateId}/stage`, {
          method: 'POST',
          body: { stage: 'OFFER' }
        })
      }
      return offer
    }
  }

  // 绩效与目标：mock 与真实接口共用同一组 /api/hcm/performance/** 路径
  const performance = {
    performanceMeta: () => request('/api/hcm/performance/meta'),
    perfCycles: (params = {}) => request(withQuery('/api/hcm/performance/cycles', params)),
    perfCycle: id => request(`/api/hcm/performance/cycles/${id}`),
    closePerfCycle: (id, body = {}) =>
      request(`/api/hcm/performance/cycles/${id}/close`, { method: 'POST', body }),
    perfGoals: (params = {}) => request(withQuery('/api/hcm/performance/goals', params)),
    createPerfGoal: body => request('/api/hcm/performance/goals', { method: 'POST', body }),
    updatePerfGoal: (id, body) =>
      request(`/api/hcm/performance/goals/${id}`, { method: 'PUT', body }),
    updatePerfGoalProgress: (id, body) =>
      request(`/api/hcm/performance/goals/${id}/progress`, { method: 'POST', body }),
    perfReviews: (params = {}) => request(withQuery('/api/hcm/performance/reviews', params)),
    perfReview: id => request(`/api/hcm/performance/reviews/${id}`),
    submitReview: (id, body) =>
      request(`/api/hcm/performance/reviews/${id}/submit`, { method: 'POST', body }),
    saveReviewDraft: (id, body) =>
      request(`/api/hcm/performance/reviews/${id}/draft`, { method: 'POST', body }),
    perfCalibration: (params = {}) =>
      request(withQuery('/api/hcm/performance/calibration', params)),
    calibrateEmployee: (employeeId, body) =>
      request(`/api/hcm/performance/calibration/${employeeId}`, { method: 'POST', body })
  }

  // 契约以周期为路径主体：评价与校准均挂在 /cycles/{cycleId} 下
  const reviewIndex = new Map()
  let calibrationCycleId = ''

  async function submitReviewPayload(id, body, submit) {
    const meta = reviewIndex.get(id)
    if (!meta) {
      throw new Error('评价上下文已失效，请刷新评价列表后重试')
    }
    const payload = toPerfReviewSubmitRequest(body, submit)
    return toPerfReviewView(await request(
      `/api/hcm/performance/cycles/${meta.cycleId}/reviews`, {
        method: 'POST',
        body: {
          employeeId: meta.employeeId,
          reviewType: meta.reviewType,
          ...payload
        }
      }))
  }

  const performanceReal = {
    performanceMeta: () => request('/api/hcm/meta/options'),
    perfCycles: async (params = {}) =>
      toPerfCycleList(await request(withQuery('/api/hcm/performance/cycles', {
        status: params.status || 'ALL',
        page: params.page,
        size: params.size
      }))),
    perfCycle: async id =>
      toPerfCycleDetail(await request(`/api/hcm/performance/cycles/${id}`)),
    startPerfCalibration: async (id, body = {}) =>
      toPerfCycleView(await request(`/api/hcm/performance/cycles/${id}/status`, {
        method: 'POST',
        body: { status: 'CALIBRATION', comment: body.comment || null }
      })),
    closePerfCycle: async (id, body = {}) =>
      toPerfCycleView(await request(`/api/hcm/performance/cycles/${id}/status`, {
        method: 'POST',
        body: { status: 'CLOSED', comment: body.comment || null }
      })),
    perfGoals: async (params = {}) =>
      toPerfGoalList(await request(
        withQuery(`/api/hcm/performance/cycles/${params.cycleId}/goals`, {
          employeeId: params.employeeId
        }))),
    createPerfGoal: async body => {
      const employeeId = body.ownerId || body.employeeId || await resolveSelfEmployeeId()
      if (!employeeId) {
        throw new Error('未找到当前登录人对应的员工档案，无法创建目标')
      }
      return toPerfGoalView(await request(
        `/api/hcm/performance/cycles/${body.cycleId}/goals`, {
          method: 'POST',
          body: toPerfGoalRequest(body, employeeId)
        }))
    },
    updatePerfGoal: async (id, body) =>
      toPerfGoalView(await request(`/api/hcm/performance/goals/${id}`, {
        method: 'PUT',
        body: toPerfGoalUpdate(body)
      })),
    updatePerfGoalProgress: async (id, body) =>
      toPerfGoalView(await request(`/api/hcm/performance/goals/${id}/progress`, {
        method: 'POST',
        body: toPerfGoalProgressRequest(body)
      })),
    perfReviews: async (params = {}) => {
      const [items, detail] = await Promise.all([
        request(withQuery(`/api/hcm/performance/cycles/${params.cycleId}/reviews`, {})),
        request(`/api/hcm/performance/cycles/${params.cycleId}`).catch(() => null)
      ])
      const mapped = toPerfReviewList(items, detail?.cycle || null)
      // 契约按提交即时建行，界面的「评价任务」按周期目标补齐待填写任务
      const existing = new Set(mapped.items.map(item => `${item.employeeId}:${item.type}`))
      const pending = []
      ;(detail?.goals || []).forEach(goal => {
        ;['SELF', 'MANAGER'].forEach(type => {
          if (existing.has(`${goal.employeeId}:${type}`)) {
            return
          }
          pending.push({
            id: `pending_${goal.employeeId}_${type}`,
            cycleId: params.cycleId,
            employeeId: goal.employeeId,
            employeeName: goal.employeeName,
            departmentName: '',
            positionName: '',
            type,
            reviewerId: '',
            reviewerName: '',
            status: 'PENDING',
            dueDate: '',
            scores: { performance: 0, capability: 0, values: 0 },
            score: 0,
            overall: '',
            highlights: '',
            improvements: '',
            comment: '',
            submittedAt: ''
          })
        })
      })
      const all = [...mapped.items, ...pending]
      all.forEach(item => {
        reviewIndex.set(item.id, {
          cycleId: params.cycleId,
          employeeId: item.employeeId,
          reviewType: item.type,
          pending: item.status === 'PENDING'
        })
      })
      let list = all
      if (params.type && params.type !== 'ALL') {
        list = list.filter(item => item.type === params.type)
      }
      if (params.status && params.status !== 'ALL') {
        list = list.filter(item => item.status === params.status)
      }
      return {
        ...mapped,
        items: list,
        total: list.length,
        summary: {
          total: all.length,
          submitted: all.filter(item => item.status === 'SUBMITTED').length,
          pending: all.filter(item => item.status !== 'SUBMITTED').length,
          self: all.filter(item => item.type === 'SELF').length,
          manager: all.filter(item => item.type === 'MANAGER').length,
          peer: all.filter(item => item.type === 'PEER').length
        }
      }
    },
    perfReview: async id => {
      const meta = reviewIndex.get(id)
      if (!meta) {
        throw new Error('评价上下文已失效，请刷新评价列表后重试')
      }
      const items = await request(
        withQuery(`/api/hcm/performance/cycles/${meta.cycleId}/reviews`, {}))
      const item = (items || []).find(row => row.id === id)
      return item ? toPerfReviewView(item) : null
    },
    submitReview: async (id, body) => submitReviewPayload(id, body, true),
    saveReviewDraft: async (id, body) => submitReviewPayload(id, body, false),
    perfCalibration: async (params = {}) => {
      calibrationCycleId = params.cycleId
      const detail = await request(`/api/hcm/performance/cycles/${params.cycleId}`)
      return toPerfCalibrationList(detail)
    },
    calibrateEmployee: async (employeeId, body = {}) => {
      const cycleId = body.cycleId || calibrationCycleId
      if (!cycleId) {
        throw new Error('请先加载校准列表后重试')
      }
      const reviews = await request(
        withQuery(`/api/hcm/performance/cycles/${cycleId}/reviews`, { employeeId }))
      const submitted = (reviews || []).filter(item => item.status === 'SUBMITTED')
      const manager = submitted.find(item => item.reviewType === 'MANAGER')
      const self = submitted.find(item => item.reviewType === 'SELF')
      const calibratedScore = manager?.score ?? self?.score ?? 0
      await request(`/api/hcm/performance/cycles/${cycleId}/calibrations`, {
        method: 'POST',
        body: toPerfCalibrationRequest({ ...body, employeeId }, calibratedScore)
      })
      const detail = await request(`/api/hcm/performance/cycles/${cycleId}`)
      return toPerfCalibrationList(detail)
    }
  }

  // 培训与学习：mock 与真实接口共用同一组 /api/hcm/training/** 路径
  const training = {
    trainingMeta: () => request('/api/hcm/training/meta'),
    trainingCourses: (params = {}) => request(withQuery('/api/hcm/training/courses', params)),
    trainingCourse: id => request(`/api/hcm/training/courses/${id}`),
    createTrainingCourse: body =>
      request('/api/hcm/training/courses', { method: 'POST', body }),
    trainingInstructors: (params = {}) =>
      request(withQuery('/api/hcm/training/instructors', params)),
    createTrainingInstructor: body =>
      request('/api/hcm/training/instructors', { method: 'POST', body }),
    trainingPlans: (params = {}) => request(withQuery('/api/hcm/training/plans', params)),
    createTrainingPlan: body => request('/api/hcm/training/plans', { method: 'POST', body }),
    submitTrainingPlan: (id, body = {}) =>
      request(`/api/hcm/training/plans/${id}/submit`, { method: 'POST', body }),
    approveTrainingPlan: (id, body = {}) =>
      request(`/api/hcm/training/plans/${id}/approve`, { method: 'POST', body }),
    rejectTrainingPlan: (id, body = {}) =>
      request(`/api/hcm/training/plans/${id}/reject`, { method: 'POST', body }),
    trainingEnrollments: (params = {}) =>
      request(withQuery('/api/hcm/training/enrollments', params)),
    createTrainingEnrollment: body =>
      request('/api/hcm/training/enrollments', { method: 'POST', body }),
    approveTrainingEnrollment: (id, body = {}) =>
      request(`/api/hcm/training/enrollments/${id}/approve`, { method: 'POST', body }),
    rejectTrainingEnrollment: (id, body = {}) =>
      request(`/api/hcm/training/enrollments/${id}/reject`, { method: 'POST', body }),
    trainingSessions: (params = {}) => request(withQuery('/api/hcm/training/sessions', params)),
    createTrainingSession: body =>
      request('/api/hcm/training/sessions', { method: 'POST', body }),
    trainingCheckins: (params = {}) => request(withQuery('/api/hcm/training/checkins', params)),
    checkinTrainingRoster: (id, body = {}) =>
      request(`/api/hcm/training/checkins/${id}/checkin`, { method: 'POST', body }),
    trainingExams: (params = {}) => request(withQuery('/api/hcm/training/exams', params)),
    trainingExamQuestions: id => request(`/api/hcm/training/exams/${id}/questions`),
    createTrainingQuestion: (id, body) =>
      request(`/api/hcm/training/exams/${id}/questions`, { method: 'POST', body }),
    trainingCertificates: (params = {}) =>
      request(withQuery('/api/hcm/training/certificates', params)),
    renewTrainingCertificate: (id, body = {}) =>
      request(`/api/hcm/training/certificates/${id}/renew`, { method: 'POST', body }),
    remindTrainingCertificate: (id, body = {}) =>
      request(`/api/hcm/training/certificates/${id}/remind`, { method: 'POST', body }),
    trainingRecords: (params = {}) => request(withQuery('/api/hcm/training/records', params)),
    trainingCompliance: (params = {}) =>
      request(withQuery('/api/hcm/training/compliance', params)),
    remindTrainingCompliance: (id, body = {}) =>
      request(`/api/hcm/training/compliance/${id}/remind`, { method: 'POST', body })
  }

  const trainingReal = {
    trainingMeta: () => request('/api/hcm/training/meta'),
    trainingCourses: async (params = {}) => toTrainingCoursePage(
      await request(withQuery('/api/hcm/training/courses', {
        status: params.status || 'ALL',
        category: params.category || 'ALL',
        keyword: params.keyword
      }))),
    trainingCourse: async id =>
      toTrainingCourseView(await request(`/api/hcm/training/courses/${id}`)),
    createTrainingCourse: async body =>
      toTrainingCourseView(await request('/api/hcm/training/courses', {
        method: 'POST',
        body: toTrainingCourseRequest(body)
      })),
    trainingInstructors: async (params = {}) => toTrainingInstructorList(
      await request(withQuery('/api/hcm/training/instructors', {
        type: params.type || 'ALL',
        keyword: params.keyword
      }))),
    createTrainingInstructor: async body =>
      toTrainingInstructorView(await request('/api/hcm/training/instructors', {
        method: 'POST',
        body: toTrainingInstructorRequest(body)
      })),
    trainingPlans: async (params = {}) => toTrainingPlanList(
      await request(withQuery('/api/hcm/training/plans', {
        status: params.status || 'ALL',
        year: params.year || 'ALL'
      }))),
    createTrainingPlan: async body =>
      toTrainingPlanView(await request('/api/hcm/training/plans', {
        method: 'POST',
        body: toTrainingPlanRequest(body)
      })),
    submitTrainingPlan: async (id, body = {}) =>
      toTrainingPlanView(await request(`/api/hcm/training/plans/${id}/submit`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    approveTrainingPlan: async (id, body = {}) =>
      toTrainingPlanView(await request(`/api/hcm/training/plans/${id}/approve`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    rejectTrainingPlan: async (id, body = {}) =>
      toTrainingPlanView(await request(`/api/hcm/training/plans/${id}/reject`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    trainingEnrollments: async (params = {}) => toTrainingEnrollmentList(
      await request(withQuery('/api/hcm/training/enrollments', {
        status: params.status || 'ALL',
        mine: params.mine || '',
        courseId: params.courseId
      }))),
    createTrainingEnrollment: async body =>
      toTrainingEnrollmentView(await request('/api/hcm/training/enrollments', {
        method: 'POST',
        body: toTrainingEnrollmentRequest(body)
      })),
    approveTrainingEnrollment: async (id, body = {}) =>
      toTrainingEnrollmentView(await request(`/api/hcm/training/enrollments/${id}/approve`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    rejectTrainingEnrollment: async (id, body = {}) =>
      toTrainingEnrollmentView(await request(`/api/hcm/training/enrollments/${id}/reject`, {
        method: 'POST',
        body: { comment: body.comment || null }
      })),
    trainingSessions: async (params = {}) => toTrainingSessionList(
      await request(withQuery('/api/hcm/training/sessions', {
        status: params.status || 'ALL',
        courseId: params.courseId
      }))),
    createTrainingSession: async body =>
      toTrainingSessionView(await request('/api/hcm/training/sessions', {
        method: 'POST',
        body: toTrainingSessionRequest(body)
      })),
    trainingCheckins: async (params = {}) => toTrainingCheckinList(
      await request(withQuery('/api/hcm/training/checkins', {
        status: params.status || 'ALL',
        sessionId: params.sessionId
      }))),
    checkinTrainingRoster: async (id, body = {}) =>
      toTrainingCheckinView(await request(`/api/hcm/training/checkins/${id}/checkin`, {
        method: 'POST',
        body: { method: body.method || null, hours: body.hours }
      })),
    trainingExams: async (params = {}) => toTrainingExamList(
      await request(withQuery('/api/hcm/training/exams', { status: params.status || 'ALL' }))),
    trainingExamQuestions: async id =>
      toTrainingQuestionList(await request(`/api/hcm/training/exams/${id}/questions`)),
    createTrainingQuestion: async (id, body) =>
      toTrainingQuestionView(await request(`/api/hcm/training/exams/${id}/questions`, {
        method: 'POST',
        body: toTrainingQuestionRequest(body)
      })),
    trainingCertificates: async (params = {}) => toTrainingCertificateList(
      await request(withQuery('/api/hcm/training/certificates', {
        status: params.status || 'ALL',
        keyword: params.keyword,
        expiring: params.expiring || ''
      }))),
    renewTrainingCertificate: async (id, body = {}) =>
      toTrainingCertificateView(await request(`/api/hcm/training/certificates/${id}/renew`, {
        method: 'POST',
        body
      })),
    remindTrainingCertificate: async (id, body = {}) =>
      toTrainingCertificateView(await request(`/api/hcm/training/certificates/${id}/remind`, {
        method: 'POST',
        body
      })),
    trainingRecords: async (params = {}) => toTrainingRecordList(
      await request(withQuery('/api/hcm/training/records', { keyword: params.keyword }))),
    trainingCompliance: async (params = {}) => toTrainingComplianceList(
      await request(withQuery('/api/hcm/training/compliance', { status: params.status || 'ALL' }))),
    remindTrainingCompliance: async (id, body = {}) =>
      toTrainingComplianceView(await request(`/api/hcm/training/compliance/${id}/remind`, {
        method: 'POST',
        body
      }))
  }

  // mock 数据已按视图模型构造，真实接口需经 backend.js 适配到同一套字段
  if (mockTransport) {
    return {
      mock: true,
      ...attendance,
      ...recruit,
      ...performance,
      ...training,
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
    ...recruitReal,
    ...performanceReal,
    ...trainingReal,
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
