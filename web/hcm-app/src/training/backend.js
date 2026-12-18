// 培训真实接口适配层：把 /api/hcm/training/** 的契约响应转换为组件视图模型。
// 仅真实模式使用；mock 传输层已直接返回视图模型，两者字段保持一致。
// 后端契约并行扩展中，未就绪时按 REST 约定实现，集成时在此层收敛字段差异。

import { certificateStatusMeta, daysLeft } from './constants'

function num(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function round1(value) {
  return Math.round(num(value) * 10) / 10
}

function listOf(payload, keys = ['items']) {
  if (Array.isArray(payload)) {
    return payload
  }
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) {
      return payload[key]
    }
  }
  return []
}

function formatDateTime(value) {
  if (!value) {
    return ''
  }
  return String(value).replace('T', ' ').slice(0, 16)
}

function employeeOf(source = {}) {
  const employee = source.employee || {}
  return {
    id: employee.id || source.employeeId || '',
    name: employee.name || source.employeeName || '',
    departmentName: source.department?.name || source.departmentName || employee.departmentName || '',
    positionName: employee.positionName || source.positionName || ''
  }
}

function materialOf(item = {}, index) {
  return {
    id: item.id || `mat_${index + 1}`,
    name: item.name || item.title || '未命名课件',
    type: item.type || 'DOC',
    size: item.size || item.fileSize || '—',
    version: item.version || 'V1.0',
    updatedAt: formatDateTime(item.updatedAt || item.createdAt).slice(0, 10)
  }
}

export function toCourseView(item = {}) {
  const instructor = item.instructor || {}
  return {
    id: item.id,
    code: item.code || item.courseNo || '',
    title: item.title || item.name || '',
    category: item.category || 'PROFESSIONAL',
    format: item.format || item.deliveryMode || 'LIVE',
    status: item.status || 'DRAFT',
    level: item.level || '全员',
    durationHours: num(item.durationHours ?? item.hours),
    instructorId: item.instructorId || instructor.id || '',
    instructorName: item.instructorName || instructor.name || '',
    departmentName: item.department?.name || item.departmentName || instructor.departmentName || '',
    objectives: Array.isArray(item.objectives) ? item.objectives : [],
    description: item.description || '',
    enrolledCount: num(item.enrolledCount ?? item.enrollmentCount),
    completionRate: num(item.completionRate),
    rating: num(item.rating),
    publishedAt: formatDateTime(item.publishedAt).slice(0, 10),
    updatedAt: formatDateTime(item.updatedAt || item.createdAt).slice(0, 10),
    materials: listOf(item, ['materials', 'coursewares']).map(materialOf)
  }
}

export function toCoursePage(payload) {
  const items = listOf(payload).map(toCourseView)
  const published = items.filter(item => item.status === 'PUBLISHED').length
  const rated = items.filter(item => item.enrolledCount > 0)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      published,
      draft: items.filter(item => item.status === 'DRAFT').length,
      materials: items.reduce((sum, item) => sum + item.materials.length, 0),
      avgCompletion: rated.length
        ? round1(rated.reduce((sum, item) => sum + item.completionRate, 0) / rated.length)
        : 0
    }
  }
}

export function toCourseRequest(body = {}) {
  return {
    title: body.title,
    category: body.category || 'PROFESSIONAL',
    format: body.format || 'LIVE',
    level: body.level || '全员',
    durationHours: num(body.durationHours, 4),
    instructorId: body.instructorId || null,
    description: body.description || null,
    objectives: Array.isArray(body.objectives) ? body.objectives.filter(Boolean) : [],
    status: body.status || 'DRAFT'
  }
}

export function toInstructorView(item = {}) {
  return {
    id: item.id,
    name: item.name || '',
    type: item.type || 'INTERNAL',
    title: item.title || item.jobTitle || '',
    departmentName: item.department?.name || item.departmentName || '',
    expertise: Array.isArray(item.expertise)
      ? item.expertise
      : String(item.expertise || '').split(/[,，\s]+/).filter(Boolean),
    courseCount: num(item.courseCount),
    sessionCount: num(item.sessionCount),
    rating: num(item.rating),
    phone: item.phone || '',
    email: item.email || '',
    status: item.status || 'ACTIVE',
    joinedAt: formatDateTime(item.joinedAt || item.createdAt).slice(0, 10),
    bio: item.bio || ''
  }
}

