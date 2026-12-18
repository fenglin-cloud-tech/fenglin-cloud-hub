// 真实接口适配层：把 /api/eam/** 的契约出参转换为组件视图模型，并把表单字段翻译为契约入参。
// 契约文件 ecosystem/contracts/openapi/eam.yaml 由后端团队维护；本层对字段命名做了兼容性映射
// （originalCost/originalValue、netBookValue/netValue 等），路径保持 /api/eam/** 的 REST 布局。

import { DEPRECIATION_METHOD_LABELS } from './constants'

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function pickFirst(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '')
}

function pageOf(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length, page: 1, size: payload.length }
  }
  return payload || {}
}

export function toAttachment(item, index = 0) {
  return {
    id: item.id || `att_${index}`,
    name: item.name || item.fileName || '附件',
    size: item.size || item.fileSize || '—',
    type: item.type || text(item.name || item.fileName).split('.').pop(),
    uploadedAt: item.uploadedAt || item.createdAt || '',
    placeholder: item.placeholder !== false
  }
}

export function toTimelineItem(item, index = 0) {
  return {
    id: item.id || `tl_${index}`,
    at: item.at || item.occurredAt || item.eventDate || item.createdAt || item.effectiveDate || '',
    type: item.type || item.eventType || item.action || 'EVENT',
    title:
      item.title || item.eventTypeLabel || item.eventLabel || item.actionLabel || '资产变更',
    operator: item.operator || item.operatorName || '',
    detail: item.detail || item.remark || ''
  }
}

export function toDepreciationRow(item) {
  return {
    period: item.period || item.periodNo || '',
    amount: num(pickFirst(item.amount, item.depreciation, item.monthlyAmount)),
    accumulated: num(pickFirst(item.accumulated, item.accumulatedDepreciation, item.accumulatedAfter)),
    netValue: num(pickFirst(item.netValue, item.netBookValue, item.netAfter)),
    status: item.status || 'POSTED'
  }
}

/** 折旧明细行：契约 DepreciationLine（assetName/netBefore/netAfter）与视图模型字段兼容 */
export function toDepreciationLine(item) {
  return {
    assetId: item.assetId || item.id || '',
    assetNo: text(item.assetNo),
    name: text(pickFirst(item.name, item.assetName)),
    categoryName: text(pickFirst(item.categoryName, item.categoryCode)),
    method: item.method || 'STRAIGHT_LINE',
    amount: num(pickFirst(item.amount, item.depreciation, item.monthlyAmount)),
    accumulatedBefore: num(pickFirst(item.accumulatedBefore, item.netBefore, 0)),
    accumulatedAfter: num(pickFirst(item.accumulatedAfter, item.accumulated)),
    netValueAfter: num(pickFirst(item.netValueAfter, item.netAfter, item.netValue)),
    status: item.status || 'NORMAL',
    reason: item.reason || ''
  }
}

