// 招聘真实接口适配层：把 /api/hcm/recruit/** 的契约响应转换为组件视图模型。
// 仅真实模式使用；mock 传输层已直接返回视图模型，两者字段保持一致。
// 说明：hcm.yaml 当前由后端维护，尚未登记招聘域路径；本层按 /api/hcm/recruit/** 约定命名，
// 待后端补充契约后只需校对字段映射，不改动组件。

function pickName(value) {
  if (!value) {
    return ''
  }
  if (typeof value === 'string') {
    return value
  }
  return value.name || value.displayName || value.id || ''
}

function num(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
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

function listPayload(payload, mapper) {
  return {
    items: listOf(payload).map(mapper),
    total: num(payload?.total, listOf(payload).length),
    page: num(payload?.page, 1),
    size: num(payload?.size, 20),
    summary: payload?.summary || {},
    stageCounts: payload?.stageCounts || {}
  }
}

function departmentOf(source) {
  return {
    id: source?.department?.id || source?.departmentId || '',
    name: source?.department?.name || source?.departmentName || ''
  }
}

function positionOf(source) {
  return {
    id: source?.position?.id || source?.positionId || '',
    name: source?.position?.name || source?.positionName || ''
  }
}

function requisitionCore(item = {}) {
  const department = departmentOf(item)
  const position = positionOf(item)
  return {
    id: item.id,
    code: item.code || item.requisitionNo || '',
    title: item.title || item.name || '',
    departmentId: department.id,
    departmentName: department.name,
    positionId: position.id,
    positionName: position.name,
    headcount: num(item.headcount),
    hired: num(item.hired ?? item.hiredCount),
    inPipeline: num(item.inPipeline ?? item.candidateCount),
    priority: item.priority || 'MEDIUM',
    status: item.status || 'OPEN',
    owner: pickName(item.owner || item.recruiter),
    channel: item.channel || '社会招聘',
    location: item.location || item.workLocation || '',
    createdAt: item.createdAt || '',
    targetDate: item.targetDate || item.deadline || '',
    salaryRange: item.salaryRange || '',
    description: item.description || '',
    requirements: item.requirements || '',
    offerCount: num(item.offerCount),
    interviewCount: num(item.interviewCount),
    stageCounts: item.stageCounts || {}
  }
}

export function toRequisitionView(item) {
  return requisitionCore(item)
}

export function toRequisitionPage(payload) {
  return listPayload(payload, toRequisitionView)
}

export function toRequisitionDetail(payload) {
  if (!payload) {
    return null
  }
  const requisition = toRequisitionView(payload.requisition || payload)
  return {
    requisition,
    candidates: listOf(payload, ['candidates']).map(toCandidateView),
    stageCounts: payload.stageCounts || {},
    interviews: listOf(payload, ['interviews']).map(toInterviewView),
    offers: listOf(payload, ['offers']).map(toOfferView)
  }
}

export function toRequisitionRequest(body = {}) {
  return {
    code: body.code || null,
    title: body.title,
    departmentId: body.departmentId,
    positionId: body.positionId || null,
    headcount: num(body.headcount, 1),
    priority: body.priority || 'MEDIUM',
    status: body.status || 'OPEN',
    owner: body.owner || null,
    channel: body.channel || '社会招聘',
    location: body.location || null,
    targetDate: body.targetDate || null,
    salaryRange: body.salaryRange || null,
    description: body.description || null,
    requirements: body.requirements || null
  }
}

export function toRequisitionUpdate(body = {}) {
  return {
    title: body.title,
    headcount: body.headcount === undefined ? undefined : num(body.headcount, 1),
    priority: body.priority,
    status: body.status,
    owner: body.owner,
    targetDate: body.targetDate,
    salaryRange: body.salaryRange,
    description: body.description,
    requirements: body.requirements
  }
}

export function toCandidateView(item = {}) {
  const requisition = item.requisition || {}
  const department = departmentOf(requisition.id ? requisition : item)
  const position = positionOf(requisition.id ? requisition : item)
  return {
    id: item.id,
    name: item.name || '',
    gender: item.gender || '',
    phone: item.phone || item.mobile || '',
    email: item.email || '',
    years: num(item.years ?? item.workYears),
    education: item.education || '',
    school: item.school || '',
    currentCompany: item.currentCompany || '',
    expectedSalary: item.expectedSalary || '',
    requisitionId: requisition.id || item.requisitionId || '',
    requisitionTitle: requisition.title || item.requisitionTitle || '',
    departmentId: department.id,
    departmentName: department.name,
    positionId: position.id,
    positionName: position.name,
    stage: item.stage || 'NEW',
    status: item.status || 'ACTIVE',
    source: item.source || item.channel || '',
    owner: pickName(item.owner || item.recruiter),
    appliedAt: item.appliedAt || item.createdAt || '',
    updatedAt: item.updatedAt || '',
    rating: num(item.rating),
    skills: Array.isArray(item.skills) ? item.skills : [],
    resumeSummary: item.resumeSummary || item.summary || '',
    note: item.note || item.remark || '',
    convertedEmployeeId: item.convertedEmployeeId || '',
    offerId: item.offer?.id || item.offerId || '',
    offer: item.offer ? toOfferView(item.offer) : null,
    interviewCount: num(item.interviewCount),
    pendingFeedback: num(item.pendingFeedback),
    nextInterviewAt: item.nextInterviewAt || ''
  }
}

export function toCandidatePage(payload) {
  return listPayload(payload, toCandidateView)
}

export function toCandidateDetail(payload) {
  if (!payload) {
    return null
  }
  return {
    candidate: toCandidateView(payload.candidate || payload),
    interviews: listOf(payload, ['interviews']).map(toInterviewView),
    offer: payload.offer ? toOfferView(payload.offer) : null,
    timeline: listOf(payload, ['timeline']).map(item => ({
      at: item.at || item.occurredAt || '',
      title: item.title || item.event || '',
      operator: pickName(item.operator || item.actor)
    }))
  }
}

export function toInterviewView(item = {}) {
  const candidate = item.candidate || {}
  const requisition = item.requisition || {}
  return {
    id: item.id,
    candidateId: candidate.id || item.candidateId || '',
    candidateName: candidate.name || item.candidateName || '',
    requisitionId: requisition.id || item.requisitionId || '',
    requisitionTitle: requisition.title || item.requisitionTitle || '',
    round: num(item.round, 1),
    type: item.type || 'TECH',
    scheduledAt: item.scheduledAt || item.startAt || '',
    duration: num(item.duration ?? item.durationMinutes, 60),
    interviewer: pickName(item.interviewer || item.interviewers),
    location: item.location || '',
    status: item.status || 'SCHEDULED',
    result: item.result || 'PENDING',
    feedback: item.feedback
      ? {
          score: num(item.feedback.score),
          strengths: item.feedback.strengths || '',
          concerns: item.feedback.concerns || '',
          conclusion: item.feedback.conclusion || '',
          interviewer: pickName(item.feedback.interviewer) || pickName(item.interviewer),
          submittedAt: item.feedback.submittedAt || ''
        }
      : null
  }
}

export function toInterviewList(payload) {
  const items = listOf(payload).map(toInterviewView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: payload?.summary || {
      scheduled: items.filter(item => item.status === 'SCHEDULED').length,
      completed: items.filter(item => item.status === 'COMPLETED').length,
      pendingFeedback: items.filter(item => item.status === 'COMPLETED' && item.result === 'PENDING').length
    }
  }
}

export function toInterviewRequest(body = {}) {
  return {
    candidateId: body.candidateId,
    round: num(body.round, 1),
    type: body.type || 'TECH',
    scheduledAt: body.scheduledAt,
    durationMinutes: num(body.duration, 60),
    interviewer: body.interviewer,
    location: body.location || null
  }
}

export function toFeedbackRequest(body = {}) {
  return {
    score: num(body.score),
    result: body.result || 'PENDING',
    strengths: body.strengths || '',
    concerns: body.concerns || '',
    conclusion: body.conclusion
  }
}

export function toOfferView(item = {}) {
  const candidate = item.candidate || {}
  const requisition = item.requisition || {}
  return {
    id: item.id,
    candidateId: candidate.id || item.candidateId || '',
    candidateName: candidate.name || item.candidateName || '',
    requisitionId: requisition.id || item.requisitionId || '',
    requisitionTitle: requisition.title || item.requisitionTitle || '',
    departmentName: departmentOf(requisition.id ? requisition : item).name,
    level: item.level || '',
    salary: item.salary || item.salaryRange || '',
    bonus: item.bonus || '',
    expectedOnboardDate: item.expectedOnboardDate || '',
    status: item.status || 'PENDING_APPROVAL',
    createdBy: pickName(item.createdBy),
    createdAt: item.createdAt || '',
    approver: pickName(item.approver),
    approvedAt: item.approvedAt || '',
    comment: item.comment || '',
    trail: listOf(item, ['trail', 'approvals']).map(step => ({
      action: step.action || step.status || '',
      operator: pickName(step.operator || step.approver),
      at: step.at || step.occurredAt || '',
      comment: step.comment || ''
    }))
  }
}

export function toOfferList(payload) {
  const items = listOf(payload).map(toOfferView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: payload?.summary || {
      pending: items.filter(item => item.status === 'PENDING_APPROVAL').length,
      approved: items.filter(item => ['APPROVED', 'ACCEPTED'].includes(item.status)).length,
      rejected: items.filter(item => item.status === 'REJECTED').length
    }
  }
}

export function toOfferRequest(body = {}) {
  return {
    candidateId: body.candidateId,
    level: body.level || null,
    salary: body.salary || null,
    bonus: body.bonus || null,
    expectedOnboardDate: body.expectedOnboardDate || null,
    comment: body.comment || null
  }
}

export function toRequirementStageRequest(stage) {
  return { stage }
}