export function toInstructorList(payload) {
  const items = listOf(payload).map(toInstructorView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      internal: items.filter(item => item.type === 'INTERNAL').length,
      external: items.filter(item => item.type === 'EXTERNAL').length,
      avgRating: items.length
        ? round1(items.reduce((sum, item) => sum + item.rating, 0) / items.length)
        : 0,
      sessions: items.reduce((sum, item) => sum + item.sessionCount, 0)
    }
  }
}

export function toInstructorRequest(body = {}) {
  return {
    name: body.name,
    type: body.type || 'INTERNAL',
    title: body.title,
    departmentName: body.departmentName || null,
    expertise: Array.isArray(body.expertise)
      ? body.expertise.filter(Boolean)
      : String(body.expertise || '').split(/[,，\s]+/).filter(Boolean),
    phone: body.phone || null,
    email: body.email || null,
    bio: body.bio || null
  }
}

export function toPlanView(item = {}) {
  return {
    id: item.id,
    code: item.code || item.planNo || '',
    name: item.name || item.title || '',
    year: num(item.year, new Date().getFullYear()),
    departmentId: item.departmentId || item.department?.id || '',
    departmentName: item.department?.name || item.departmentName || '',
    ownerName: item.ownerName || item.owner?.name || '',
    status: item.status || 'DRAFT',
    budget: num(item.budget),
    usedBudget: num(item.usedBudget),
    committedBudget: num(item.committedBudget),
    courseCount: num(item.courseCount, listOf(item, ['courses']).length),
    participantTarget: num(item.participantTarget),
    participantActual: num(item.participantActual),
    startDate: formatDateTime(item.startDate).slice(0, 10),
    endDate: formatDateTime(item.endDate).slice(0, 10),
    approvalComment: item.approvalComment || '',
    submittedAt: formatDateTime(item.submittedAt),
    approvedAt: formatDateTime(item.approvedAt),
    updatedAt: formatDateTime(item.updatedAt || item.createdAt).slice(0, 10),
    courses: listOf(item, ['courses']).map(course => ({
      id: course.id || '',
      title: course.title || course.name || '',
      budget: num(course.budget),
      sessions: num(course.sessions ?? course.sessionCount)
    }))
  }
}

export function toPlanList(payload) {
  const items = listOf(payload).map(toPlanView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      pending: items.filter(item => item.status === 'PENDING').length,
      approved: items.filter(item => item.status === 'APPROVED').length,
      budget: items.reduce((sum, item) => sum + item.budget, 0),
      usedBudget: items.reduce((sum, item) => sum + item.usedBudget, 0)
    }
  }
}

export function toPlanRequest(body = {}) {
  return {
    name: body.name,
    year: num(body.year, new Date().getFullYear()),
    departmentId: body.departmentId || null,
    ownerName: body.ownerName || null,
    budget: num(body.budget),
    participantTarget: num(body.participantTarget),
    startDate: body.startDate || null,
    endDate: body.endDate || null,
    courses: Array.isArray(body.courses) ? body.courses : []
  }
}

export function toEnrollmentView(item = {}) {
  const employee = employeeOf(item)
  return {
    id: item.id,
    employeeId: employee.id,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    courseId: item.courseId || item.course?.id || '',
    courseTitle: item.courseTitle || item.course?.title || '',
    sessionId: item.sessionId || item.session?.id || '',
    sessionName: item.sessionName || item.session?.name || (item.session ? '已排班次' : '待排课'),
    type: item.type || item.source || 'SELF',
    status: item.status || 'PENDING',
    appliedAt: formatDateTime(item.appliedAt || item.createdAt),
    approverName: item.approverName || item.approver?.name || '',
    approvedAt: formatDateTime(item.approvedAt),
    comment: item.comment || item.approvalComment || '',
    creditHours: num(item.creditHours ?? item.course?.durationHours)
  }
}

export function toEnrollmentList(payload) {
  const items = listOf(payload).map(toEnrollmentView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      pending: items.filter(item => item.status === 'PENDING').length,
      approved: items.filter(item => item.status === 'APPROVED').length,
      completed: items.filter(item => item.status === 'COMPLETED').length,
      rejected: items.filter(item => item.status === 'REJECTED').length
    }
  }
}

export function toEnrollmentRequest(body = {}) {
  return {
    employeeId: body.employeeId || null,
    employeeName: body.employeeName || null,
    departmentName: body.departmentName || null,
    courseId: body.courseId,
    sessionId: body.sessionId || null,
    type: body.type || 'SELF'
  }
}