export function toAsset(raw) {
  if (!raw) {
    return null
  }
  const category = raw.category || {}
  const department = raw.department || {}
  const location = raw.location || {}
  const originalValue = num(pickFirst(raw.originalValue, raw.originalCost, raw.purchaseValue, raw.cost))
  const accumulatedDepreciation = num(
    pickFirst(raw.accumulatedDepreciation, raw.accumulated, raw.depreciatedAmount)
  )
  const netValue = num(pickFirst(raw.netValue, raw.netBookValue, originalValue - accumulatedDepreciation))
  const residualRate = num(pickFirst(raw.residualRate, raw.salvageRate))
  const usefulLifeMonths = num(pickFirst(raw.usefulLifeMonths, raw.usefulLife)) || 60
  const monthlyDepreciation = num(
    pickFirst(
      raw.monthlyDepreciation,
      raw.monthlyAmount,
      raw.depreciationPerMonth,
      originalValue > 0
        ? (originalValue * (1 - residualRate)) / usefulLifeMonths
        : 0
    )
  )
  return {
    id: raw.id || raw.assetId || '',
    assetNo: text(pickFirst(raw.assetNo, raw.code, raw.number)),
    name: text(raw.name || raw.assetName),
    categoryId: text(pickFirst(raw.categoryId, category.id)),
    categoryName: text(pickFirst(raw.categoryName, category.name)),
    departmentId: text(pickFirst(raw.departmentId, department.id)),
    departmentName: text(pickFirst(raw.departmentName, department.name)),
    locationId: text(pickFirst(raw.locationId, location.id)),
    locationName: text(pickFirst(raw.locationName, location.name)),
    company: text(pickFirst(raw.company, location.company)),
    status: raw.status || 'IN_USE',
    spec: text(pickFirst(raw.spec, raw.specification, raw.model)),
    brand: text(raw.brand),
    unit: text(raw.unit) || '台',
    quantity: num(raw.quantity) || 1,
    originalValue,
    accumulatedDepreciation,
    netValue,
    residualRate,
    residualValue: num(pickFirst(raw.residualValue, raw.salvageValue, originalValue * residualRate)),
    monthlyDepreciation,
    method: raw.method || raw.depreciationMethod || 'STRAIGHT_LINE',
    methodLabel:
      raw.methodLabel || DEPRECIATION_METHOD_LABELS[raw.method || raw.depreciationMethod] || '',
    usefulLifeMonths: num(pickFirst(raw.usefulLifeMonths, raw.usefulLife)) || 60,
    usedMonths: num(pickFirst(raw.usedMonths, raw.depreciatedMonths)),
    remainingMonths: num(
      pickFirst(
        raw.remainingMonths,
        (num(pickFirst(raw.usefulLifeMonths, raw.usefulLife)) || 60) -
          num(pickFirst(raw.usedMonths, raw.depreciatedMonths))
      )
    ),
    purchaseDate: text(raw.purchaseDate),
    startDate: text(pickFirst(raw.startDate, raw.inServiceDate, raw.availableDate)),
    supplier: text(raw.supplier || raw.supplierName),
    keeperName: text(pickFirst(raw.keeperName, raw.custodian, raw.custodianName)),
    // 契约只有一个保管人字段：在用/借出时视为使用人，入账未领用时仅作保管人
    userName: text(
      pickFirst(
        raw.userName,
        ['IN_USE', 'BORROWED'].includes(raw.status) ? raw.custodianName : '',
        raw.employeeName,
        raw.holderName
      )
    ),
    userEmployeeNo: text(raw.userEmployeeNo || raw.employeeNo),
    warrantyEnd: text(raw.warrantyEnd || raw.warrantyExpireDate),
    borrowedBy: text(raw.borrowedBy || raw.borrower),
    borrowDate: text(raw.borrowDate),
    borrowDueDate: text(raw.borrowDueDate || raw.expectedReturnDate),
    repairVendor: text(raw.repairVendor || raw.vendor),
    repairReason: text(raw.repairReason || raw.repairRemark),
    repairDate: text(raw.repairDate),
    scrapReason: text(raw.scrapReason),
    scrapDate: text(pickFirst(raw.scrapDate, raw.disposedAt)),
    disposeType: text(raw.disposeType),
    remark: text(raw.remark),
    timeline: (raw.timeline || raw.movements || raw.events || []).map(toTimelineItem),
    attachments: (raw.attachments || raw.files || []).map(toAttachment),
    depreciationSchedule: (raw.depreciationSchedule || raw.depreciations || raw.depreciationRows || []).map(
      toDepreciationRow
    )
  }
}

/** 详情接口返回 { asset, timeline }；兼容直接返回资产卡片的实现 */
export function toAssetDetail(raw) {
  if (!raw) {
    return null
  }
  const asset = toAsset(raw.asset || raw)
  if (!asset) {
    return null
  }
  const timeline = raw.timeline || asset.timeline || []
  return { ...asset, timeline: timeline.map(toTimelineItem) }
}

export function toAssetPage(payload) {
  const page = pageOf(payload)
  return {
    items: (page.items || page.records || []).map(toAsset),
    total: num(page.total),
    page: num(page.page) || 1,
    size: num(page.size) || 10,
    summary: page.summary
      ? {
          count: num(page.summary.count),
          originalValue: num(pickFirst(page.summary.originalValue, page.summary.originalCost)),
          netValue: num(pickFirst(page.summary.netValue, page.summary.netBookValue))
        }
      : null
  }
}

