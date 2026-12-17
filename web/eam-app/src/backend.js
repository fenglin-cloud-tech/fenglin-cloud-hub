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
    at: item.at || item.occurredAt || item.createdAt || item.effectiveDate || '',
    type: item.type || item.action || 'EVENT',
    title: item.title || item.eventLabel || item.actionLabel || '资产变更',
    operator: item.operator || item.operatorName || '',
    detail: item.detail || item.remark || ''
  }
}

export function toDepreciationRow(item) {
  return {
    period: item.period || item.periodNo || '',
    amount: num(pickFirst(item.amount, item.depreciation, item.monthlyAmount)),
    accumulated: num(pickFirst(item.accumulated, item.accumulatedDepreciation)),
    netValue: num(pickFirst(item.netValue, item.netBookValue)),
    status: item.status || 'POSTED'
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
  const monthlyDepreciation = num(
    pickFirst(raw.monthlyDepreciation, raw.monthlyAmount, raw.depreciationPerMonth)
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
    residualRate: num(pickFirst(raw.residualRate, raw.salvageRate)),
    residualValue: num(pickFirst(raw.residualValue, raw.salvageValue, originalValue * num(raw.residualRate))),
    monthlyDepreciation,
    method: raw.method || raw.depreciationMethod || 'STRAIGHT_LINE',
    methodLabel:
      raw.methodLabel || DEPRECIATION_METHOD_LABELS[raw.method || raw.depreciationMethod] || '',
    usefulLifeMonths: num(pickFirst(raw.usefulLifeMonths, raw.usefulLife)) || 60,
    usedMonths: num(pickFirst(raw.usedMonths, raw.depreciatedMonths)),
    remainingMonths: num(raw.remainingMonths),
    purchaseDate: text(raw.purchaseDate),
    startDate: text(pickFirst(raw.startDate, raw.inServiceDate, raw.availableDate)),
    supplier: text(raw.supplier || raw.supplierName),
    keeperName: text(raw.keeperName || raw.custodian),
    userName: text(pickFirst(raw.userName, raw.employeeName, raw.holderName)),
    userEmployeeNo: text(raw.userEmployeeNo || raw.employeeNo),
    warrantyEnd: text(raw.warrantyEnd || raw.warrantyExpireDate),
    borrowedBy: text(raw.borrowedBy || raw.borrower),
    borrowDate: text(raw.borrowDate),
    borrowDueDate: text(raw.borrowDueDate || raw.expectedReturnDate),
    repairVendor: text(raw.repairVendor),
    repairReason: text(raw.repairReason),
    repairDueDate: text(raw.repairDueDate),
    scrapReason: text(raw.scrapReason),
    scrapDate: text(raw.scrapDate),
    remark: text(raw.remark),
    timeline: (raw.timeline || raw.movements || raw.events || []).map(toTimelineItem),
    attachments: (raw.attachments || raw.files || []).map(toAttachment),
    depreciationSchedule: (raw.depreciationSchedule || raw.depreciations || raw.depreciationRows || []).map(
      toDepreciationRow
    )
  }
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
      pendingScrapCount: num(totals.pendingScrapCount),
      scrappedCount: num(totals.scrappedCount)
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
  return {
    period: raw.period || '',
    alreadyRun: Boolean(raw.alreadyRun || raw.posted),
    assetCount: num(raw.assetCount),
    skippedCount: num(raw.skippedCount),
    amount: num(raw.amount),
    items: (raw.items || []).map(item => ({
      assetId: item.assetId || item.id || '',
      assetNo: text(item.assetNo),
      name: text(item.name || item.assetName),
      categoryName: text(item.categoryName),
      method: item.method || 'STRAIGHT_LINE',
      amount: num(item.amount),
      accumulatedBefore: num(item.accumulatedBefore),
      accumulatedAfter: num(item.accumulatedAfter),
      netValueAfter: num(item.netValueAfter),
      status: item.status || 'NORMAL',
      reason: item.reason || ''
    })),
    run: raw.run || null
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
    amount: num(item.amount),
    status: item.status || 'POSTED'
  }))
}

export function toInventoryTask(raw) {
  return {
    id: raw.id || '',
    assetId: raw.assetId || '',
    assetNo: text(raw.assetNo),
    name: text(raw.name || raw.assetName),
    categoryId: text(raw.categoryId),
    categoryName: text(raw.categoryName),
    departmentName: text(raw.departmentName),
    expectedLocationId: text(raw.expectedLocationId),
    expectedLocationName: text(raw.expectedLocationName),
    actualLocationId: text(raw.actualLocationId),
    actualLocationName: text(raw.actualLocationName),
    result: raw.result || raw.checkResult || 'PENDING',
    handled: Boolean(raw.handled),
    remark: text(raw.remark),
    handleRemark: text(raw.handleRemark),
    checkedBy: text(raw.checkedBy),
    checkedAt: text(raw.checkedAt)
  }
}

