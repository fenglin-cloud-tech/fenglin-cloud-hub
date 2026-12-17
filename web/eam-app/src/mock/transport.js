// 本地 mock 传输层：与 /api/eam/** 的请求/响应结构同形
// 通过 VITE_EAM_MOCK、?eamMock=、localStorage fl.eam.mock 或界面开关显式切换
import { buildAssetRecord, createSeed } from './data'

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function fail(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function splitPath(path) {
  const [rawPath, rawQuery = ''] = path.split('?')
  const query = {}
  new URLSearchParams(rawQuery).forEach((value, key) => {
    if (value !== '') {
      query[key] = value
    }
  })
  return { pathname: rawPath.replace(/\/+$/, ''), query }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

function sum(items, pick) {
  return round2(items.reduce((total, item) => total + (Number(pick(item)) || 0), 0))
}

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
}

function todayText() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function nowText() {
  return new Date().toISOString().slice(0, 19)
}

function currentPeriod() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function createMockTransport(seed = createSeed(), options = {}) {
  const latency = options.delay ?? 120
  const state = clone(seed)

  function requireAsset(id) {
    const asset = state.assets.find(item => item.id === id)
    if (!asset) {
      throw fail(404, 'FL300404', '资产不存在或已删除')
    }
    return asset
  }

  function requireCategory(id) {
    const category = state.categories.find(item => item.id === id)
    if (!category) {
      throw fail(404, 'FL300404', '资产分类不存在')
    }
    return category
  }

  function requireLocation(id) {
    const location = state.locations.find(item => item.id === id)
    if (!location) {
      throw fail(404, 'FL300404', '存放地点不存在')
    }
    return location
  }

  function appendTimeline(asset, entry) {
    asset.timeline = [
      {
        id: nextId('tl'),
        at: entry.at || nowText(),
        type: entry.type,
        title: entry.title,
        operator: entry.operator || '资产管理员',
        detail: entry.detail || ''
      },
      ...(asset.timeline || [])
    ]
  }

  function attachNames(asset) {
    const category = state.categories.find(item => item.id === asset.categoryId)
    const location = state.locations.find(item => item.id === asset.locationId)
    const department = state.departments.find(item => item.id === asset.departmentId)
    asset.categoryName = category?.name || asset.categoryName || ''
    asset.locationName = location?.name || asset.locationName || ''
    asset.company = location?.company || asset.company || ''
    asset.departmentName = department?.name || asset.departmentName || ''
    return asset
  }

  function overview(period) {
    const active = state.assets.filter(item => item.status !== 'SCRAPPED')
    const categoryTotal = sum(active, item => item.originalValue)
    const byCategory = state.categories.map(category => {
      const items = active.filter(item => item.categoryId === category.id)
      const originalValue = sum(items, item => item.originalValue)
      return {
        categoryId: category.id,
        name: category.name,
        count: items.length,
        originalValue,
        netValue: sum(items, item => item.netValue),
        ratio: categoryTotal ? originalValue / categoryTotal : 0
      }
    }).filter(item => item.count > 0)

    const byDepartment = state.departments.map(department => {
      const items = active.filter(item => item.departmentId === department.id)
      return {
        departmentId: department.id,
        name: department.name,
        count: items.length,
        netValue: sum(items, item => item.netValue),
        originalValue: sum(items, item => item.originalValue)
      }
    }).filter(item => item.count > 0)

    const byStatus = state.meta.statuses.map(status => {
      const items = state.assets.filter(item => item.status === status.value)
      return {
        status: status.value,
        name: status.label,
        count: items.length,
        ratio: state.assets.length ? items.length / state.assets.length : 0
      }
    })

    const movements = []
    state.assets.forEach(asset => {
      ;(asset.timeline || []).forEach(item => {
        movements.push({
          id: item.id,
          assetId: asset.id,
          assetNo: asset.assetNo,
          assetName: asset.name,
          at: item.at,
          type: item.type,
          title: item.title,
          operator: item.operator,
          detail: item.detail
        })
      })
    })
    movements.sort((a, b) => String(b.at).localeCompare(String(a.at)))

    return {
      period: period || state.currentPeriod || currentPeriod(),
      totals: {
        count: active.length,
        originalValue: sum(active, item => item.originalValue),
        netValue: sum(active, item => item.netValue),
        accumulatedDepreciation: sum(active, item => item.accumulatedDepreciation),
        monthlyDepreciation: sum(active, item => item.monthlyDepreciation),
        idleCount: state.assets.filter(item => item.status === 'IDLE').length,
        repairingCount: state.assets.filter(item => item.status === 'REPAIRING').length,
        borrowedCount: state.assets.filter(item => item.status === 'BORROWED').length,
        pendingScrapCount: state.assets.filter(item => item.status === 'PENDING_SCRAP').length,
        scrappedCount: state.assets.filter(item => item.status === 'SCRAPPED').length
      },
      byCategory,
      byDepartment,
      byStatus,
      recentMovements: movements.slice(0, 8),
      depreciation: {
        posted: state.depreciationRuns.some(run => run.period === (period || state.currentPeriod))
      },
      inventory: {
        activePlanCount: state.inventoryPlans.filter(plan => plan.status !== 'COMPLETED').length,
        pendingTaskCount: state.inventoryPlans.reduce(
          (total, plan) => total + plan.tasks.filter(task => task.result === 'PENDING').length,
          0
        )
      }
    }
  }

  function listAssets(query) {
    const keyword = (query.keyword || '').trim().toLowerCase()
    let items = state.assets.slice()
    if (query.categoryId) {
      items = items.filter(item => item.categoryId === query.categoryId)
    }
    if (query.departmentId) {
      items = items.filter(item => item.departmentId === query.departmentId)
    }
    if (query.locationId) {
      items = items.filter(item => item.locationId === query.locationId)
    }
    if (query.status && query.status !== 'ALL') {
      items = items.filter(item => item.status === query.status)
    }
    if (keyword) {
      items = items.filter(item =>
        [item.assetNo, item.name, item.spec, item.brand, item.userName, item.keeperName, item.supplier]
          .join(' ')
          .toLowerCase()
          .includes(keyword)
      )
    }
    items.sort((a, b) => String(a.assetNo).localeCompare(String(b.assetNo)))
    const page = Math.max(1, Number(query.page) || 1)
    const size = Math.max(1, Number(query.size) || 10)
    const start = (page - 1) * size
    return {
      items: clone(items.slice(start, start + size)),
      total: items.length,
      page,
      size,
      summary: {
        originalValue: sum(items, item => item.originalValue),
        netValue: sum(items, item => item.netValue),
        count: items.length
      }
    }
  }

  function requireText(value, message) {
    if (!String(value || '').trim()) {
      throw fail(400, 'FL300400', message)
    }
    return String(value).trim()
  }

  function createAsset(payload) {
    const category = requireCategory(payload.categoryId)
    const location = requireLocation(payload.locationId)
    const department = state.departments.find(item => item.id === payload.departmentId)
    if (!department) {
      throw fail(400, 'FL300400', '请选择使用部门')
    }
    const originalValue = Number(payload.originalValue)
    if (!Number.isFinite(originalValue) || originalValue <= 0) {
      throw fail(400, 'FL300400', '请输入有效的购置原值')
    }
    if (!payload.purchaseDate || !payload.startDate) {
      throw fail(400, 'FL300400', '请选择购置日期与启用日期')
    }
    const year = String(payload.purchaseDate).slice(0, 4)
    const seq = String(state.assets.length + 1).padStart(4, '0')
    const raw = {
      id: nextId('ast'),
      assetNo: payload.assetNo || `FA-${year}-${seq}`,
      name: requireText(payload.name, '请输入资产名称'),
      categoryId: category.id,
      departmentId: department.id,
      locationId: location.id,
      status: payload.status === 'IDLE' ? 'IDLE' : 'IN_USE',
      spec: payload.spec || '',
      brand: payload.brand || '',
      unit: payload.unit || '台',
      quantity: Number(payload.quantity) || 1,
      originalValue,
      purchaseDate: payload.purchaseDate,
      startDate: payload.startDate,
      supplier: payload.supplier || '',
      keeperName: payload.keeperName || '',
      userName: payload.userName || '',
      userEmployeeNo: payload.userEmployeeNo || '',
      warrantyEnd: payload.warrantyEnd || '',
      remark: payload.remark || ''
    }
    const asset = buildAssetRecord(raw, {
      categories: state.categories,
      locations: state.locations,
      departments: state.departments,
      currentPeriod: state.currentPeriod || currentPeriod()
    })
    asset.timeline = [
      {
        id: nextId('tl'),
        at: `${payload.purchaseDate}T10:00:00`,
        type: 'PURCHASE',
        title: '资产购置入账',
        operator: payload.operator || '资产管理员',
        detail: `采购金额 ${originalValue} 元，供应商 ${raw.supplier || '—'}`
      },
      ...asset.timeline
    ]
    state.assets.unshift(asset)
    return clone(asset)
  }

  const ACTION_STATUS = {
    requisition: 'IN_USE',
    return: 'IDLE',
    transfer: null,
    borrow: 'BORROWED',
    'return-borrow': 'IN_USE',
    repair: 'REPAIRING',
    scrap: 'PENDING_SCRAP'
  }

  function runAssetAction(id, action, payload) {
    const asset = requireAsset(id)
    if (!(action in ACTION_STATUS)) {
      throw fail(404, 'FL300404', `未实现的资产动作：${action}`)
    }
    if (asset.status === 'SCRAPPED') {
      throw fail(409, 'FL300409', '资产已报废，不可再办理业务')
    }
    if (action === 'requisition') {
      if (asset.status !== 'IDLE') {
        throw fail(409, 'FL300409', '仅闲置资产可领用')
      }
      const department = state.departments.find(item => item.id === payload.departmentId)
      if (!department) {
        throw fail(400, 'FL300400', '请选择使用部门')
      }
      requireText(payload.userName, '请填写使用人')
      asset.departmentId = department.id
      asset.departmentName = department.name
      asset.userName = String(payload.userName).trim()
      asset.userEmployeeNo = payload.userEmployeeNo || ''
      if (payload.locationId) {
        asset.locationId = payload.locationId
        attachNames(asset)
      }
      asset.status = 'IN_USE'
      appendTimeline(asset, {
        at: `${payload.date || todayText()}T09:30:00`,
        type: 'REQUISITION',
        title: `领用至${department.name}`,
        detail: `使用人 ${asset.userName}${payload.remark ? `；${payload.remark}` : ''}`
      })
    } else if (action === 'return') {
      if (asset.status !== 'IN_USE') {
        throw fail(409, 'FL300409', '仅使用中的资产可退库')
      }
      if (payload.locationId) {
        const location = requireLocation(payload.locationId)
        asset.locationId = location.id
        asset.locationName = location.name
        asset.company = location.company || ''
      }
      asset.status = 'IDLE'
      asset.userName = ''
      asset.userEmployeeNo = ''
      appendTimeline(asset, {
        at: `${payload.date || todayText()}T09:30:00`,
        type: 'RETURN',
        title: `退库至${asset.locationName}`,
        detail: payload.remark || '使用人归还资产，转为闲置'
      })
    } else if (action === 'transfer') {
      if (!['IN_USE', 'IDLE'].includes(asset.status)) {
        throw fail(409, 'FL300409', '借出或维修中的资产不可调拨')
      }
      const department = state.departments.find(item => item.id === payload.departmentId)
      const location = requireLocation(payload.locationId)
      if (!department) {
        throw fail(400, 'FL300400', '请选择调入部门')
      }
      const fromDepartment = asset.departmentName
      const fromLocation = asset.locationName
      asset.departmentId = department.id
      asset.departmentName = department.name
      asset.locationId = location.id
      asset.locationName = location.name
      asset.company = location.company || ''
      appendTimeline(asset, {
        at: `${payload.date || todayText()}T10:00:00`,
        type: 'TRANSFER',
        title: '资产调拨',
        detail: `${fromDepartment} · ${fromLocation} → ${department.name} · ${location.name}${
          payload.remark ? `；${payload.remark}` : ''
        }`
      })
    } else if (action === 'borrow') {
      if (!['IN_USE', 'IDLE'].includes(asset.status)) {
        throw fail(409, 'FL300409', '仅使用中或闲置资产可借用')
      }
      requireText(payload.borrowedBy, '请填写借用方')
      if (!payload.borrowDueDate) {
        throw fail(400, 'FL300400', '请选择预计归还日期')
      }
      asset.status = 'BORROWED'
      asset.borrowedBy = String(payload.borrowedBy).trim()
      asset.borrowDate = payload.date || todayText()
      asset.borrowDueDate = payload.borrowDueDate
      appendTimeline(asset, {
        at: `${asset.borrowDate}T14:00:00`,
        type: 'BORROW',
        title: `借出至${asset.borrowedBy}`,
        detail: `预计归还日期 ${asset.borrowDueDate}${payload.remark ? `；${payload.remark}` : ''}`
      })
    } else if (action === 'return-borrow') {
      if (asset.status !== 'BORROWED') {
        throw fail(409, 'FL300409', '当前资产不在借出状态')
      }
      if (payload.locationId) {
        const location = requireLocation(payload.locationId)
        asset.locationId = location.id
        asset.locationName = location.name
        asset.company = location.company || ''
      }
      asset.status = 'IN_USE'
      appendTimeline(asset, {
        at: `${payload.date || todayText()}T15:00:00`,
        type: 'BORROW_RETURN',
        title: '借用归还',
        detail: `${asset.borrowedBy || '借用方'} 已归还${payload.remark ? `；${payload.remark}` : ''}`
      })
      asset.borrowedBy = ''
      asset.borrowDate = ''
      asset.borrowDueDate = ''
    } else if (action === 'repair') {
      if (asset.status === 'REPAIRING') {
        throw fail(409, 'FL300409', '资产已在维修中')
      }
      requireText(payload.repairVendor, '请填写维修服务商')
      requireText(payload.repairReason, '请填写维修原因')
      if (!payload.repairDueDate) {
        throw fail(400, 'FL300400', '请选择预计完成日期')
      }
      asset.previousStatus = asset.status
      asset.status = 'REPAIRING'
      asset.repairVendor = String(payload.repairVendor).trim()
      asset.repairReason = String(payload.repairReason).trim()
      asset.repairDueDate = payload.repairDueDate
      appendTimeline(asset, {
        at: `${payload.date || todayText()}T11:00:00`,
        type: 'REPAIR',
        title: '送修登记',
        detail: `${asset.repairVendor}：${asset.repairReason}`
      })
    } else if (action === 'scrap') {
      if (asset.status === 'PENDING_SCRAP') {
        throw fail(409, 'FL300409', '资产已提交报废申请')
      }
      requireText(payload.scrapReason, '请填写报废原因')
      asset.status = 'PENDING_SCRAP'
      asset.scrapReason = String(payload.scrapReason).trim()
      asset.scrapDate = payload.scrapDate || ''
      appendTimeline(asset, {
        at: `${payload.scrapDate || todayText()}T16:00:00`,
        type: 'SCRAP',
        title: '提交报废申请',
        detail: asset.scrapReason
      })
    }
    return clone(asset)
  }

  function depreciationPreview(period) {
    const target = period || state.currentPeriod || currentPeriod()
    const run = state.depreciationRuns.find(item => item.period === target)
    const items = []
    state.assets.forEach(asset => {
      if (asset.status === 'SCRAPPED') {
        return
      }
      const remaining = round2(asset.originalValue - asset.accumulatedDepreciation - asset.residualValue)
      if (asset.method === 'NO_DEPRECIATION') {
        items.push({
          assetId: asset.id,
          assetNo: asset.assetNo,
          name: asset.name,
          categoryName: asset.categoryName,
          method: asset.method,
          amount: 0,
          accumulatedBefore: asset.accumulatedDepreciation,
          accumulatedAfter: asset.accumulatedDepreciation,
          netValueAfter: asset.netValue,
          status: 'SKIPPED',
          reason: '该分类不计提折旧'
        })
        return
      }
      if (remaining <= 0) {
        items.push({
          assetId: asset.id,
          assetNo: asset.assetNo,
          name: asset.name,
          categoryName: asset.categoryName,
          method: asset.method,
          amount: 0,
          accumulatedBefore: asset.accumulatedDepreciation,
          accumulatedAfter: asset.accumulatedDepreciation,
          netValueAfter: asset.netValue,
          status: 'SKIPPED',
          reason: '已达预计净残值'
        })
        return
      }
      const amount = Math.min(asset.monthlyDepreciation, remaining)
      items.push({
        assetId: asset.id,
        assetNo: asset.assetNo,
        name: asset.name,
        categoryName: asset.categoryName,
        method: asset.method,
        amount: round2(amount),
        accumulatedBefore: asset.accumulatedDepreciation,
        accumulatedAfter: round2(asset.accumulatedDepreciation + amount),
        netValueAfter: round2(asset.netValue - amount),
        status: 'NORMAL',
        reason: ''
      })
    })
    const normal = items.filter(item => item.status === 'NORMAL')
    return {
      period: target,
      alreadyRun: Boolean(run),
      assetCount: normal.length,
      skippedCount: items.length - normal.length,
      amount: sum(normal, item => item.amount),
      items,
      run: run ? clone(run) : null
    }
  }

  function runDepreciation(payload) {
    const period = payload.period || state.currentPeriod || currentPeriod()
    if (state.depreciationRuns.some(item => item.period === period)) {
      throw fail(409, 'FL300409', '本期已完成计提，请勿重复执行')
    }
    const preview = depreciationPreview(period)
    if (!preview.assetCount) {
      throw fail(409, 'FL300409', '本期没有需要计提折旧的资产')
    }
    preview.items.filter(item => item.status === 'NORMAL').forEach(item => {
      const asset = requireAsset(item.assetId)
      asset.accumulatedDepreciation = item.accumulatedAfter
      asset.netValue = item.netValueAfter
      asset.usedMonths = (asset.usedMonths || 0) + 1
      asset.remainingMonths = Math.max(0, asset.usefulLifeMonths - asset.usedMonths)
      asset.depreciationSchedule = (asset.depreciationSchedule || []).map(row =>
        row.period === period ? { ...row, amount: item.amount, accumulated: item.accumulatedAfter, netValue: item.netValueAfter, status: 'POSTED' } : row
      )
      if (!asset.depreciationSchedule.some(row => row.period === period)) {
        asset.depreciationSchedule.push({
          period,
          amount: item.amount,
          accumulated: item.accumulatedAfter,
          netValue: item.netValueAfter,
          status: 'POSTED'
        })
      }
      appendTimeline(asset, {
        at: `${period}-28T20:30:00`,
        type: 'DEPRECIATION',
        title: `${period} 计提折旧`,
        operator: payload.operator || '财务共享中心',
        detail: `本月计提 ${item.amount} 元，累计折旧 ${item.accumulatedAfter} 元`
      })
    })
    const run = {
      id: nextId('dep_run'),
      period,
      runAt: nowText(),
      operator: payload.operator || '财务共享中心 · 王会计',
      assetCount: preview.assetCount,
      amount: preview.amount,
      status: 'POSTED',
      items: preview.items.filter(item => item.status === 'NORMAL')
    }
    state.depreciationRuns.unshift(run)
    return clone(run)
  }

  function planSummary(plan) {
    const tasks = plan.tasks || []
    return {
      ...plan,
      taskCount: tasks.length,
      checkedCount: tasks.filter(item => item.result !== 'PENDING').length,
      surplusCount: tasks.filter(item => item.result === 'SURPLUS').length,
      deficitCount: tasks.filter(item => item.result === 'DEFICIT').length,
      pendingHandleCount: tasks.filter(item => item.result !== 'PENDING' && item.result !== 'NORMAL' && !item.handled).length,
      tasks: undefined
    }
  }

  function requirePlan(id) {
    const plan = state.inventoryPlans.find(item => item.id === id)
    if (!plan) {
      throw fail(404, 'FL300404', '盘点计划不存在')
    }
    return plan
  }

  function refreshPlanStatus(plan) {
    const tasks = plan.tasks || []
    if (!tasks.length) {
      return
    }
    if (tasks.every(item => item.handled) && tasks.every(item => item.result !== 'PENDING')) {
      plan.status = 'COMPLETED'
    } else if (tasks.some(item => item.result !== 'PENDING')) {
      plan.status = 'IN_PROGRESS'
    }
  }

  function checkInventoryTask(planId, taskId, payload) {
    const plan = requirePlan(planId)
    const task = (plan.tasks || []).find(item => item.id === taskId)
    if (!task) {
      throw fail(404, 'FL300404', '盘点任务不存在')
    }
    if (plan.status === 'COMPLETED') {
      throw fail(409, 'FL300409', '盘点计划已完成，不可继续录入')
    }
    const result = payload.result || 'NORMAL'
    if (!['PENDING', 'NORMAL', 'SURPLUS', 'DEFICIT', 'LOCATION_MISMATCH'].includes(result)) {
      throw fail(400, 'FL300400', '盘点结果不合法')
    }
    const location = payload.actualLocationId ? requireLocation(payload.actualLocationId) : null
    task.result = result
    task.actualLocationId = location?.id || task.expectedLocationId
    task.actualLocationName = location?.name || task.expectedLocationName
    task.remark = payload.remark || task.remark || ''
    task.checkedBy = payload.checkedBy || '盘点小组'
    task.checkedAt = result === 'PENDING' ? '' : nowText()
    task.handled = result === 'NORMAL'
    if (result === 'PENDING') {
      task.checkedBy = ''
      task.checkedAt = ''
    }
    if (plan.status === 'DRAFT') {
      plan.status = 'IN_PROGRESS'
    }
    refreshPlanStatus(plan)
    return clone(task)
  }

  function handleInventoryDifference(planId, taskId, payload) {
    const plan = requirePlan(planId)
    const task = (plan.tasks || []).find(item => item.id === taskId)
    if (!task) {
      throw fail(404, 'FL300404', '盘点任务不存在')
    }
    if (task.result === 'NORMAL' || task.result === 'PENDING') {
      throw fail(409, 'FL300409', '该盘点任务无差异需要处理')
    }
    if (task.handled) {
      throw fail(409, 'FL300409', '差异已处理，请勿重复提交')
    }
    if (task.result === 'LOCATION_MISMATCH') {
      const asset = requireAsset(task.assetId)
      const location = requireLocation(payload.actualLocationId || task.actualLocationId)
      const from = asset.locationName
      asset.locationId = location.id
      asset.locationName = location.name
      asset.company = location.company || ''
      appendTimeline(asset, {
        type: 'INVENTORY',
        title: '盘点位置调整',
        detail: `${from} → ${location.name}${payload.remark ? `；${payload.remark}` : ''}`
      })
    } else if (task.result === 'DEFICIT') {
      const asset = requireAsset(task.assetId)
      asset.status = 'PENDING_SCRAP'
      asset.scrapReason = payload.remark || '盘点盘亏，待核实处置'
      appendTimeline(asset, {
        type: 'INVENTORY',
        title: '盘点盘亏登记',
        detail: asset.scrapReason
      })
    } else if (task.result === 'SURPLUS') {
      const category = requireCategory(payload.categoryId || task.categoryId || state.categories[0]?.id)
      const location = requireLocation(payload.locationId || task.actualLocationId || task.expectedLocationId)
      const department = state.departments.find(item => item.id === payload.departmentId) || state.departments[0]
      const year = todayText().slice(0, 4)
      const seq = String(state.assets.length + 1).padStart(4, '0')
      const raw = {
        id: nextId('ast'),
        assetNo: `FA-${year}-${seq}`,
        name: payload.name || `${task.name}（盘盈补录）`,
        categoryId: category.id,
        departmentId: department?.id || '',
        locationId: location.id,
        status: 'IN_USE',
        spec: payload.spec || '盘点盘盈补录',
        brand: '',
        unit: '台',
        quantity: 1,
        originalValue: Number(payload.originalValue) || 5000,
        purchaseDate: todayText(),
        startDate: todayText(),
        supplier: '',
        keeperName: payload.operator || '盘点小组',
        userName: department?.name || '',
        userEmployeeNo: '',
        warrantyEnd: '',
        remark: payload.remark || '盘盈补录'
      }
      const asset = buildAssetRecord(raw, {
        categories: state.categories,
        locations: state.locations,
        departments: state.departments,
        currentPeriod: state.currentPeriod || currentPeriod()
      })
      asset.timeline = [
        {
          id: nextId('tl'),
          at: nowText(),
          type: 'INVENTORY',
          title: '盘盈资产补录',
          operator: payload.operator || '盘点小组',
          detail: payload.remark || `盘点计划 ${plan.code} 发现账外资产`
        },
        ...asset.timeline
      ]
      state.assets.unshift(asset)
      task.assetId = asset.id
      task.assetNo = asset.assetNo
      task.name = asset.name
    }
    task.handled = true
    task.handleRemark = payload.remark || '按盘点差异调整'
    task.handledAt = nowText()
    refreshPlanStatus(plan)
    return clone(task)
  }

  function createInventoryPlan(payload) {
    const name = requireText(payload.name, '请填写盘点计划名称')
    const scope = payload.scope || '全公司'
    let candidates = state.assets.filter(item => item.status !== 'SCRAPPED')
    if (payload.categoryId) {
      candidates = candidates.filter(item => item.categoryId === payload.categoryId)
    }
    if (payload.locationId) {
      candidates = candidates.filter(item => item.locationId === payload.locationId)
    }
    if (payload.departmentId) {
      candidates = candidates.filter(item => item.departmentId === payload.departmentId)
    }
    if (!candidates.length) {
      throw fail(409, 'FL300409', '所选范围内没有可盘点的资产')
    }
    const year = (payload.plannedDate || todayText()).slice(0, 4)
    const month = (payload.plannedDate || todayText()).slice(5, 7)
    const plan = {
      id: nextId('inv'),
      code: `INV-${year}-${month}${String(state.inventoryPlans.length + 1).padStart(2, '0')}`,
      name,
      scope,
      categoryId: payload.categoryId || '',
      locationId: payload.locationId || '',
      departmentId: payload.departmentId || '',
      owner: payload.owner || '资产管理员',
      plannedDate: payload.plannedDate || todayText(),
      status: 'DRAFT',
      remark: payload.remark || '',
      tasks: candidates.map(asset => ({
        id: nextId('inv_t'),
        assetId: asset.id,
        assetNo: asset.assetNo,
        name: asset.name,
        categoryId: asset.categoryId,
        categoryName: asset.categoryName,
        departmentName: asset.departmentName,
        expectedLocationId: asset.locationId,
        expectedLocationName: asset.locationName,
        actualLocationId: '',
        actualLocationName: '',
        result: 'PENDING',
        handled: false,
        remark: '',
        checkedBy: '',
        checkedAt: ''
      }))
    }
    state.inventoryPlans.unshift(plan)
    return clone(planSummary(plan))
  }

  function saveCategory(payload, id) {
    const name = requireText(payload.name, '请填写分类名称')
    const code = requireText(payload.code, '请填写分类编码')
    if (state.categories.some(item => item.code === code && item.id !== id)) {
      throw fail(409, 'FL300409', '分类编码已存在')
    }
    const life = Number(payload.usefulLifeMonths)
    if (!Number.isFinite(life) || life <= 0) {
      throw fail(400, 'FL300400', '折旧年限需为正整数')
    }
    if (id) {
      const category = requireCategory(id)
      Object.assign(category, {
        name,
        code,
        method: payload.method || category.method,
        usefulLifeMonths: life,
        residualRate: Number(payload.residualRate) || 0,
        description: payload.description || ''
      })
      state.assets.forEach(asset => {
        if (asset.categoryId === id) {
          asset.categoryName = name
        }
      })
      return clone(category)
    }
    const category = {
      id: nextId('cat'),
      code,
      name,
      method: payload.method || 'STRAIGHT_LINE',
      usefulLifeMonths: life,
      residualRate: Number(payload.residualRate) || 0,
      description: payload.description || ''
    }
    state.categories.push(category)
    return clone(category)
  }

  function saveLocation(payload, id) {
    const name = requireText(payload.name, '请填写地点名称')
    const code = requireText(payload.code, '请填写地点编码')
    if (state.locations.some(item => item.code === code && item.id !== id)) {
      throw fail(409, 'FL300409', '地点编码已存在')
    }
    if (id) {
      const location = requireLocation(id)
      Object.assign(location, {
        name,
        code,
        company: payload.company || location.company,
        address: payload.address || ''
      })
      state.assets.forEach(asset => {
        if (asset.locationId === id) {
          asset.locationName = name
          asset.company = location.company
        }
      })
      return clone(location)
    }
    const location = {
      id: nextId('loc'),
      code,
      name,
      company: payload.company || '',
      address: payload.address || ''
    }
    state.locations.push(location)
    return clone(location)
  }

  async function handle(path, { method = 'GET', body } = {}) {
    const { pathname, query } = splitPath(path)
    const verb = method.toUpperCase()
    const payload = body || {}

    if (latency) {
      await delay(latency)
    }

    if (pathname === '/api/eam/meta' && verb === 'GET') {
      return {
        currentPeriod: state.currentPeriod || currentPeriod(),
        statuses: state.meta.statuses,
        methods: state.meta.methods,
        categories: clone(state.categories),
        locations: clone(state.locations),
        departments: clone(state.departments),
        counts: {
          categories: state.categories.length,
          locations: state.locations.length,
          assets: state.assets.length
        }
      }
    }

    if (pathname === '/api/eam/overview' && verb === 'GET') {
      return overview(query.period)
    }

    if (pathname === '/api/eam/assets' && verb === 'GET') {
      return listAssets(query)
    }

    if (pathname === '/api/eam/assets' && verb === 'POST') {
      return createAsset(payload)
    }

    const assetMatch = pathname.match(/^\/api\/eam\/assets\/([^/]+)$/)
    if (assetMatch && verb === 'GET') {
      return clone(requireAsset(assetMatch[1]))
    }

    const actionMatch = pathname.match(/^\/api\/eam\/assets\/([^/]+)\/([a-z-]+)$/)
    if (actionMatch && verb === 'POST') {
      return runAssetAction(actionMatch[1], actionMatch[2], payload)
    }

    if (pathname === '/api/eam/depreciations/preview' && verb === 'GET') {
      return depreciationPreview(query.period)
    }

    if (pathname === '/api/eam/depreciations' && verb === 'GET') {
      const period = query.period
      const items = state.depreciationRuns
        .filter(run => !period || run.period === period)
        .map(run => ({
          id: run.id,
          period: run.period,
          runAt: run.runAt,
          operator: run.operator,
          assetCount: run.assetCount,
          amount: run.amount,
          status: run.status
        }))
      return { items: clone(items), total: items.length }
    }

    if (pathname === '/api/eam/depreciations' && verb === 'POST') {
      return runDepreciation(payload)
    }

    const runMatch = pathname.match(/^\/api\/eam\/depreciations\/([^/]+)$/)
    if (runMatch && verb === 'GET') {
      const run = state.depreciationRuns.find(item => item.id === runMatch[1] || item.period === runMatch[1])
      if (!run) {
        throw fail(404, 'FL300404', '折旧计提记录不存在')
      }
      return clone(run)
    }

    if (pathname === '/api/eam/inventories' && verb === 'GET') {
      const items = state.inventoryPlans.map(planSummary)
      return { items: clone(items), total: items.length }
    }

    if (pathname === '/api/eam/inventories' && verb === 'POST') {
      return createInventoryPlan(payload)
    }

    const planMatch = pathname.match(/^\/api\/eam\/inventories\/([^/]+)$/)
    if (planMatch && verb === 'GET') {
      return clone(requirePlan(planMatch[1]))
    }

    const checkMatch = pathname.match(/^\/api\/eam\/inventories\/([^/]+)\/tasks\/([^/]+)\/check$/)
    if (checkMatch && verb === 'POST') {
      return checkInventoryTask(checkMatch[1], checkMatch[2], payload)
    }

    const handleMatch = pathname.match(/^\/api\/eam\/inventories\/([^/]+)\/tasks\/([^/]+)\/handle$/)
    if (handleMatch && verb === 'POST') {
      return handleInventoryDifference(handleMatch[1], handleMatch[2], payload)
    }

    if (pathname === '/api/eam/categories' && verb === 'GET') {
      const items = state.categories.map(category => ({
        ...category,
        assetCount: state.assets.filter(asset => asset.categoryId === category.id && asset.status !== 'SCRAPPED').length
      }))
      return { items: clone(items), total: items.length }
    }

    if (pathname === '/api/eam/categories' && verb === 'POST') {
      return saveCategory(payload)
    }

    const categoryMatch = pathname.match(/^\/api\/eam\/categories\/([^/]+)$/)
    if (categoryMatch && verb === 'PUT') {
      return saveCategory(payload, categoryMatch[1])
    }

    if (pathname === '/api/eam/locations' && verb === 'GET') {
      const items = state.locations.map(location => ({
        ...location,
        assetCount: state.assets.filter(asset => asset.locationId === location.id && asset.status !== 'SCRAPPED').length
      }))
      return { items: clone(items), total: items.length }
    }

    if (pathname === '/api/eam/locations' && verb === 'POST') {
      return saveLocation(payload)
    }

    const locationMatch = pathname.match(/^\/api\/eam\/locations\/([^/]+)$/)
    if (locationMatch && verb === 'PUT') {
      return saveLocation(payload, locationMatch[1])
    }

    throw fail(404, 'FL300404', `mock 未实现该接口：${verb} ${pathname}`)
  }

  return { handle, state }
}

export const mockTransport = createMockTransport()