export function toSessionView(item = {}) {
  return {
    id: item.id,
    code: item.code || item.sessionNo || '',
    courseId: item.courseId || item.course?.id || '',
    courseTitle: item.courseTitle || item.course?.title || '',
    startAt: formatDateTime(item.startAt || item.startTime),
    endAt: formatDateTime(item.endAt || item.endTime),
    location: item.location || item.room || '待定',
    instructorName: item.instructorName || item.instructor?.name || '',
    capacity: num(item.capacity ?? item.seatLimit),
    enrolled: num(item.enrolled ?? item.enrolledCount),
    status: item.status || 'PLANNED',
    mode: item.mode || item.format || 'OFFLINE',
    note: item.note || item.remark || ''
  }
}

export function toSessionList(payload) {
  const items = listOf(payload).map(toSessionView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      planned: items.filter(item => item.status === 'PLANNED').length,
      ongoing: items.filter(item => item.status === 'ONGOING').length,
      finished: items.filter(item => item.status === 'FINISHED').length,
      seats: items.reduce((sum, item) => sum + item.capacity, 0),
      enrolled: items.reduce((sum, item) => sum + item.enrolled, 0)
    }
  }
}

export function toSessionRequest(body = {}) {
  return {
    courseId: body.courseId,
    startAt: body.startAt,
    endAt: body.endAt,
    location: body.location || null,
    instructorName: body.instructorName || null,
    capacity: num(body.capacity),
    mode: body.mode || null,
    note: body.note || null
  }
}

export function toCheckinView(item = {}) {
  const employee = employeeOf(item)
  return {
    id: item.id,
    sessionId: item.sessionId || item.session?.id || '',
    sessionName: item.sessionName || item.session?.name || '',
    courseTitle: item.courseTitle || item.session?.courseTitle || '',
    employeeId: employee.id,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    status: item.status || 'PENDING',
    checkinAt: formatDateTime(item.checkinAt || item.signedAt),
    method: item.method || '',
    hours: num(item.hours),
    verified: Boolean(item.verified)
  }
}

export function toCheckinList(payload) {
  const items = listOf(payload).map(toCheckinView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      signed: items.filter(item => item.status === 'SIGNED').length,
      late: items.filter(item => item.status === 'LATE').length,
      absent: items.filter(item => item.status === 'ABSENT').length,
      pending: items.filter(item => item.status === 'PENDING').length,
      hours: round1(items.reduce((sum, item) => sum + item.hours, 0))
    }
  }
}

export function toExamView(item = {}) {
  return {
    id: item.id,
    title: item.title || item.name || '',
    courseId: item.courseId || item.course?.id || '',
    courseTitle: item.courseTitle || item.course?.title || '',
    status: item.status || 'DRAFT',
    questionCount: num(item.questionCount),
    totalScore: num(item.totalScore),
    passScore: num(item.passScore),
    duration: num(item.duration ?? item.durationMinutes),
    participants: num(item.participants),
    passRate: num(item.passRate),
    publishedAt: formatDateTime(item.publishedAt).slice(0, 10),
    updatedAt: formatDateTime(item.updatedAt || item.createdAt).slice(0, 10)
  }
}

export function toExamList(payload) {
  const items = listOf(payload).map(toExamView)
  const withParticipants = items.filter(item => item.participants > 0)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      published: items.filter(item => item.status === 'PUBLISHED').length,
      draft: items.filter(item => item.status === 'DRAFT').length,
      questions: items.reduce((sum, item) => sum + item.questionCount, 0),
      avgPassRate: withParticipants.length
        ? round1(withParticipants.reduce((sum, item) => sum + item.passRate, 0) / withParticipants.length)
        : 0
    }
  }
}

export function toQuestionView(item = {}) {
  return {
    id: item.id,
    type: item.type || 'SINGLE',
    stem: item.stem || item.question || '',
    options: listOf(item, ['options']).map((option, index) => ({
      key: option.key || String.fromCharCode(65 + index),
      text: option.text || option.label || ''
    })),
    answer: Array.isArray(item.answer) ? item.answer.join('') : (item.answer || ''),
    score: num(item.score),
    analysis: item.analysis || ''
  }
}

export function toQuestionList(payload) {
  const items = listOf(payload).map(toQuestionView)
  return {
    exam: payload?.exam ? toExamView(payload.exam) : null,
    items,
    total: num(payload?.total, items.length)
  }
}

export function toQuestionRequest(body = {}) {
  return {
    type: body.type || 'SINGLE',
    stem: body.stem,
    options: Array.isArray(body.options) ? body.options : [],
    answer: body.answer,
    score: num(body.score, 5),
    analysis: body.analysis || null
  }
}