export function toOverview(raw) {
  if (!raw) {
    return null
  }
  const totals = raw.totals || {}
  return {
    period: raw.period || '',
    totals: {
      count: num(pickFirst(totals.count, totals.assetCount)),
      originalValue: num(pickFirst(totals.originalValue, totals.originalCost)),
      netValue: num(pickFirst(totals.netValue, totals.netBookValue)),
      accumulatedDepreciation: num(totals.accumulatedDepreciation),
      monthlyDepreciation: num(pickFirst(totals.monthlyDepreciation, totals.currentMonthDepreciation)),
      idleCount: num(totals.idleCount),
      repairingCount: num(totals.repairingCount),
      borrowedCount: num(totals.borrowedCount),
      lostCount: num(totals.lostCount),
      disposedCount: num(totals.disposedCount)
    },
    byCategory: (raw.byCategory || raw.categories || []).map(item => ({
      categoryId: text(pickFirst(item.categoryId, item.id)),
      name: text(pickFirst(item.name, item.categoryName)),
      count: num(item.count),
      originalValue: num(pickFirst(item.originalValue, item.originalCost)),
      netValue: num(pickFirst(item.netValue, item.netBookValue)),
      ratio: num(item.ratio)
    })),
    byDepartment: (raw.byDepartment || raw.departments || []).map(item => ({
      departmentId: text(pickFirst(item.departmentId, item.id)),
      name: text(pickFirst(item.name, item.departmentName)),
      count: num(item.count),
      netValue: num(pickFirst(item.netValue, item.netBookValue)),
      originalValue: num(pickFirst(item.originalValue, item.originalCost))
    })),
    byStatus: (raw.byStatus || raw.statuses || []).map(item => ({
      status: item.status || item.value,
      name: item.name || item.label || item.status,
      count: num(item.count),
      ratio: num(item.ratio)
    })),
    recentMovements: (raw.recentMovements || raw.movements || []).map((item, index) => ({
      id: item.id || `mv_${index}`,
      assetId: item.assetId || '',
      assetNo: text(item.assetNo),
      assetName: text(pickFirst(item.assetName, item.name)),
      at: item.at || item.occurredAt || '',
      type: item.type || item.action || 'EVENT',
      title: item.title || item.actionLabel || '资产变更',
      operator: item.operator || '',
      detail: item.detail || item.remark || ''
    })),
    depreciation: { posted: Boolean(raw.depreciation?.posted || raw.depreciationPosted) },
    inventory: {
      activePlanCount: num(raw.inventory?.activePlanCount),
      pendingTaskCount: num(raw.inventory?.pendingTaskCount)
    }
  }
}

export function toDepreciationPreview(raw) {
  if (!raw) {
    return null
  }
  const items = (raw.items || []).map(toDepreciationLine)
  return {
    period: raw.period || '',
    alreadyRun: Boolean(raw.alreadyRun || raw.posted),
    assetCount: num(pickFirst(raw.assetCount, items.length)),
    skippedCount: num(raw.skippedCount),
    amount: num(pickFirst(raw.amount, raw.totalAmount)),
    items,
    run: raw.run || null
  }
}

export function toDepreciationRun(raw) {
  if (!raw) {
    return null
  }
  return {
    id: raw.id || raw.period || '',
    period: raw.period || raw.periodNo || '',
    status: raw.status || 'POSTED',
    assetCount: num(raw.assetCount),
    amount: num(pickFirst(raw.amount, raw.totalAmount)),
    eventId: raw.eventId || '',
    operator: raw.operator || '',
    runAt: raw.runAt || raw.createdAt || '',
    remark: raw.remark || '',
    items: (raw.items || []).map(toDepreciationLine)
  }
}

export function toDepreciationRuns(payload) {
  const page = pageOf(payload)
  return (page.items || []).map(item => ({
    id: item.id || item.period,
    period: item.period || item.periodNo || '',
    runAt: item.runAt || item.createdAt || '',
    operator: item.operator || '',
    assetCount: num(item.assetCount),
    amount: num(pickFirst(item.amount, item.totalAmount)),
    status: item.status || 'POSTED'
  }))
}

/** 折旧明细分页 → 资产卡片折旧明细行（按期间倒序展示） */
export function toDepreciationRows(payload) {
  const page = pageOf(payload)
  return (page.items || []).map(item => ({
    period: item.period || item.periodNo || '',
    amount: num(item.amount),
    accumulated: num(pickFirst(item.accumulatedAfter, item.accumulated)),
    netValue: num(pickFirst(item.netAfter, item.netValue)),
    status: item.status || 'POSTED'
  }))
}

