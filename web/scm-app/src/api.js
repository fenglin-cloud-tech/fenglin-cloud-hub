// 供应链应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_SCM_MOCK=0、?scmMock=0、界面右上角开关（localStorage fl.scm.mock）
import { createMockTransport } from './mock/transport'
import {
  toAlerts,
  toCarrier,
  toCarrierPage,
  toCarrierRequest,
  toEvaluation,
  toEvaluationPage,
  toEvaluationRequest,
  toExceptionRequest,
  toForecastPage,
  toFreightPage,
  toInventoryPolicy,
  toInventoryPolicyPage,
  toLane,
  toLaneList,
  toLogisticsException,
  toLogisticsExceptionPage,
  toMaterial,
  toMaterialPage,
  toMeta,
  toMovementPage,
  toPolicyRequest,
  toPriceHistory,
  toPricePage,
  toPurchaseOrder,
  toPurchaseOrderPage,
  toPurchaseOrderRequest,
  toRealStatus,
  toReceiptPage,
  toReceiptRequest,
  toRequisition,
  toRequisitionPage,
  toRequisitionRequest,
  toReservation,
  toReservationPage,
  toReservationRequest,
  toReviewRequest,
  toRfq,
  toRfqPage,
  toShortagePage,
  toStockPage,
  toStocktake,
  toStocktakePage,
  toSuggestion,
  toSuggestionPage,
  toSuggestionRequest,
  toSupplier,
  toSupplierPage,
  toSupplierRequest,
  toTransportPlan,
  toTransportPlanPage,
  toTransportPlanRequest,
  toValuation,
  toWarehouseList,
  toWaybill,
  toWaybillPage
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.scm.mock'

// 后端未提供 /meta 聚合接口，真实模式使用与契约示例一致的静态选项
const REAL_META = {
  departments: ['采购部', '研发部', '生产部', '财务部', '行政部'],
  buyers: [],
  taxRates: [0.13, 0.09, 0.06, 0.03],
  units: ['个', '件', '台', '套', '千克', '米'],
  sources: ['RFQ', 'ORDER']
}

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_SCM_MOCK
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
    const flag = search.get('scmMock') ?? search.get('mock')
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
  // 未显式指定时：工作台嵌入且已有登录态 → 真实接口；独立预览无令牌 → 演示数据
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
    if (value !== undefined && value !== null && value !== '' && value !== 'ALL') {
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

function pageSlice(items, params = {}, fallbackSize = 20) {
  const page = Math.max(1, Number(params.page) || 1)
  const size = Math.max(1, Number(params.size) || fallbackSize)
  return {
    items: items.slice((page - 1) * size, page * size),
    total: items.length,
    page,
    size
  }
}

export function createApi({
  token,
  tenantId,
  userName = '',
  apiBase = BASE,
  mock = isMockEnabled(),
  transport
} = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null

  async function request(path, { method = 'GET', body } = {}) {
    if (mockTransport && mockTransport.handles(path)) {
      return mockTransport.handle(path, { method, body, actor: userName })
    }
    const headers = { 'Content-Type': 'application/json' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    if (tenantId) {
      headers['X-FL-Tenant-Id'] = tenantId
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
      throw new Error('供应链接口返回非 JSON 数据，请确认网关与 /api/scm 服务已就绪')
    }
    return unwrap(payload)
  }

  // mock 传输层直接返回视图模型；真实模式统一经 backend.js 适配
  async function call(path, options, adapter) {
    const data = await request(path, options)
    return mock ? data : (adapter ? adapter(data) : data)
  }

  function real(path, demo) {
    return mock ? demo : path
  }

  function supplierQuery(params = {}) {
    return {
      keyword: params.keyword,
      categoryId: params.categoryId,
      status: toRealStatus('supplier', params.status),
      level: params.level,
      page: params.page,
      size: params.size
    }
  }

  async function realEvaluations(params = {}) {
    const supplierPage = await request(withQuery('/api/scm/suppliers', {
      status: 'APPROVED',
      page: 1,
      size: 100
    }))
    const suppliers = supplierPage.items || []
    const rows = []
    await Promise.all(suppliers.map(async supplier => {
      const evaluations = await request(`/api/scm/suppliers/${supplier.id}/evaluations`)
      ;(evaluations || []).forEach(item => rows.push({ ...item, supplierName: supplier.name }))
    }))
    let filtered = rows
    if (params.keyword) {
      const keyword = String(params.keyword).toLowerCase()
      filtered = filtered.filter(item => [item.supplierName, item.periodNo, item.evaluator]
        .some(value => String(value || '').toLowerCase().includes(keyword)))
    }
    if (params.level && params.level !== 'ALL') {
      filtered = filtered.filter(item => item.grade === params.level)
    }
    return toEvaluationPage(pageSlice(filtered, params, 10))
  }

  async function realWarehouses() {
    const list = await request('/api/scm/warehouses')
    const withLocations = await Promise.all((list || []).map(async warehouse => ({
      ...warehouse,
      locations: await request(`/api/scm/warehouses/${warehouse.id}/locations`)
    })))
    return toWarehouseList(withLocations)
  }

  async function realOrder(orderId) {
    const [order, receipts] = await Promise.all([
      request(`/api/scm/orders/${orderId}`),
      request(withQuery('/api/scm/receipts', { orderId, page: 1, size: 100 }))
    ])
    return toPurchaseOrder({ ...order, receipts: receipts.items || [] })
  }

  async function realStocktake(id) {
    return toStocktake(await request(`/api/scm/stocktakes/${id}`))
  }

  return {
    mock,
    meta: () => (mock
      ? call('/api/scm/meta', {}, toMeta)
      : Promise.resolve(REAL_META)),

    // 供应商管理
    suppliers: params => call(
      real(withQuery('/api/scm/suppliers', supplierQuery(params)), withQuery('/api/scm/suppliers', params)),
      {},
      toSupplierPage
    ),
    supplier: id => call(real(`/api/scm/suppliers/${id}`, `/api/scm/suppliers/${id}`), {}, toSupplier),
    createSupplier: body => call(
      real('/api/scm/suppliers', '/api/scm/suppliers'),
      { method: 'POST', body: toSupplierRequest(body) },
      toSupplier
    ),
    updateSupplier: (id, body) => call(
      real(`/api/scm/suppliers/${id}`, `/api/scm/suppliers/${id}`),
      { method: 'PUT', body: toSupplierRequest(body) },
      toSupplier
    ),
    submitSupplier: id => call(
      real(`/api/scm/suppliers/${id}/submit`, `/api/scm/suppliers/${id}/submit`),
      { method: 'POST', body: {} },
      toSupplier
    ),
    reviewSupplier: (id, body) => {
      if (mock) {
        return call(`/api/scm/suppliers/${id}/review`, {
          method: 'POST',
          body: toReviewRequest(body)
        }, toSupplier)
      }
      const action = body?.decision === 'REJECT' ? 'reject' : 'approve'
      return call(`/api/scm/suppliers/${id}/${action}`, {
        method: 'POST',
        body: toReviewRequest(body)
      }, toSupplier)
    },
    freezeSupplier: (id, body) => call(
      real(`/api/scm/suppliers/${id}/freeze`, `/api/scm/suppliers/${id}/freeze`),
      { method: 'POST', body },
      toSupplier
    ),
    unfreezeSupplier: id => call(
      real(`/api/scm/suppliers/${id}/unfreeze`, `/api/scm/suppliers/${id}/unfreeze`),
      { method: 'POST', body: {} },
      toSupplier
    ),
    blacklistSupplier: (id, body) => call(
      real(`/api/scm/suppliers/${id}/blacklist`, `/api/scm/suppliers/${id}/blacklist`),
      { method: 'POST', body },
      toSupplier
    ),
    supplierEvaluations: (id, params) => call(
      real(withQuery(`/api/scm/suppliers/${id}/evaluations`, params), withQuery(`/api/scm/suppliers/${id}/evaluations`, params)),
      {},
      toEvaluationPage
    ),
    evaluations: params => (mock
      ? call(withQuery('/api/scm/suppliers/evaluations', params), {}, toEvaluationPage)
      : realEvaluations(params)),
    evaluateSupplier: (id, body) => call(
      real(`/api/scm/suppliers/${id}/evaluations`, `/api/scm/suppliers/${id}/evaluations`),
      { method: 'POST', body: toEvaluationRequest(body) },
      toEvaluation
    ),

    // 采购：请购单
    requisitions: params => call(
      real(withQuery('/api/scm/requisitions', {
        keyword: params.keyword,
        status: toRealStatus('requisition', params.status),
        page: params.page,
        size: params.size
      }), withQuery('/api/scm/purchase/requisitions', params)),
      {},
      toRequisitionPage
    ),
    requisition: id => call(
      real(`/api/scm/requisitions/${id}`, `/api/scm/purchase/requisitions/${id}`),
      {},
      toRequisition
    ),
    createRequisition: body => call(
      real('/api/scm/requisitions', '/api/scm/purchase/requisitions'),
      { method: 'POST', body: toRequisitionRequest(body) },
      toRequisition
    ),
    submitRequisition: id => call(
      real(`/api/scm/requisitions/${id}/submit`, `/api/scm/purchase/requisitions/${id}/submit`),
      { method: 'POST', body: {} },
      toRequisition
    ),
    approveRequisition: (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/requisitions/${id}/approve`, { method: 'POST', body }, toRequisition)
      }
      const action = body?.decision === 'REJECT' ? 'reject' : 'approve'
      return call(`/api/scm/requisitions/${id}/${action}`, { method: 'POST', body }, toRequisition)
    },
    convertRequisition: id => {
      if (mock) {
        return call(`/api/scm/purchase/requisitions/${id}/convert`, { method: 'POST', body: {} }, toRequisition)
      }
      return call(`/api/scm/requisitions/${id}/close`, { method: 'POST', body: {} }, toRequisition)
    },

    // 采购：询价比价
    rfqs: params => call(
      real(withQuery('/api/scm/rfqs', {
        keyword: params.keyword,
        status: toRealStatus('rfq', params.status),
        page: params.page,
        size: params.size
      }), withQuery('/api/scm/purchase/rfqs', params)),
      {},
      toRfqPage
    ),
    rfq: id => call(real(`/api/scm/rfqs/${id}`, `/api/scm/purchase/rfqs/${id}`), {}, toRfq),
    createRfq: body => call(
      real('/api/scm/rfqs', '/api/scm/purchase/rfqs'),
      { method: 'POST', body },
      toRfq
    ),
    addRfqQuote: async (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/rfqs/${id}/quotes`, { method: 'POST', body }, quote => quote)
      }
      const detail = await request(`/api/scm/rfqs/${id}`)
      const rfq = detail.rfq || detail
      let lines = body.lines
      if (!lines?.length && rfq.requisitionId) {
        const requisition = await request(`/api/scm/requisitions/${rfq.requisitionId}`)
        lines = requisition.lines || []
      }
      const payload = {
        supplierId: body.supplierId,
        quoteNo: body.quoteNo,
        leadDays: body.leadTimeDays,
        validUntil: body.validUntil,
        remark: body.remark,
        lines: (lines || []).map(line => ({
          materialId: line.materialId,
          materialCode: line.materialCode,
          materialName: line.materialName,
          unit: line.unit,
          quantity: line.quantity,
          unitPrice: body.unitPrice ?? line.unitPrice
        }))
      }
      return call(`/api/scm/rfqs/${id}/quotes`, { method: 'POST', body: payload }, quote => quote)
    },
    compareRfq: id => (mock
      ? call(`/api/scm/purchase/rfqs/${id}/compare`, { method: 'POST', body: {} }, toRfq)
      : call(`/api/scm/rfqs/${id}`, {}, toRfq)),
    awardRfq: async (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/rfqs/${id}/award`, { method: 'POST', body }, toRfq)
      }
      await request(`/api/scm/rfqs/${id}/award`, {
        method: 'POST',
        body: { quoteId: body.quoteId, remark: body.reason || body.remark }
      })
      return call(`/api/scm/rfqs/${id}`, {}, toRfq)
    },

    // 采购：订单
    purchaseOrders: params => call(
      real(withQuery('/api/scm/orders', {
        keyword: params.keyword,
        status: toRealStatus('order', params.status),
        supplierId: params.supplierId,
        page: params.page,
        size: params.size
      }), withQuery('/api/scm/purchase/orders', params)),
      {},
      toPurchaseOrderPage
    ),
    purchaseOrder: id => (mock
      ? call(`/api/scm/purchase/orders/${id}`, {}, toPurchaseOrder)
      : realOrder(id)),
    createPurchaseOrder: body => call(
      real('/api/scm/orders', '/api/scm/purchase/orders'),
      { method: 'POST', body: toPurchaseOrderRequest(body) },
      toPurchaseOrder
    ),
    submitPurchaseOrder: id => call(
      real(`/api/scm/orders/${id}/submit`, `/api/scm/purchase/orders/${id}/submit`),
      { method: 'POST', body: {} },
      toPurchaseOrder
    ),
    approvePurchaseOrder: (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/orders/${id}/approve`, { method: 'POST', body }, toPurchaseOrder)
      }
      if (body?.decision === 'REJECT') {
        return call(`/api/scm/orders/${id}/cancel`, {
          method: 'POST',
          body: { reason: body?.comment || '审批驳回' }
        }, toPurchaseOrder)
      }
      return call(`/api/scm/orders/${id}/approve`, { method: 'POST', body }, toPurchaseOrder)
    },
    receivePurchaseOrder: (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/orders/${id}/receipts`, {
          method: 'POST',
          body: toReceiptRequest({ ...body, type: 'RECEIPT' })
        }, toPurchaseOrder)
      }
      return (async () => {
        const receipt = await request(`/api/scm/orders/${id}/receipts`, {
          method: 'POST',
          body: toReceiptRequest({ ...body, type: 'RECEIPT' })
        })
        await request(`/api/scm/receipts/${receipt.id}/confirm`, { method: 'POST', body: {} })
        return realOrder(id)
      })()
    },
    returnPurchaseOrder: (id, body) => {
      if (mock) {
        return call(`/api/scm/purchase/orders/${id}/returns`, {
          method: 'POST',
          body: toReceiptRequest({ ...body, type: 'RETURN' })
        }, toPurchaseOrder)
      }
      return (async () => {
        const receipt = await request(`/api/scm/orders/${id}/receipts`, {
          method: 'POST',
          body: toReceiptRequest({ ...body, type: 'RETURN' })
        })
        await request(`/api/scm/receipts/${receipt.id}/confirm`, { method: 'POST', body: {} })
        return realOrder(id)
      })()
    },
    receipts: params => call(
      real(withQuery('/api/scm/receipts', {
        orderId: params.orderId,
        type: params.type,
        page: params.page,
        size: params.size
      }), withQuery('/api/scm/purchase/receipts', params)),
      {},
      toReceiptPage
    ),
    priceLibrary: params => call(
      real(withQuery('/api/scm/prices', {
        materialId: params.materialId,
        materialCode: params.materialCode
      }), withQuery('/api/scm/purchase/price-library', params)),
      {},
      data => (mock ? data : toPricePage({ items: data || [] }))
    ),
    priceHistory: materialId => call(
      real(withQuery('/api/scm/prices', { materialId }), withQuery('/api/scm/purchase/price-history', { materialId })),
      {},
      payload => toPriceHistory(payload, materialId)
    ),

    // 库存与仓储
    warehouses: () => (mock
      ? call('/api/scm/inventory/warehouses', {}, toWarehouseList)
      : realWarehouses()),
    createWarehouse: body => call(
      real('/api/scm/warehouses', '/api/scm/inventory/warehouses'),
      { method: 'POST', body },
      item => toWarehouseList({ items: [item] }).items[0]
    ),
    addLocation: (warehouseId, body) => call(
      real(`/api/scm/warehouses/${warehouseId}/locations`, `/api/scm/inventory/warehouses/${warehouseId}/locations`),
      { method: 'POST', body },
      item => ({
        id: item.id,
        code: item.code,
        name: item.name,
        zone: item.zone || '',
        type: item.type || '',
        capacity: Number(item.capacity) || 0,
        used: Number(item.used) || 0,
        status: item.status || 'ACTIVE'
      })
    ),
    materials: params => call(
      real(withQuery('/api/scm/materials', {
        keyword: params.keyword,
        category: params.category,
        status: params.status
      }), withQuery('/api/scm/inventory/materials', params)),
      {},
      toMaterialPage
    ),
    createMaterial: body => call(
      real('/api/scm/materials', '/api/scm/inventory/materials'),
      {
        method: 'POST',
        body: {
          sku: body.code,
          name: body.name,
          spec: body.spec,
          unit: body.unit,
          category: body.category,
          batchManaged: Boolean(body.batchManaged),
          safetyStock: body.safetyStock,
          status: body.status || 'ACTIVE'
        }
      },
      toMaterial
    ),
    stock: params => call(
      real(withQuery('/api/scm/stocks', {
        warehouseId: params.warehouseId,
        materialId: params.materialId,
        keyword: params.keyword
      }), withQuery('/api/scm/inventory/stock', params)),
      {},
      payload => (mock ? payload : toStockPage(payload))
    ),
    movements: params => call(
      real(withQuery('/api/scm/stock-movements', {
        warehouseId: params.warehouseId,
        materialId: params.materialId,
        limit: params.size
      }), withQuery('/api/scm/inventory/movements', params)),
      {},
      payload => (mock ? payload : toMovementPage(payload))
    ),
    createMovement: body => {
      if (mock) {
        return call('/api/scm/inventory/movements', { method: 'POST', body: toMovementRequest(body) })
      }
      if (body.type === 'TRANSFER') {
        return request('/api/scm/stocks/transfer', {
          method: 'POST',
          body: {
            materialId: body.materialId,
            fromWarehouseId: body.warehouseId,
            fromLocationId: body.locationId,
            batchNo: body.batchNo,
            toWarehouseId: body.targetWarehouseId,
            toLocationId: body.targetLocationId,
            quantity: body.quantity,
            remark: body.remark
          }
        })
      }
      if (body.type === 'OUTBOUND') {
        return request('/api/scm/stocks/issue', {
          method: 'POST',
          body: {
            materialId: body.materialId,
            warehouseId: body.warehouseId,
            locationId: body.locationId,
            batchNo: body.batchNo,
            quantity: body.quantity,
            sourceType: body.sourceType || 'MANUAL',
            sourceRef: body.sourceNo,
            remark: body.remark
          }
        })
      }
      return Promise.reject(new Error('契约未提供手工入库接口，请通过采购收货办理入库'))
    },
    stocktakes: params => call(
      real(withQuery('/api/scm/stocktakes', {
        status: toRealStatus('stocktake', params.status),
        keyword: params.keyword,
        page: params.page,
        size: params.size
      }), withQuery('/api/scm/inventory/stocktakes', params)),
      {},
      toStocktakePage
    ),
    stocktake: id => call(
      real(`/api/scm/stocktakes/${id}`, `/api/scm/inventory/stocktakes/${id}`),
      {},
      toStocktake
    ),
    createStocktake: body => call(
      real('/api/scm/stocktakes', '/api/scm/inventory/stocktakes'),
      {
        method: 'POST',
        body: {
          warehouseId: body.warehouseId,
          name: body.name || body.owner,
          plannedDate: body.plannedAt || body.plannedDate,
          remark: body.remark
        }
      },
      toStocktake
    ),
    countStocktake: async (id, body) => {
      if (mock) {
        return call(`/api/scm/inventory/stocktakes/${id}/count`, { method: 'POST', body }, toStocktake)
      }
      const detail = await request(`/api/scm/stocktakes/${id}`)
      if (detail.status === 'DRAFT') {
        await request(`/api/scm/stocktakes/${id}/start`, { method: 'POST', body: {} })
      }
      for (const line of body.lines || []) {
        await request(`/api/scm/stocktakes/${id}/lines/${line.lineId}/count`, {
          method: 'POST',
          body: { countedQuantity: line.countedQty }
        })
      }
      return realStocktake(id)
    },
    closeStocktake: async id => {
      if (mock) {
        return call(`/api/scm/inventory/stocktakes/${id}/close`, { method: 'POST', body: {} }, toStocktake)
      }
      const detail = await request(`/api/scm/stocktakes/${id}`)
      if (detail.status === 'DRAFT') {
        await request(`/api/scm/stocktakes/${id}/start`, { method: 'POST', body: {} })
      }
      if (detail.status === 'COUNTING' || detail.status === 'DRAFT') {
        await request(`/api/scm/stocktakes/${id}/complete`, { method: 'POST', body: {} })
      }
      await request(`/api/scm/stocktakes/${id}/adjust`, { method: 'POST', body: {} })
      return realStocktake(id)
    },
    reservations: params => call(
      real(withQuery('/api/scm/reservations', {
        materialId: params.materialId,
        status: params.status
      }), withQuery('/api/scm/inventory/reservations', params)),
      {},
      toReservationPage
    ),
    createReservation: body => call(
      real('/api/scm/stocks/reserve', '/api/scm/inventory/reservations'),
      { method: 'POST', body: toReservationRequest(body) },
      toReservation
    ),
    releaseReservation: id => call(
      real(`/api/scm/reservations/${id}/release`, `/api/scm/inventory/reservations/${id}/release`),
      { method: 'POST', body: {} },
      toReservation
    ),
    alerts: () => {
      if (mock) {
        return call('/api/scm/inventory/alerts', {}, toAlerts)
      }
      return Promise.all([
        request('/api/scm/alerts'),
        request('/api/scm/stocks')
      ]).then(([alerts, stocks]) => {
        const costByMaterial = new Map((stocks || []).map(item => [item.materialId, item.avgCost]))
        return toAlerts((alerts || []).map(item => ({
          ...item,
          avgCost: costByMaterial.get(item.materialId)
        })))
      })
    },
    valuation: () => (mock
      ? call('/api/scm/inventory/valuation', {}, toValuation)
      : request('/api/scm/stocks').then(data => toValuation(data || []))),

    // 物流与运输：mock 与真实模式共用 /api/scm/logistics/** 的 REST 约定
    carriers: params => call(
      withQuery('/api/scm/logistics/carriers', params),
      {},
      toCarrierPage
    ),
    carrier: id => call(`/api/scm/logistics/carriers/${id}`, {}, toCarrier),
    carrierLanes: carrierId => call(
      `/api/scm/logistics/carriers/${carrierId}/lanes`,
      {},
      toLaneList
    ),
    createCarrierLane: (carrierId, body) => call(
      `/api/scm/logistics/carriers/${carrierId}/lanes`,
      { method: 'POST', body: toCarrierRequest(body) },
      toLane
    ),
    updateCarrierStatus: (carrierId, status) => call(
      `/api/scm/logistics/carriers/${carrierId}/status`,
      { method: 'PUT', body: { status } },
      toCarrier
    ),
    transportPlans: params => call(
      withQuery('/api/scm/logistics/plans', params),
      {},
      toTransportPlanPage
    ),
    transportPlan: id => call(`/api/scm/logistics/plans/${id}`, {}, toTransportPlan),
    createTransportPlan: body => call(
      '/api/scm/logistics/plans',
      { method: 'POST', body: toTransportPlanRequest(body) },
      toTransportPlan
    ),
    dispatchTransportPlan: id => call(
      `/api/scm/logistics/plans/${id}/dispatch`,
      { method: 'POST', body: {} },
      toTransportPlan
    ),
    waybills: params => call(
      withQuery('/api/scm/logistics/waybills', params),
      {},
      toWaybillPage
    ),
    waybill: id => call(`/api/scm/logistics/waybills/${id}`, {}, toWaybill),
    advanceWaybill: (id, body = {}) => call(
      `/api/scm/logistics/waybills/${id}/advance`,
      { method: 'POST', body },
      toWaybill
    ),
    signWaybill: (id, body = {}) => call(
      `/api/scm/logistics/waybills/${id}/sign`,
      { method: 'POST', body },
      toWaybill
    ),
    freightStatements: params => call(
      withQuery('/api/scm/logistics/freight-statements', params),
      {},
      toFreightPage
    ),
    confirmFreightStatement: id => call(
      `/api/scm/logistics/freight-statements/${id}/confirm`,
      { method: 'POST', body: {} },
      payload => toFreightPage({ items: [payload] }).items[0]
    ),
    disputeFreightStatement: (id, body = {}) => call(
      `/api/scm/logistics/freight-statements/${id}/dispute`,
      { method: 'POST', body },
      payload => toFreightPage({ items: [payload] }).items[0]
    ),
    logisticsExceptions: params => call(
      withQuery('/api/scm/logistics/exceptions', params),
      {},
      toLogisticsExceptionPage
    ),
    createLogisticsException: body => call(
      '/api/scm/logistics/exceptions',
      { method: 'POST', body: toExceptionRequest(body) },
      toLogisticsException
    ),
    handleLogisticsException: (id, body = {}) => call(
      `/api/scm/logistics/exceptions/${id}/handle`,
      { method: 'POST', body },
      toLogisticsException
    ),
    claimLogisticsException: (id, body = {}) => call(
      `/api/scm/logistics/exceptions/${id}/claim`,
      { method: 'POST', body },
      toLogisticsException
    ),

    // 需求计划与补货：/api/scm/replenishment/**
    forecasts: params => call(
      withQuery('/api/scm/replenishment/forecast', params),
      {},
      toForecastPage
    ),
    inventoryPolicies: params => call(
      withQuery('/api/scm/replenishment/policies', params),
      {},
      toInventoryPolicyPage
    ),
    updateInventoryPolicy: (id, body) => call(
      `/api/scm/replenishment/policies/${id}`,
      { method: 'PUT', body: toPolicyRequest(body) },
      toInventoryPolicy
    ),
    replenishSuggestions: params => call(
      withQuery('/api/scm/replenishment/suggestions', params),
      {},
      toSuggestionPage
    ),
    createReplenishSuggestion: body => call(
      '/api/scm/replenishment/suggestions',
      { method: 'POST', body: toSuggestionRequest(body) },
      toSuggestion
    ),
    approveReplenishSuggestion: id => call(
      `/api/scm/replenishment/suggestions/${id}/approve`,
      { method: 'POST', body: {} },
      toSuggestion
    ),
    executeReplenishSuggestion: id => call(
      `/api/scm/replenishment/suggestions/${id}/execute`,
      { method: 'POST', body: {} },
      toSuggestion
    ),
    dismissReplenishSuggestion: (id, body = {}) => call(
      `/api/scm/replenishment/suggestions/${id}/dismiss`,
      { method: 'POST', body },
      toSuggestion
    ),
    shortages: params => call(
      withQuery('/api/scm/replenishment/shortages', params),
      {},
      toShortagePage
    )
  }
}
