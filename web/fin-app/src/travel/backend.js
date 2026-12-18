// 商旅与差旅真实接口适配层：把 /api/fin/travel/** 出参转换为组件视图模型
// 后端契约并行扩展中：字段命名差异集中在此，未就绪字段按 REST 约定兜底，联调时仅收敛本文件。

const round2 = value => Math.round((Number(value) || 0) * 100) / 100

function pick(source, keys, fallback = undefined) {
  if (!source || typeof source !== 'object') {
    return fallback
  }
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && source[key] !== '') {
      return source[key]
    }
  }
  return fallback
}

function listOf(payload) {
  if (!payload) {
    return []
  }
  if (Array.isArray(payload)) {
    return payload
  }
  const value = payload.items || payload.records || payload.rows || payload.list || payload.content
  return Array.isArray(value) ? value : []
}

function upper(value, fallback = '') {
  return String(value || fallback).toUpperCase()
}

function num(value) {
  return round2(Number(value) || 0)
}

function daysBetween(start, end) {
  const from = new Date(`${start}T00:00:00`)
  const to = new Date(`${end}T00:00:00`)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return 0
  }
  return Math.max(1, Math.round((to - from) / 86400000) + 1)
}

const REQUEST_STATUS = {
  CREATED: 'DRAFT',
  NEW: 'DRAFT',
  DRAFT: 'DRAFT',
  PENDING: 'SUBMITTED',
  SUBMITTED: 'SUBMITTED',
  APPROVING: 'SUBMITTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  DECLINED: 'REJECTED',
  CLOSED: 'CLOSED',
  FINISHED: 'CLOSED'
}

const BOOKING_STATUS = {
  CREATED: 'BOOKED',
  BOOKED: 'BOOKED',
  CONFIRMED: 'BOOKED',
  CHANGED: 'CHANGED',
  RESCHEDULED: 'CHANGED',
  CANCELLED: 'CANCELLED',
  CANCELED: 'CANCELLED',
  USED: 'USED',
  COMPLETED: 'USED'
}

const RECON_STATUS = {
  PENDING: 'PENDING',
  DRAFT: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  MATCHED: 'CONFIRMED',
  WRITTEN_BACK: 'WRITTEN_BACK',
  WRITTENBACK: 'WRITTEN_BACK',
  CLOSED: 'WRITTEN_BACK'
}

const BOOKING_TYPE = {
  FLIGHT: 'FLIGHT',
  AIR: 'FLIGHT',
  AIRLINE: 'FLIGHT',
  HOTEL: 'HOTEL',
  ACCOMMODATION: 'HOTEL',
  CAR: 'CAR',
  VEHICLE: 'CAR',
  TAXI: 'CAR'
}

export function toTravelRequest(item = {}) {
  const startDate = pick(item, ['startDate', 'departDate', 'beginDate'], '')
  const endDate = pick(item, ['endDate', 'returnDate', 'finishDate'], startDate)
  return {
    id: String(pick(item, ['id', 'requestId'], '')),
    no: pick(item, ['no', 'requestNo', 'code', 'billNo'], ''),
    applicant: pick(item, ['applicant', 'applicantName', 'employeeName', 'createdByName'], ''),
    department: pick(item, ['department', 'departmentName', 'deptName'], ''),
    origin: pick(item, ['origin', 'fromCity', 'departCity'], ''),
    destination: pick(item, ['destination', 'toCity', 'arriveCity'], ''),
    purpose: pick(item, ['purpose', 'reason', 'subject'], ''),
    startDate,
    endDate,
    days: Number(pick(item, ['days', 'travelDays'], 0)) || daysBetween(startDate, endDate),
    budget: num(pick(item, ['budget', 'estimatedAmount', 'amount'], 0)),
    level: upper(pick(item, ['level', 'levelCode', 'employeeLevel'], 'P6')),
    status: REQUEST_STATUS[upper(pick(item, ['status'], 'DRAFT'))] || 'DRAFT',
    overStandard: pick(item, ['overStandard', 'exceedStandard'], false) === true,
    submittedAt: pick(item, ['submittedAt', 'submitTime', 'createdAt'], ''),
    approvedBy: pick(item, ['approvedBy', 'approverName', 'approver'], ''),
    approvedAt: pick(item, ['approvedAt', 'approveTime'], ''),
    comment: pick(item, ['comment', 'approveComment', 'remark'], ''),
    tripNo: pick(item, ['tripNo', 'tripCode'], '')
  }
}