export function toInventoryTask(raw) {
  return {
    id: raw.id || '',
    planId: raw.planId || '',
    assetId: raw.assetId || '',
    assetNo: text(raw.assetNo),
    name: text(pickFirst(raw.name, raw.assetName, raw.surplusName)),
    categoryId: text(raw.categoryId || raw.surplusCategoryId),
    categoryName: text(raw.categoryName),
    departmentName: text(raw.departmentName),
    expectedLocationId: text(raw.expectedLocationId),
    expectedLocationName: text(raw.expectedLocationName),
    actualLocationId: text(raw.actualLocationId),
    actualLocationName: text(raw.actualLocationName),
    result: raw.result || raw.checkResult || 'PENDING',
    differenceType: raw.differenceType || '',
    surplusName: text(raw.surplusName),
    surplusSpec: text(raw.surplusSpec),
    surplusCategoryId: text(raw.surplusCategoryId),
    surplusOriginalCost: num(raw.surplusOriginalCost),
    handled: Boolean(raw.handled),
    handler: text(raw.handler),
    handledAt: text(raw.handledAt),
    remark: text(raw.remark),
    handleRemark: text(raw.handleRemark || raw.remark),
    checkedBy: text(raw.checkedBy || raw.handler),
    checkedAt: text(raw.checkedAt)
  }
}

/** 详情接口返回 { plan, tasks }；兼容直接返回计划（含 tasks）的实现 */
export function toInventoryPlan(raw, { withTasks = false } = {}) {
  if (!raw) {
    return null
  }
  const source = raw.plan || raw
  const tasks = (raw.tasks || source.tasks || []).map(toInventoryTask)
  return {
    id: source.id || '',
    code: text(pickFirst(source.code, source.planNo)),
    name: text(source.name),
    scope: text(pickFirst(source.scope, source.scopeDepartmentName)),
    categoryId: text(source.categoryId),
    locationId: text(source.locationId),
    departmentId: text(pickFirst(source.departmentId, source.scopeDepartmentId)),
    owner: text(source.owner || source.ownerName),
    startDate: text(pickFirst(source.startDate, source.plannedDate)),
    endDate: text(source.endDate),
    plannedDate: text(pickFirst(source.plannedDate, source.startDate)),
    status: source.status || 'DRAFT',
    remark: text(source.remark),
    taskCount: num(pickFirst(source.taskCount, tasks.length)),
    checkedCount: num(source.checkedCount),
    surplusCount: num(pickFirst(source.surplusCount, source.gainCount)),
    deficitCount: num(pickFirst(source.deficitCount, source.lossCount)),
    pendingHandleCount: num(source.pendingHandleCount),
    tasks: withTasks ? tasks : undefined
  }
}

export function toInventoryPlans(payload) {
  const page = pageOf(payload)
  return (page.items || []).map(item => toInventoryPlan(item))
}

function optionsOf(list = []) {
  return list.map(item => ({
    value: item.code || item.value || '',
    label: item.name || item.label || item.code || ''
  }))
}

export function toMeta(raw) {
  const data = raw || {}
  return {
    currentPeriod: data.currentPeriod || '',
    statuses: optionsOf(data.statuses || data.assetStatuses),
    methods: optionsOf(data.methods || data.depreciationMethods),
    categories: (data.categories || []).map(item => ({
      id: item.id,
      code: text(item.code),
      name: text(item.name),
      method: item.method || item.depreciationMethod || 'STRAIGHT_LINE',
      usefulLifeMonths: num(pickFirst(item.usefulLifeMonths, item.usefulLife)),
      residualRate: num(pickFirst(item.residualRate, item.salvageRate)),
      description: text(item.description),
      assetCount: num(item.assetCount)
    })),
    locations: (data.locations || []).map(item => ({
      id: item.id,
      code: text(item.code),
      name: text(item.name),
      address: text(item.address),
      assetCount: num(item.assetCount)
    })),
    departments: (data.departments || []).map(item => ({
      id: item.id,
      name: text(item.name),
      code: text(item.code)
    }))
  }
}

/** 购置入账入参：契约 CreateAssetRequest，仅提交后端落库字段 */
export function toAssetRequest(body = {}) {
  return {
    name: text(body.name).trim(),
    categoryId: body.categoryId || null,
    departmentId: body.departmentId || null,
    departmentName: body.departmentName || null,
    locationId: body.locationId || null,
    spec: body.spec || null,
    purchaseDate: body.purchaseDate || null,
    originalCost: Number(body.originalValue ?? body.originalCost) || 0,
    custodianName: body.keeperName || body.userName || null,
    remark: body.remark || null
  }
}