export function toCertificateView(item = {}) {
  const employee = employeeOf(item)
  const expireAt = formatDateTime(item.expireAt).slice(0, 10)
  const left = daysLeft(expireAt)
  const status = item.status || (
    item.revoked
      ? 'REVOKED'
      : left === null ? 'VALID' : left < 0 ? 'EXPIRED' : left <= 30 ? 'EXPIRING' : 'VALID'
  )
  return {
    id: item.id,
    employeeId: employee.id,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    certificateName: item.certificateName || item.name || '',
    certificateNo: item.certificateNo || item.no || '',
    issuer: item.issuer || '',
    courseTitle: item.courseTitle || item.course?.title || '',
    issuedAt: formatDateTime(item.issuedAt).slice(0, 10),
    expireAt,
    status,
    statusLabel: certificateStatusMeta(status).label,
    daysLeft: left,
    remindedAt: formatDateTime(item.remindedAt)
  }
}

export function toCertificateList(payload) {
  const items = listOf(payload).map(toCertificateView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      total: items.length,
      valid: items.filter(item => item.status === 'VALID').length,
      expiring: items.filter(item => item.status === 'EXPIRING').length,
      expired: items.filter(item => item.status === 'EXPIRED').length,
      revoked: items.filter(item => item.status === 'REVOKED').length
    }
  }
}

export function toTrainingRecordView(item = {}) {
  const employee = employeeOf(item)
  const completedHours = num(item.completedHours ?? item.totalHours)
  const requiredHours = num(item.requiredHours)
  return {
    employeeId: employee.id,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    positionName: employee.positionName,
    requiredHours,
    completedHours,
    courseCount: num(item.courseCount),
    certificateCount: num(item.certificateCount),
    lastTrainingAt: formatDateTime(item.lastTrainingAt).slice(0, 10),
    completionRate: requiredHours ? round1((completedHours / requiredHours) * 100) : 0,
    gapHours: round1(Math.max(0, requiredHours - completedHours)),
    records: listOf(item, ['records']).map(record => ({
      id: record.id || '',
      courseTitle: record.courseTitle || record.course?.title || '',
      category: record.category || '',
      hours: num(record.hours),
      score: num(record.score),
      result: record.result || (record.passed === false ? '未通过' : '通过'),
      finishedAt: formatDateTime(record.finishedAt).slice(0, 10)
    }))
  }
}

export function toTrainingRecordList(payload) {
  const items = listOf(payload).map(toTrainingRecordView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      employees: items.length,
      requiredHours: round1(items.reduce((sum, item) => sum + item.requiredHours, 0)),
      completedHours: round1(items.reduce((sum, item) => sum + item.completedHours, 0)),
      avgCompletion: items.length
        ? round1(items.reduce((sum, item) => sum + item.completionRate, 0) / items.length)
        : 0,
      courses: items.reduce((sum, item) => sum + item.courseCount, 0)
    }
  }
}

export function toComplianceView(item = {}) {
  const totalEmployees = num(item.totalEmployees)
  const completedEmployees = num(item.completedEmployees)
  const rate = num(item.completionRate, totalEmployees ? (completedEmployees / totalEmployees) * 100 : 0)
  return {
    id: item.id,
    name: item.name || item.title || '',
    ruleType: item.ruleType || 'ANNUAL',
    targetGroup: item.targetGroup || '',
    requiredCourseCount: num(item.requiredCourseCount),
    requiredHours: num(item.requiredHours),
    totalEmployees,
    completedEmployees,
    overdueEmployees: num(item.overdueEmployees),
    completionRate: round1(rate),
    status: item.status || (rate >= 90 ? 'ON_TRACK' : rate >= 75 ? 'AT_RISK' : 'OVERDUE'),
    dueDate: formatDateTime(item.dueDate).slice(0, 10),
    lastRemindedAt: formatDateTime(item.lastRemindedAt),
    departments: listOf(item, ['departments']).map(row => ({
      name: row.name || row.departmentName || '',
      total: num(row.total),
      completed: num(row.completed),
      rate: num(row.rate, row.total ? (row.completed / row.total) * 100 : 0)
    }))
  }
}

export function toComplianceList(payload) {
  const items = listOf(payload).map(toComplianceView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: {
      rules: items.length,
      employees: items.reduce((sum, item) => sum + item.totalEmployees, 0),
      completed: items.reduce((sum, item) => sum + item.completedEmployees, 0),
      overdue: items.reduce((sum, item) => sum + item.overdueEmployees, 0),
      avgRate: items.length
        ? round1(items.reduce((sum, item) => sum + item.completionRate, 0) / items.length)
        : 0
    }
  }
}