export function toTravelRequests(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTravelRequest),
    total: Number(payload?.total) || rows.length,
    summary: {
      draft: Number(pick(payload?.summary, ['draft'], 0)),
      pending: Number(pick(payload?.summary, ['pending', 'submitted'], 0)),
      approved: Number(pick(payload?.summary, ['approved'], 0)),
      rejected: Number(pick(payload?.summary, ['rejected'], 0)),
      budget: num(pick(payload?.summary, ['budget', 'totalBudget'], 0))
    }
  }
}

export function toTravelRequestCreate(body = {}) {
  return {
    applicant: body.applicant,
    department: body.department || null,
    origin: body.origin || null,
    destination: body.destination,
    purpose: body.purpose || null,
    startDate: body.startDate,
    endDate: body.endDate,
    budget: num(body.budget),
    level: body.level || null,
    submit: body.submit === true,
    overStandard: body.overStandard === true
  }
}

export function toTravelStandard(item = {}) {
  return {
    id: String(pick(item, ['id', 'standardId'], '')),
    level: upper(pick(item, ['level', 'levelCode'], 'P6')),
    cityTier: upper(pick(item, ['cityTier', 'cityLevel', 'tier'], 'C')),
    hotelLimit: num(pick(item, ['hotelLimit', 'hotelStandard'], 0)),
    mealAllowance: num(pick(item, ['mealAllowance', 'mealStandard'], 0)),
    localTransport: num(pick(item, ['localTransport', 'transportLimit', 'localStandard'], 0)),
    flightClass: upper(pick(item, ['flightClass', 'cabinClass'], 'ECONOMY')),
    effectiveFrom: pick(item, ['effectiveFrom', 'startDate'], '')
  }
}

export function toTravelStandards(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTravelStandard),
    total: Number(payload?.total) || rows.length,
    updatedAt: pick(payload, ['updatedAt', 'versionDate'], ''),
    version: pick(payload, ['version', 'name'], '差旅费用标准')
  }
}

export function toTravelBooking(item = {}) {
  return {
    id: String(pick(item, ['id', 'bookingId'], '')),
    no: pick(item, ['no', 'bookingNo', 'code'], ''),
    type: BOOKING_TYPE[upper(pick(item, ['type', 'bookingType', 'category'], 'FLIGHT'))] || 'FLIGHT',
    traveler: pick(item, ['traveler', 'travelerName', 'passengerName', 'employeeName'], ''),
    requestNo: pick(item, ['requestNo', 'travelRequestNo', 'applyNo'], ''),
    supplier: pick(item, ['supplier', 'supplierName', 'vendor'], ''),
    title: pick(item, ['title', 'description', 'productName'], ''),
    route: pick(item, ['route', 'routeCode'], ''),
    departDate: pick(item, ['departDate', 'startDate', 'departTime'], ''),
    returnDate: pick(item, ['returnDate', 'endDate', 'returnTime'], ''),
    amount: num(pick(item, ['amount', 'totalAmount', 'price'], 0)),
    status: BOOKING_STATUS[upper(pick(item, ['status'], 'BOOKED'))] || 'BOOKED',
    policy: upper(pick(item, ['policy', 'policyStatus', 'standardStatus'], 'WITHIN')) === 'OVER' ? 'OVER' : 'WITHIN',
    changedFrom: pick(item, ['changedFrom', 'originalSchedule'], ''),
    changeFee: num(pick(item, ['changeFee', 'fee'], 0)),
    reason: pick(item, ['reason', 'changeReason', 'cancelReason'], ''),
    invoiceNo: pick(item, ['invoiceNo', 'invoiceCode'], '')
  }
}