/** 动作入参：与 /api/eam/assets/{id}/{action} 的请求体一致 */
export function toActionRequest(action, body = {}) {
  switch (action) {
    case 'issue':
      return {
        departmentId: body.departmentId || null,
        departmentName: body.departmentName || null,
        custodianId: body.custodianId || null,
        custodianName: body.custodianName || body.userName || null,
        locationId: body.locationId || null,
        date: body.date || null,
        remark: body.remark || null
      }
    case 'return':
      return {
        locationId: body.locationId || null,
        date: body.date || null,
        remark: body.remark || null
      }
    case 'transfer':
      return {
        departmentId: body.departmentId || null,
        departmentName: body.departmentName || null,
        custodianId: body.custodianId || null,
        custodianName: body.custodianName || null,
        locationId: body.locationId || null,
        date: body.date || null,
        reason: body.reason || body.remark || null
      }
    case 'borrow':
      return {
        borrower: body.borrower || body.borrowedBy || null,
        borrowerDepartment: body.borrowerDepartment || null,
        date: body.date || null,
        remark: body.remark || null
      }
    case 'give-back':
      return {
        date: body.date || null,
        remark: body.remark || null
      }
    case 'repair':
      return {
        action: body.action || 'START',
        vendor: body.vendor || body.repairVendor || null,
        cost: Number(body.cost) || 0,
        date: body.date || null,
        remark: body.remark || body.repairReason || null
      }
    case 'dispose':
      return {
        disposeType: body.disposeType || 'SCRAP',
        disposeDate: body.disposeDate || body.scrapDate || body.date || null,
        income: Number(body.income) || 0,
        reason: body.reason || body.scrapReason || null
      }
    default:
      return { ...body }
  }
}

/** 新建盘点计划入参：契约 CreatePlanRequest（范围按部门 + 计划起止日期） */
export function toInventoryRequest(body = {}) {
  const plannedDate = body.plannedDate || body.startDate || null
  return {
    name: text(body.name).trim(),
    startDate: plannedDate,
    endDate: body.endDate || plannedDate,
    scopeDepartmentId: body.departmentId || body.scopeDepartmentId || null,
    scopeDepartmentName: body.departmentName || body.scopeDepartmentName || null,
    owner: body.owner || null,
    remark: body.remark || null
  }
}

export function toCategoryRequest(body = {}) {
  return {
    code: body.code || null,
    name: text(body.name).trim(),
    method: body.method || 'STRAIGHT_LINE',
    usefulLifeMonths: Number(body.usefulLifeMonths) || 0,
    residualRate: Number(body.residualRate) || 0
  }
}

export function toLocationRequest(body = {}) {
  return {
    code: body.code || null,
    name: text(body.name).trim(),
    address: body.address || null
  }
}

/* ---------- 设施与空间 ---------- */

function listPayload(payload) {
  const page = pageOf(payload)
  return page.items || page.records || (Array.isArray(payload) ? payload : [])
}

