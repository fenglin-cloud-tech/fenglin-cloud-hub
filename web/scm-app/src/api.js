// 供应链应用数据访问：mock 开关、真实接口调用与集中适配层
// mock 默认开启；显式切换：VITE_SCM_MOCK=0、?scmMock=0、界面右上角开关（localStorage fl.scm.mock）
import { createMockTransport } from './mock/transport'
import {
  toAlerts,
  toEvaluation,
  toEvaluationPage,
  toEvaluationRequest,
  toMaterial,
  toMaterialPage,
  toMeta,
  toMovementPage,
  toMovementRequest,
  toPriceHistory,
  toPricePage,
  toPurchaseOrder,
  toPurchaseOrderPage,
  toPurchaseOrderRequest,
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
  toStockPage,
  toStocktake,
  toStocktakePage,
  toSupplier,
  toSupplierPage,
  toSupplierRequest,
  toValuation,
  toWarehouseList
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.scm.mock'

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

  return {
    mock,
    meta: () => call('/api/scm/meta', {}, toMeta),

    // 供应商管理
    suppliers: params => call(withQuery('/api/scm/suppliers', params), {}, toSupplierPage),
    supplier: id => call(`/api/scm/suppliers/${id}`, {}, toSupplier),
    createSupplier: body =>
      call('/api/scm/suppliers', { method: 'POST', body: toSupplierRequest(body) }, toSupplier),
    updateSupplier: (id, body) =>
      call(`/api/scm/suppliers/${id}`, { method: 'PUT', body: toSupplierRequest(body) }, toSupplier),
    submitSupplier: id =>
      call(`/api/scm/suppliers/${id}/submit`, { method: 'POST', body: {} }, toSupplier),
    reviewSupplier: (id, body) =>
      call(`/api/scm/suppliers/${id}/review`, { method: 'POST', body: toReviewRequest(body) }, toSupplier),
    freezeSupplier: (id, body) =>
      call(`/api/scm/suppliers/${id}/freeze`, { method: 'POST', body }, toSupplier),
    unfreezeSupplier: id =>
      call(`/api/scm/suppliers/${id}/unfreeze`, { method: 'POST', body: {} }, toSupplier),
    blacklistSupplier: (id, body) =>
      call(`/api/scm/suppliers/${id}/blacklist`, { method: 'POST', body }, toSupplier),
    supplierEvaluations: (id, params) =>
      call(withQuery(`/api/scm/suppliers/${id}/evaluations`, params), {}, toEvaluationPage),
    evaluations: params =>
      call(withQuery('/api/scm/suppliers/evaluations', params), {}, toEvaluationPage),
    evaluateSupplier: (id, body) =>
      call(`/api/scm/suppliers/${id}/evaluations`, {
        method: 'POST',
        body: toEvaluationRequest(body)
      }, toEvaluation),

    // 采购：请购单
    requisitions: params =>
      call(withQuery('/api/scm/purchase/requisitions', params), {}, toRequisitionPage),
    requisition: id => call(`/api/scm/purchase/requisitions/${id}`, {}, toRequisition),
    createRequisition: body =>
      call('/api/scm/purchase/requisitions', {
        method: 'POST',
        body: toRequisitionRequest(body)
      }, toRequisition),
    submitRequisition: id =>
      call(`/api/scm/purchase/requisitions/${id}/submit`, { method: 'POST', body: {} }, toRequisition),
    approveRequisition: (id, body) =>
      call(`/api/scm/purchase/requisitions/${id}/approve`, { method: 'POST', body }, toRequisition),
    convertRequisition: id =>
      call(`/api/scm/purchase/requisitions/${id}/convert`, { method: 'POST', body: {} }, toRequisition),

    // 采购：询价比价
    rfqs: params => call(withQuery('/api/scm/purchase/rfqs', params), {}, toRfqPage),
    rfq: id => call(`/api/scm/purchase/rfqs/${id}`, {}, toRfq),
    createRfq: body =>
      call('/api/scm/purchase/rfqs', { method: 'POST', body }, toRfq),
    addRfqQuote: (id, body) =>
      call(`/api/scm/purchase/rfqs/${id}/quotes`, { method: 'POST', body }, quote => ({
        id: quote.id,
        supplierId: quote.supplierId,
        supplierName: quote.supplierName,
        unitPrice: Number(quote.unitPrice) || 0,
        totalPrice: Number(quote.totalPrice) || 0,
        leadTimeDays: Number(quote.leadTimeDays) || 0,
        paymentTerm: quote.paymentTerm || '',
        taxRate: Number(quote.taxRate) || 0,
        validUntil: quote.validUntil || '',
        score: Number(quote.score) || 0,
        remark: quote.remark || '',
        selected: Boolean(quote.selected)
      })),
    compareRfq: id =>
      call(`/api/scm/purchase/rfqs/${id}/compare`, { method: 'POST', body: {} }, toRfq),
    awardRfq: (id, body) =>
      call(`/api/scm/purchase/rfqs/${id}/award`, { method: 'POST', body }, toRfq),

    // 采购：订单
    purchaseOrders: params =>
      call(withQuery('/api/scm/purchase/orders', params), {}, toPurchaseOrderPage),
    purchaseOrder: id => call(`/api/scm/purchase/orders/${id}`, {}, toPurchaseOrder),
    createPurchaseOrder: body =>
      call('/api/scm/purchase/orders', {
        method: 'POST',
        body: toPurchaseOrderRequest(body)
      }, toPurchaseOrder),
    submitPurchaseOrder: id =>
      call(`/api/scm/purchase/orders/${id}/submit`, { method: 'POST', body: {} }, toPurchaseOrder),
    approvePurchaseOrder: (id, body) =>
      call(`/api/scm/purchase/orders/${id}/approve`, { method: 'POST', body }, toPurchaseOrder),
    receivePurchaseOrder: (id, body) =>
      call(`/api/scm/purchase/orders/${id}/receipts`, {
        method: 'POST',
        body: toReceiptRequest(body)
      }, toPurchaseOrder),
    returnPurchaseOrder: (id, body) =>
      call(`/api/scm/purchase/orders/${id}/returns`, {
        method: 'POST',
        body: toReceiptRequest(body)
      }, toPurchaseOrder),
    receipts: params => call(withQuery('/api/scm/purchase/receipts', params), {}, toReceiptPage),
    priceLibrary: params =>
      call(withQuery('/api/scm/purchase/price-library', params), {}, toPricePage),
    priceHistory: materialId =>
      call(withQuery('/api/scm/purchase/price-history', { materialId }), {},
        payload => toPriceHistory(payload, materialId)),

    // 库存与仓储
    warehouses: () => call('/api/scm/inventory/warehouses', {}, toWarehouseList),
    createWarehouse: body =>
      call('/api/scm/inventory/warehouses', { method: 'POST', body }, item => toWarehouseList({ items: [item] }).items[0]),
    addLocation: (warehouseId, body) =>
      call(`/api/scm/inventory/warehouses/${warehouseId}/locations`, { method: 'POST', body }, item => ({
        id: item.id,
        code: item.code,
        name: item.name,
        zone: item.zone || '',
        type: item.type || '',
        capacity: Number(item.capacity) || 0,
        used: Number(item.used) || 0,
        status: item.status || 'ACTIVE'
      })),
    materials: params =>
      call(withQuery('/api/scm/inventory/materials', params), {}, toMaterialPage),
    createMaterial: body =>
      call('/api/scm/inventory/materials', { method: 'POST', body }, toMaterial),
    stock: params => call(withQuery('/api/scm/inventory/stock', params), {}, toStockPage),
    movements: params =>
      call(withQuery('/api/scm/inventory/movements', params), {}, toMovementPage),
    createMovement: body =>
      call('/api/scm/inventory/movements', {
        method: 'POST',
        body: toMovementRequest(body)
      }),
    stocktakes: params =>
      call(withQuery('/api/scm/inventory/stocktakes', params), {}, toStocktakePage),
    stocktake: id => call(`/api/scm/inventory/stocktakes/${id}`, {}, toStocktake),
    createStocktake: body =>
      call('/api/scm/inventory/stocktakes', { method: 'POST', body }, toStocktake),
    countStocktake: (id, body) =>
      call(`/api/scm/inventory/stocktakes/${id}/count`, { method: 'POST', body }, toStocktake),
    closeStocktake: id =>
      call(`/api/scm/inventory/stocktakes/${id}/close`, { method: 'POST', body: {} }, toStocktake),
    reservations: params =>
      call(withQuery('/api/scm/inventory/reservations', params), {}, toReservationPage),
    createReservation: body =>
      call('/api/scm/inventory/reservations', {
        method: 'POST',
        body: toReservationRequest(body)
      }, toReservation),
    releaseReservation: id =>
      call(`/api/scm/inventory/reservations/${id}/release`, { method: 'POST', body: {} }, toReservation),
    alerts: () => call('/api/scm/inventory/alerts', {}, toAlerts),
    valuation: () => call('/api/scm/inventory/valuation', {}, toValuation)
  }
}
