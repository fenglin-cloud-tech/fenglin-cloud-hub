// 绩效真实接口适配层：把 /api/hcm/performance/** 的契约响应转换为视图模型。
// 仅真实模式使用；mock 传输层已直接返回视图模型，两者字段保持一致。
// 说明：hcm.yaml 当前由后端维护，尚未登记绩效域路径；本层按 /api/hcm/performance/** 约定命名。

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

function employeeOf(source = {}) {
  const employee = source.employee || {}
  return {
    id: employee.id || source.employeeId || '',
    name: employee.name || source.employeeName || '',
    departmentName: source.department?.name || source.departmentName || '',
    positionName: source.position?.name || source.positionName || ''
  }
}

function cycleCore(item = {}) {
  return {
    id: item.id,
    code: item.code || '',
    name: item.name || '',
    type: item.type || 'HALF_YEAR',
    periodStart: item.periodStart || '',
    periodEnd: item.periodEnd || '',
    status: item.status || 'GOAL_SETTING',
    owner: pickName(item.owner),
    participants: num(item.participants ?? item.participantCount),
    departmentCount: num(item.departmentCount),
    description: item.description || '',
    createdAt: item.createdAt || '',
    closeAt: item.closeAt || item.dueDate || '',
    phases: listOf(item, ['phases']).map(phase => ({
      key: phase.key || phase.status || '',
      label: phase.label || '',
      start: phase.start || phase.startDate || '',
      end: phase.end || phase.endDate || '',
      status: phase.status || 'PENDING'
    })),
    stats: item.stats || {},
    selfDone: num(item.selfDone),
    managerDone: num(item.managerDone),
    peerDone: num(item.peerDone)
  }
}

export function toCycleView(item) {
  return cycleCore(item)
}

export function toCycleList(payload) {
  const items = listOf(payload).map(toCycleView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: payload?.summary || {
      active: items.filter(item => item.status !== 'CLOSED').length,
      closed: items.filter(item => item.status === 'CLOSED').length,
      calibration: items.filter(item => item.status === 'CALIBRATION').length
    }
  }
}

export function toCycleDetail(payload) {
  if (!payload) {
    return null
  }
  return {
    cycle: toCycleView(payload.cycle || payload),
    goals: listOf(payload, ['goals']).map(toGoalView),
    reviews: listOf(payload, ['reviews']).map(toReviewView),
    results: listOf(payload, ['results']).map(toCalibrationRow),
    distribution: payload.distribution || []
  }
}

export function toGoalView(item = {}) {
  const owner = employeeOf(item)
  const keyResults = listOf(item, ['keyResults', 'krs']).map((kr, index) => ({
    id: kr.id || `kr_${index + 1}`,
    title: kr.title || '',
    target: num(kr.target),
    current: num(kr.current),
    unit: kr.unit || '',
    weight: num(kr.weight),
    progress: num(kr.progress)
  }))
  return {
    id: item.id,
    cycleId: item.cycleId || item.cycle?.id || '',
    ownerId: owner.id,
    ownerName: owner.name,
    departmentId: item.department?.id || item.departmentId || '',
    departmentName: owner.departmentName,
    positionName: owner.positionName,
    scope: item.scope || 'INDIVIDUAL',
    type: item.type || 'OKR',
    objective: item.objective || item.title || '',
    weight: num(item.weight),
    progress: num(item.progress),
    confidence: item.confidence || 'ON_TRACK',
    status: item.status || 'ACTIVE',
    updatedAt: item.updatedAt || '',
    keyResults
  }
}

export function toGoalList(payload) {
  const items = listOf(payload).map(toGoalView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: payload?.summary || {
      total: items.length,
      onTrack: items.filter(item => item.confidence === 'ON_TRACK').length,
      atRisk: items.filter(item => item.confidence !== 'ON_TRACK').length,
      avgProgress: items.length
        ? round1(items.reduce((sum, item) => sum + item.progress, 0) / items.length)
        : 0
    }
  }
}

export function toGoalRequest(body = {}) {
  return {
    cycleId: body.cycleId,
    ownerId: body.ownerId || null,
    scope: body.scope || 'INDIVIDUAL',
    type: body.type || 'OKR',
    objective: body.objective,
    weight: num(body.weight, 20),
    progress: num(body.progress),
    confidence: body.confidence || 'ON_TRACK',
    status: body.status || 'ACTIVE',
    keyResults: (body.keyResults || []).map(kr => ({
      title: kr.title,
      target: num(kr.target),
      current: num(kr.current),
      unit: kr.unit || '',
      weight: num(kr.weight),
      progress: num(kr.progress)
    }))
  }
}