export function toFacilityOverview(raw) {
  if (!raw) {
    return null
  }
  const seats = raw.seats || {}
  const meeting = raw.meeting || raw.meetingRooms || {}
  const access = raw.access || {}
  const visitors = raw.visitors || {}
  const energy = raw.energy || {}
  const workOrders = raw.workOrders || {}
  return {
    updatedAt: text(pickFirst(raw.updatedAt, raw.generatedAt)),
    buildings: num(raw.buildings ?? raw.buildingCount),
    floors: num(raw.floors ?? raw.floorCount),
    rooms: num(raw.rooms ?? raw.roomCount),
    seats: {
      total: num(pickFirst(seats.total, seats.count)),
      occupied: num(pickFirst(seats.occupied, seats.occupiedCount)),
      vacant: num(pickFirst(seats.vacant, seats.vacantCount)),
      reserved: num(seats.reserved),
      maintenance: num(seats.maintenance),
      occupancyRate: num(pickFirst(seats.occupancyRate, seats.rate))
    },
    meeting: {
      roomCount: num(pickFirst(meeting.roomCount, meeting.total)),
      todayBookingCount: num(pickFirst(meeting.todayBookingCount, meeting.bookingCount)),
      conflictCount: num(pickFirst(meeting.conflictCount, meeting.conflicts))
    },
    access: {
      permissionCount: num(pickFirst(access.permissionCount, access.activeCount)),
      todayRecordCount: num(pickFirst(access.todayRecordCount, access.recordCount)),
      deniedCount: num(pickFirst(access.deniedCount, access.denied))
    },
    visitors: {
      total: num(visitors.total),
      pending: num(visitors.pending),
      approved: num(visitors.approved),
      onSite: num(pickFirst(visitors.onSite, visitors.checkedIn)),
      finished: num(pickFirst(visitors.finished, visitors.checkedOut))
    },
    energy: {
      period: text(energy.period),
      meterCount: num(pickFirst(energy.meterCount, energy.meters)),
      pendingMeterCount: num(energy.pendingMeterCount),
      usage: num(energy.usage),
      amount: num(pickFirst(energy.amount, energy.totalAmount))
    },
    workOrders: {
      total: num(workOrders.total),
      pending: num(workOrders.pending),
      active: num(pickFirst(workOrders.active, workOrders.open)),
      completed: num(workOrders.completed),
      overdue: num(workOrders.overdue)
    }
  }
}

export function toSpaceRoom(raw) {
  const seatTotal = num(pickFirst(raw.seatTotal, raw.capacity, raw.seats, raw.seatCount))
  const seatOccupied = num(pickFirst(raw.seatOccupied, raw.occupied, raw.occupiedCount))
  const seatVacant = num(pickFirst(raw.seatVacant, raw.vacant, Math.max(0, seatTotal - seatOccupied)))
  return {
    id: text(raw.id || raw.roomId),
    code: text(pickFirst(raw.code, raw.roomNo)),
    name: text(raw.name || raw.roomName),
    type: raw.type || raw.roomType || 'OFFICE',
    area: num(raw.area),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    floorId: text(raw.floorId),
    floorName: text(pickFirst(raw.floorName, raw.floor)),
    seatTotal,
    seatOccupied,
    seatVacant,
    seatReserved: num(raw.seatReserved),
    seatMaintenance: num(raw.seatMaintenance)
  }
}

export function toFacilityBuildings(payload) {
  return listPayload(payload).map(building => ({
    id: text(building.id || building.buildingId),
    code: text(building.code),
    name: text(building.name || building.buildingName),
    city: text(building.city),
    address: text(building.address),
    area: num(building.area),
    floors: (building.floors || building.children || []).map(floor => ({
      id: text(floor.id || floor.floorId),
      name: text(pickFirst(floor.name, floor.floorName)),
      level: num(floor.level),
      area: num(floor.area),
      rooms: (floor.rooms || floor.children || []).map(toSpaceRoom)
    }))
  }))
}

export function toSeat(raw) {
  return {
    id: text(raw.id || raw.seatId),
    code: text(pickFirst(raw.code, raw.seatNo)),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    floorId: text(raw.floorId),
    floorName: text(pickFirst(raw.floorName, raw.floor)),
    roomId: text(raw.roomId),
    roomName: text(raw.roomName),
    roomType: raw.roomType || 'OFFICE',
    zone: text(raw.zone),
    status: raw.status || 'VACANT',
    assignee: text(pickFirst(raw.assignee, raw.occupant, raw.userName)),
    employeeNo: text(pickFirst(raw.employeeNo, raw.occupantNo)),
    department: text(raw.department || raw.departmentName),
    assignedAt: text(pickFirst(raw.assignedAt, raw.assignedDate)),
    remark: text(raw.remark)
  }
}

export function toSeatPage(payload) {
  const page = pageOf(payload)
  const items = (page.items || page.records || []).map(toSeat)
  return {
    items,
    total: num(page.total) || items.length,
    summary: page.summary
      ? {
          total: num(page.summary.total),
          occupied: num(page.summary.occupied),
          vacant: num(page.summary.vacant)
        }
      : null
  }
}

export function toMeetingRoom(raw) {
  return {
    id: text(raw.id || raw.roomId),
    code: text(raw.code),
    name: text(raw.name || raw.roomName),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    floorName: text(pickFirst(raw.floorName, raw.floor)),
    capacity: num(pickFirst(raw.capacity, raw.seatTotal)),
    equipment: Array.isArray(raw.equipment) ? raw.equipment : [],
    status: raw.status || 'AVAILABLE'
  }
}