export function toInventoryPlan(raw, { withTasks = false } = {}) {
  const tasks = (raw.tasks || []).map(toInventoryTask)
  return {
    id: raw.id || '',
    code: text(raw.code),
    name: text(raw.name),
    scope: text(raw.scope),
    categoryId: text(raw.categoryId),
    locationId: text(raw.locationId),
    departmentId: text(raw.departmentId),
    owner: text(raw.owner || raw.ownerName),
    plannedDate: text(raw.plannedDate),
    status: raw.status || 'DRAFT',
    remark: text(raw.remark),
    taskCount: num(pickFirst(raw.taskCount, tasks.length)),
    checkedCount: num(raw.checkedCount),
    surplusCount: num(raw.surplusCount),
    deficitCount: num(raw.deficitCount),
    pendingHandleCount: num(raw.pendingHandleCount),
    tasks: withTasks ? tasks : undefined
  }
}

export function toInventoryPlans(payload) {
  const page = pageOf(payload)
  return (page.items || []).map(item => toInventoryPlan(item))
}

export function toMeta(raw) {
  const data = raw || {}
  return {
    currentPeriod: data.currentPeriod || '',
    statuses: data.statuses || [],
    methods: data.methods || [],
    categories: (data.categories || []).map(item => ({
      id: item.id,
      code: text(item.code),
      name: text(item.name),
      method: item.method || item.depreciationMethod || 'STRAIGHT_LINE',
      usefulLifeMonths: num(pickFirst(item.usefulLifeMonths, item.usefulLife)) || 60,
      residualRate: num(pickFirst(item.residualRate, item.salvageRate)),
      description: text(item.description),
      assetCount: num(item.assetCount)
    })),
    locations: (data.locations || []).map(item => ({
      id: item.id,
      code: text(item.code),
      name: text(item.name),
      company: text(item.company),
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

export function toAssetRequest(body = {}) {
  return {
    name: text(body.name).trim(),
    categoryId: body.categoryId || null,
    departmentId: body.departmentId || null,
    locationId: body.locationId || null,
    spec: body.spec || null,
    brand: body.brand || null,
    unit: body.unit || '台',
    quantity: Number(body.quantity) || 1,
    originalValue: Number(body.originalValue) || 0,
    purchaseDate: body.purchaseDate || null,
    startDate: body.startDate || null,
    supplier: body.supplier || null,
    keeperName: body.keeperName || null,
    userName: body.userName || null,
    userEmployeeNo: body.userEmployeeNo || null,
    warrantyEnd: body.warrantyEnd || null,
    status: body.status || 'IN_USE',
    remark: body.remark || null
  }
}

/** 动作入参：与 /api/eam/assets/{id}/{action} 的请求体保持一致 */
export function toActionRequest(action, body = {}) {
  switch (action) {
    case 'requisition':
      return {
        userName: body.userName || null,
        userEmployeeNo: body.userEmployeeNo || null,
        departmentId: body.departmentId || null,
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
        locationId: body.locationId || null,
        date: body.date || null,
        remark: body.remark || null
      }
    case 'borrow':
      return {
        borrowedBy: body.borrowedBy || null,
        date: body.date || null,
        borrowDueDate: body.borrowDueDate || null,
        remark: body.remark || null
      }
    case 'return-borrow':
      return {
        date: body.date || null,
        locationId: body.locationId || null,
        remark: body.remark || null
      }
    case 'repair':
      return {
        repairVendor: body.repairVendor || null,
        repairReason: body.repairReason || null,
        repairDueDate: body.repairDueDate || null,
        date: body.date || null
      }
    case 'scrap':
      return {
        scrapReason: body.scrapReason || null,
        scrapDate: body.scrapDate || null,
        remark: body.remark || null
      }
    default:
      return { ...body }
  }
}

export function toInventoryRequest(body = {}) {
  return {
    name: text(body.name).trim(),
    scope: body.scope || null,
    categoryId: body.categoryId || null,
    locationId: body.locationId || null,
    departmentId: body.departmentId || null,
    owner: body.owner || null,
    plannedDate: body.plannedDate || null,
    remark: body.remark || null
  }
}

export function toCategoryRequest(body = {}) {
  return {
    code: body.code || null,
    name: text(body.name).trim(),
    method: body.method || 'STRAIGHT_LINE',
    usefulLifeMonths: Number(body.usefulLifeMonths) || 0,
    residualRate: Number(body.residualRate) || 0,
    description: body.description || null
  }
}

export function toLocationRequest(body = {}) {
  return {
    code: body.code || null,
    name: text(body.name).trim(),
    company: body.company || null,
    address: body.address || null
  }
}