export function toTravelBookings(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTravelBooking),
    total: Number(payload?.total) || rows.length,
    summary: {
      booked: Number(pick(payload?.summary, ['booked'], 0)),
      changed: Number(pick(payload?.summary, ['changed'], 0)),
      cancelled: Number(pick(payload?.summary, ['cancelled', 'canceled'], 0)),
      amount: num(pick(payload?.summary, ['amount', 'totalAmount'], 0))
    }
  }
}

export function toTravelReconciliation(item = {}) {
  return {
    id: String(pick(item, ['id', 'reconciliationId', 'statementId'], '')),
    no: pick(item, ['no', 'statementNo', 'code'], ''),
    period: pick(item, ['period', 'periodNo', 'month'], ''),
    channel: pick(item, ['channel', 'supplier', 'platform'], '商旅平台'),
    requestCount: Number(pick(item, ['requestCount', 'tripCount'], 0)),
    bookingCount: Number(pick(item, ['bookingCount', 'orderCount'], 0)),
    totalAmount: num(pick(item, ['totalAmount', 'amount'], 0)),
    invoiceCount: Number(pick(item, ['invoiceCount'], 0)),
    difference: num(pick(item, ['difference', 'diffAmount'], 0)),
    status: RECON_STATUS[upper(pick(item, ['status'], 'PENDING'))] || 'PENDING',
    expenseReportNo: pick(item, ['expenseReportNo', 'expenseNo', 'reportNo'], ''),
    confirmedAt: pick(item, ['confirmedAt', 'confirmTime'], ''),
    writtenBackAt: pick(item, ['writtenBackAt', 'writeBackTime'], '')
  }
}

export function toTravelReconciliations(payload) {
  const rows = listOf(payload)
  return {
    items: rows.map(toTravelReconciliation),
    total: Number(payload?.total) || rows.length,
    summary: {
      confirmed: Number(pick(payload?.summary, ['confirmed'], 0)),
      writtenBack: Number(pick(payload?.summary, ['writtenBack', 'writtenBackCount'], 0)),
      amount: num(pick(payload?.summary, ['amount', 'totalAmount'], 0)),
      invoiceCount: Number(pick(payload?.summary, ['invoiceCount'], 0))
    }
  }
}

export function toTravelDashboard({ requests = [], bookings = [], reconciliations = [], dashboard = null } = {}) {
  const requestRows = (requests || []).map(toTravelRequest)
  const bookingRows = (bookings || []).map(toTravelBooking)
  const reconRows = (reconciliations || []).map(toTravelReconciliation)
  const kpiSource = dashboard?.kpis || {}
  const asOfDate = pick(dashboard, ['asOfDate'], new Date().toISOString().slice(0, 10))
  return {
    asOfDate,
    currentPeriod: pick(dashboard, ['currentPeriod'], asOfDate.slice(0, 7)),
    kpis: {
      pending: Number(pick(kpiSource, ['pending'], 0))
        || requestRows.filter(item => item.status === 'SUBMITTED').length,
      traveling: Number(pick(kpiSource, ['traveling'], 0))
        || requestRows.filter(item =>
          item.status === 'APPROVED' && item.startDate <= asOfDate && item.endDate >= asOfDate).length,
      approved: Number(pick(kpiSource, ['approved'], 0))
        || requestRows.filter(item => item.status === 'APPROVED').length,
      monthAmount: num(pick(kpiSource, ['monthAmount'], 0))
        || round2(bookingRows.filter(item => item.status !== 'CANCELLED')
          .reduce((sum, item) => sum + item.amount, 0)),
      saved: num(pick(kpiSource, ['saved'], 0)),
      overStandard: Number(pick(kpiSource, ['overStandard'], 0))
        || requestRows.filter(item => item.overStandard).length,
      writeBackDue: Number(pick(kpiSource, ['writeBackDue'], 0))
        || reconRows.filter(item => item.status === 'CONFIRMED').length
    },
    trend: Array.isArray(dashboard?.trend) ? dashboard.trend : [],
    pending: requestRows.filter(item => item.status === 'SUBMITTED').slice(0, 5),
    upcoming: bookingRows.filter(item => ['BOOKED', 'CHANGED'].includes(item.status)).slice(0, 5)
  }
}