export function toMeetingRooms(payload) {
  return listPayload(payload).map(toMeetingRoom)
}

export function toBooking(raw) {
  return {
    id: text(raw.id || raw.bookingId),
    roomId: text(raw.roomId),
    roomName: text(raw.roomName),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    floorName: text(pickFirst(raw.floorName, raw.floor)),
    date: text(pickFirst(raw.date, raw.bookingDate)),
    startTime: text(pickFirst(raw.startTime, raw.start, raw.beginTime)),
    endTime: text(pickFirst(raw.endTime, raw.end, raw.finishTime)),
    title: text(raw.title || raw.subject),
    organizer: text(pickFirst(raw.organizer, raw.organizerName, raw.creator)),
    department: text(raw.department || raw.departmentName),
    attendees: num(raw.attendees) || 1,
    status: raw.status || 'CONFIRMED',
    remark: text(raw.remark),
    createdAt: text(raw.createdAt)
  }
}

export function toBookingPage(payload) {
  const page = pageOf(payload)
  const items = (page.items || page.records || []).map(toBooking)
  return {
    items,
    total: num(page.total) || items.length,
    date: text(page.date)
  }
}

export function toAccessPermission(raw) {
  return {
    id: text(raw.id),
    subject: text(pickFirst(raw.subject, raw.personName, raw.name)),
    subjectType: raw.subjectType || 'EMPLOYEE',
    department: text(raw.department || raw.departmentName),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    scope: text(raw.scope || raw.areaScope),
    doorGroups: text(pickFirst(raw.doorGroups, raw.doors, raw.doorGroup)),
    validFrom: text(raw.validFrom),
    validTo: text(raw.validTo),
    credential: text(raw.credential || raw.credentialType),
    status: raw.status || 'ACTIVE',
    updatedAt: text(raw.updatedAt)
  }
}

export function toAccessPermissions(payload) {
  return listPayload(payload).map(toAccessPermission)
}

export function toAccessRecord(raw) {
  return {
    id: text(raw.id),
    at: text(pickFirst(raw.at, raw.occurredAt, raw.time)),
    person: text(pickFirst(raw.person, raw.personName)),
    subjectType: raw.subjectType || 'EMPLOYEE',
    buildingName: text(raw.buildingName),
    door: text(pickFirst(raw.door, raw.doorName, raw.deviceName)),
    direction: raw.direction || 'IN',
    result: raw.result || (raw.passed === false ? 'DENIED' : 'PASS'),
    credential: text(raw.credential || raw.credentialType),
    reason: text(raw.reason || raw.denyReason)
  }
}

export function toAccessRecords(payload) {
  return listPayload(payload).map(toAccessRecord)
}

export function toVisitor(raw) {
  return {
    id: text(raw.id),
    name: text(pickFirst(raw.name, raw.visitorName)),
    company: text(raw.company || raw.visitorCompany),
    phone: text(raw.phone),
    host: text(pickFirst(raw.host, raw.hostName, raw.receptionist)),
    hostDept: text(pickFirst(raw.hostDept, raw.hostDepartment)),
    purpose: text(raw.purpose || raw.visitPurpose),
    visitDate: text(pickFirst(raw.visitDate, raw.date)),
    visitTime: text(pickFirst(raw.visitTime, raw.time, raw.startTime)),
    gate: text(raw.gate),
    badgeNo: text(pickFirst(raw.badgeNo, raw.badge)),
    companions: num(raw.companions),
    status: raw.status || 'PENDING',
    registeredBy: text(raw.registeredBy),
    registeredAt: text(raw.registeredAt),
    approvedBy: text(raw.approvedBy),
    approvedAt: text(raw.approvedAt),
    checkInAt: text(pickFirst(raw.checkInAt, raw.checkedInAt)),
    checkOutAt: text(pickFirst(raw.checkOutAt, raw.checkedOutAt)),
    remark: text(raw.remark)
  }
}

export function toVisitors(payload) {
  return listPayload(payload).map(toVisitor)
}

