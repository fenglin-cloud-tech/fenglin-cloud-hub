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