export function toGoalUpdate(body = {}) {
  return {
    type: body.type,
    objective: body.objective,
    weight: body.weight === undefined ? undefined : num(body.weight),
    progress: body.progress === undefined ? undefined : num(body.progress),
    confidence: body.confidence,
    status: body.status,
    scope: body.scope,
    keyResults: Array.isArray(body.keyResults)
      ? body.keyResults.map(kr => ({
          id: kr.id,
          title: kr.title,
          target: num(kr.target),
          current: num(kr.current),
          unit: kr.unit || '',
          weight: num(kr.weight),
          progress: num(kr.progress)
        }))
      : undefined
  }
}

export function toGoalProgressRequest(body = {}) {
  return {
    progress: body.progress === undefined ? undefined : num(body.progress),
    confidence: body.confidence,
    keyResults: Array.isArray(body.keyResults)
      ? body.keyResults.map(kr => ({
          id: kr.id,
          current: num(kr.current),
          progress: num(kr.progress)
        }))
      : undefined
  }
}

export function toReviewView(item = {}) {
  const employee = employeeOf(item)
  const scores = item.scores || {}
  const values = [scores.performance, scores.capability, scores.values]
    .map(Number)
    .filter(value => value > 0)
  return {
    id: item.id,
    cycleId: item.cycleId || item.cycle?.id || '',
    employeeId: employee.id,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    positionName: employee.positionName,
    type: item.type || 'SELF',
    typeLabel: item.typeLabel || '',
    reviewerId: item.reviewer?.id || item.reviewerId || '',
    reviewerName: pickName(item.reviewer) || item.reviewerName || '',
    status: item.status || 'PENDING',
    dueDate: item.dueDate || '',
    scores: {
      performance: num(scores.performance),
      capability: num(scores.capability),
      values: num(scores.values)
    },
    score: item.score === undefined
      ? (values.length ? round1(values.reduce((sum, value) => sum + value, 0) / values.length) : 0)
      : num(item.score),
    overall: item.overall || item.grade || '',
    highlights: item.highlights || '',
    improvements: item.improvements || '',
    comment: item.comment || '',
    submittedAt: item.submittedAt || ''
  }
}

export function toReviewList(payload) {
  const items = listOf(payload).map(toReviewView)
  return {
    items,
    total: num(payload?.total, items.length),
    summary: payload?.summary || {
      total: items.length,
      submitted: items.filter(item => item.status === 'SUBMITTED').length,
      pending: items.filter(item => item.status !== 'SUBMITTED').length,
      self: items.filter(item => item.type === 'SELF').length,
      manager: items.filter(item => item.type === 'MANAGER').length,
      peer: items.filter(item => item.type === 'PEER').length
    }
  }
}

export function toReviewSubmitRequest(body = {}) {
  return {
    scores: {
      performance: num(body.scores?.performance),
      capability: num(body.scores?.capability),
      values: num(body.scores?.values)
    },
    overall: body.overall,
    highlights: body.highlights || '',
    improvements: body.improvements || '',
    comment: body.comment || ''
  }
}

export function toCalibrationRow(item = {}) {
  const employee = employeeOf(item)
  return {
    id: item.id,
    cycleId: item.cycleId || '',
    employeeId: employee.id,
    employeeName: employee.name,
    departmentId: item.department?.id || item.departmentId || '',
    departmentName: employee.departmentName,
    positionName: employee.positionName,
    selfScore: num(item.selfScore),
    managerScore: num(item.managerScore),
    peerScore: num(item.peerScore),
    finalScore: num(item.finalScore),
    grade: item.grade || '',
    calibratedGrade: item.calibratedGrade || '',
    status: item.status || 'PENDING',
    remark: item.remark || '',
    updatedAt: item.updatedAt || ''
  }
}

export function toCalibrationList(payload) {
  const items = listOf(payload).map(toCalibrationRow)
  return {
    items,
    total: num(payload?.total, items.length),
    distribution: payload?.distribution || [],
    summary: payload?.summary || {
      total: items.length,
      pending: items.filter(item => item.status === 'PENDING').length,
      calibrated: items.filter(item => item.status === 'CALIBRATED').length,
      published: items.filter(item => item.status === 'PUBLISHED').length
    }
  }
}

export function toCalibrationRequest(body = {}) {
  return {
    grade: body.grade,
    remark: body.remark
  }
}