export function toEnergyMeter(raw) {
  return {
    id: text(raw.id),
    meterNo: text(pickFirst(raw.meterNo, raw.code)),
    type: raw.type || 'ELECTRICITY',
    name: text(raw.name || raw.meterName),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    scope: text(raw.scope),
    unit: text(raw.unit),
    multiplier: num(raw.multiplier) || 1,
    previousReading: num(pickFirst(raw.previousReading, raw.lastReadingBefore)),
    lastReading: num(pickFirst(raw.lastReading, raw.reading)),
    lastReadAt: text(pickFirst(raw.lastReadAt, raw.readAt)),
    periodUsage: num(pickFirst(raw.periodUsage, raw.usage)),
    price: num(raw.price),
    status: raw.status || 'NORMAL'
  }
}

export function toEnergyMeters(payload) {
  return listPayload(payload).map(toEnergyMeter)
}

export function toEnergyAllocation(raw) {
  return {
    id: text(raw.id),
    period: text(raw.period || raw.periodNo),
    department: text(raw.department || raw.departmentName),
    scope: text(raw.scope),
    usage: num(raw.usage),
    ratio: num(raw.ratio),
    amount: num(pickFirst(raw.amount, raw.cost)),
    method: text(raw.method || raw.allocationMethod),
    status: raw.status || 'POSTED'
  }
}

export function toEnergyAllocations(payload) {
  const page = pageOf(payload)
  const items = (page.items || page.records || []).map(toEnergyAllocation)
  return {
    period: text(page.period),
    items,
    totalAmount: num(pickFirst(page.totalAmount, page.amount, items.reduce((sum, item) => sum + item.amount, 0))),
    totalUsage: num(pickFirst(page.totalUsage, page.usage, items.reduce((sum, item) => sum + item.usage, 0)))
  }
}

export function toWorkOrder(raw) {
  return {
    id: text(raw.id),
    no: text(pickFirst(raw.no, raw.orderNo, raw.code)),
    type: raw.type || 'REPAIR',
    title: text(raw.title),
    buildingId: text(raw.buildingId),
    buildingName: text(raw.buildingName),
    location: text(raw.location),
    priority: raw.priority || 'MEDIUM',
    status: raw.status || 'PENDING',
    reporter: text(pickFirst(raw.reporter, raw.reporterName)),
    reporterDept: text(pickFirst(raw.reporterDept, raw.reporterDepartment)),
    assignee: text(pickFirst(raw.assignee, raw.assigneeName, raw.handler)),
    createdAt: text(raw.createdAt),
    acceptedAt: text(raw.acceptedAt),
    completedAt: text(raw.completedAt),
    slaHours: num(raw.slaHours),
    description: text(raw.description || raw.content),
    result: text(raw.result),
    overdue: Boolean(raw.overdue)
  }
}

export function toWorkOrders(payload) {
  return listPayload(payload).map(toWorkOrder)
}

export function toSeatAssignRequest(body = {}) {
  return {
    assignee: text(body.assignee || body.userName).trim(),
    employeeNo: body.employeeNo || null,
    department: body.department || null,
    assignedAt: body.assignedAt || null,
    remark: body.remark || null
  }
}

export function toBookingRequest(body = {}) {
  return {
    roomId: body.roomId || null,
    date: body.date || null,
    startTime: body.startTime || null,
    endTime: body.endTime || null,
    title: text(body.title).trim(),
    organizer: body.organizer || null,
    department: body.department || null,
    attendees: Number(body.attendees) || 1,
    remark: body.remark || null
  }
}

export function toVisitorRequest(body = {}) {
  return {
    name: text(body.name).trim(),
    company: text(body.company).trim(),
    phone: body.phone || null,
    host: text(body.host).trim(),
    hostDept: body.hostDept || null,
    purpose: body.purpose || null,
    visitDate: body.visitDate || null,
    visitTime: body.visitTime || null,
    gate: body.gate || null,
    companions: Number(body.companions) || 0,
    remark: body.remark || null
  }
}

export function toMeterReadingRequest(body = {}) {
  return {
    meterId: body.meterId || null,
    reading: Number(body.reading) || 0,
    readAt: body.readAt || null,
    operator: body.operator || null
  }
}

export function toWorkOrderRequest(body = {}) {
  return {
    type: body.type || 'REPAIR',
    title: text(body.title).trim(),
    buildingId: body.buildingId || null,
    location: text(body.location).trim(),
    priority: body.priority || 'MEDIUM',
    reporter: body.reporter || null,
    reporterDept: body.reporterDept || null,
    description: body.description || null
  }
}
