import { createMockTransport } from './mock/transport'
import { createArMockTransport } from './ar/mock'
import { createApMockTransport } from './ap/mock'
import {
  toAging as toArAging,
  toCollectionList as toArCollectionList,
  toCustomer as toArCustomer,
  toCustomerPage as toArCustomerPage,
  toCustomerRequest as toArCustomerRequest,
  toDashboard as toArDashboard,
  toInvoice as toArInvoice,
  toInvoiceDetail as toArInvoiceDetail,
  toInvoicePage as toArInvoicePage,
  toInvoiceRequest as toArInvoiceRequest,
  toReceipt as toArReceipt,
  toReceiptPage as toArReceiptPage,
  toReceiptRequest as toArReceiptRequest,
  toWriteOffRequest as toArWriteOffRequest
} from './ar/backend'
import {
  toAging as toApAging,
  toDashboard as toApDashboard,
  toInvoice as toApInvoice,
  toInvoiceDetail as toApInvoiceDetail,
  toInvoicePage as toApInvoicePage,
  toInvoiceRequest as toApInvoiceRequest,
  toPayment as toApPayment,
  toPaymentPage as toApPaymentPage,
  toPaymentRequest as toApPaymentRequest,
  toPrepayment as toApPrepayment,
  toPrepaymentPage as toApPrepaymentPage,
  toPrepaymentRequest as toApPrepaymentRequest,
  toSupplier as toApSupplier,
  toSupplierPage as toApSupplierPage,
  toSupplierRequest as toApSupplierRequest,
  toWriteOffRequest as toApWriteOffRequest
} from './ap/backend'
import {
  toAccountList,
  toAccountRequest,
  toAccountTree,
  toAccountUpdate,
  toBalanceSheet,
  toCashFlow,
  toIncomeStatement,
  toJournal,
  toLedger,
  toMetaOptions,
  toPeriods,
  toVoucher,
  toVoucherPage,
  toVoucherRequest
} from './backend'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.fin.mock'

/**
 * mock 开关（默认开启，显式切换）：
 * - 环境变量 VITE_FIN_MOCK=0 关闭
 * - URL ?finMock=0 / ?mock=0 关闭，=1 开启
 * - 界面右上角「演示数据 / 真实接口」写入 localStorage
 */
export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_FIN_MOCK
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
    const flag = search.get('finMock') ?? search.get('mock')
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

function flattenTree(roots = []) {
  const result = []
  const walk = nodes => {
    nodes.forEach(node => {
      result.push(node)
      if (node.children?.length) {
        walk(node.children)
      }
    })
  }
  walk(roots)
  return result
}

export function createApi({
  token,
  tenantId,
  userName = '',
  apiBase = BASE,
  mock = isMockEnabled(),
  transport,
  arTransport,
  apTransport
} = {}) {
  const mockTransport = mock ? (transport || createMockTransport()) : null
  const arMock = mock ? (arTransport || createArMockTransport()) : null
  const apMock = mock ? (apTransport || createApMockTransport()) : null

  async function request(path, { method = 'GET', body } = {}) {
    if (arMock && arMock.handles(path)) {
      return arMock.handle(path, { method, body, actor: userName })
    }
    if (apMock && apMock.handles(path)) {
      return apMock.handle(path, { method, body, actor: userName })
    }
    if (mockTransport) {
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
      throw new Error('财务会计接口返回非 JSON 数据，请确认网关与 /api/fin 服务已就绪')
    }
    return unwrap(payload)
  }

  if (mockTransport) {
    return {
      mock: true,
      accountsTree: params => request(withQuery('/api/fin/accounts/tree', params)),
      accounts: params => request(withQuery('/api/fin/accounts', params)),
      createAccount: body => request('/api/fin/accounts', { method: 'POST', body }),
      updateAccount: (id, body) => request(`/api/fin/accounts/${id}`, { method: 'PUT', body }),
      periods: () => request('/api/fin/periods'),
      closePeriod: (id, remark) =>
        request(`/api/fin/periods/${id}/close`, { method: 'POST', body: { comment: remark } }),
      reopenPeriod: id => request(`/api/fin/periods/${id}/reopen`, { method: 'POST', body: {} }),
      vouchers: params => request(withQuery('/api/fin/vouchers', params)),
      voucher: id => request(`/api/fin/vouchers/${id}`),
      createVoucher: body => request('/api/fin/vouchers', { method: 'POST', body }),
      updateVoucher: (id, body) => request(`/api/fin/vouchers/${id}`, { method: 'PUT', body }),
      submitVoucher: id => request(`/api/fin/vouchers/${id}/submit`, { method: 'POST', body: {} }),
      reviewVoucher: id => request(`/api/fin/vouchers/${id}/review`, { method: 'POST', body: {} }),
      postVoucher: id => request(`/api/fin/vouchers/${id}/post`, { method: 'POST', body: {} }),
      reverseVoucher: id => request(`/api/fin/vouchers/${id}/reverse`, { method: 'POST', body: {} }),
      balanceSheet: period => request(withQuery('/api/fin/reports/balance-sheet', { period })),
      profitLoss: period => request(withQuery('/api/fin/reports/profit-loss', { period })),
      cashFlow: period => request(withQuery('/api/fin/reports/cash-flow', { period })),
      ledger: params => request(withQuery('/api/fin/reports/ledger', params)),
      journal: params => request(withQuery('/api/fin/reports/ledger', params)),
      metaOptions: params => request(withQuery('/api/fin/meta/options', params)),
      // 应收与收入（mock 传输层直接返回视图模型）
      arDashboard: () => request('/api/fin/ar/dashboard'),
      arCustomers: params => request(withQuery('/api/fin/ar/customers', params)),
      createArCustomer: body => request('/api/fin/ar/customers', { method: 'POST', body }),
      updateArCustomer: (id, body) => request(`/api/fin/ar/customers/${id}`, { method: 'PUT', body }),
      arInvoices: params => request(withQuery('/api/fin/ar/invoices', params)),
      arInvoice: id => request(`/api/fin/ar/invoices/${id}`),
      createArInvoice: body => request('/api/fin/ar/invoices', { method: 'POST', body }),
      issueArInvoice: id => request(`/api/fin/ar/invoices/${id}/issue`, { method: 'POST', body: {} }),
      arReceipts: params => request(withQuery('/api/fin/ar/receipts', params)),
      createArReceipt: body => request('/api/fin/ar/receipts', { method: 'POST', body }),
      writeOffArReceipt: (id, body) =>
        request(`/api/fin/ar/receipts/${id}/write-off`, { method: 'POST', body }),
      arAging: () => request('/api/fin/ar/aging'),
      arCollections: params => request(withQuery('/api/fin/ar/collections', params)),
      remindArCollection: (id, body) =>
        request(`/api/fin/ar/collections/${id}/remind`, { method: 'POST', body }),
      // 应付与结算
      apDashboard: () => request('/api/fin/ap/dashboard'),
      apSuppliers: params => request(withQuery('/api/fin/ap/suppliers', params)),
      createApSupplier: body => request('/api/fin/ap/suppliers', { method: 'POST', body }),
      updateApSupplier: (id, body) => request(`/api/fin/ap/suppliers/${id}`, { method: 'PUT', body }),
      apInvoices: params => request(withQuery('/api/fin/ap/invoices', params)),
      apInvoice: id => request(`/api/fin/ap/invoices/${id}`),
      createApInvoice: body => request('/api/fin/ap/invoices', { method: 'POST', body }),
      registerApInvoice: id => request(`/api/fin/ap/invoices/${id}/register`, { method: 'POST', body: {} }),
      apPayments: params => request(withQuery('/api/fin/ap/payments', params)),
      createApPayment: body => request('/api/fin/ap/payments', { method: 'POST', body }),
      writeOffApPayment: (id, body) =>
        request(`/api/fin/ap/payments/${id}/write-off`, { method: 'POST', body }),
      apPrepayments: params => request(withQuery('/api/fin/ap/prepayments', params)),
      createApPrepayment: body => request('/api/fin/ap/prepayments', { method: 'POST', body }),
      applyApPrepayment: (id, body) =>
        request(`/api/fin/ap/prepayments/${id}/apply`, { method: 'POST', body }),
      apAging: () => request('/api/fin/ap/aging')
    }
  }

  // 真实接口：出入参经 backend.js 适配到统一视图模型
  // 契约中会计期间查询参数为 periodId（界面内部统一用期间 ID），这里统一翻译。
  const voucherQuery = params => withQuery('/api/fin/vouchers', {
    periodId: params?.period,
    status: params?.status && params.status !== 'ALL' ? params.status : undefined,
    keyword: params?.keyword,
    page: params?.page,
    size: params?.size
  })

  // 科目筛选：契约仅支持 keyword/type/status，界面额外的类型/方向/辅助核算在本地过滤
  const accountFilters = params => {
    const { category, direction, auxiliary, ...rest } = params || {}
    const typeMap = { ASSET: 'ASSET', LIABILITY: 'LIABILITY', EQUITY: 'EQUITY', COST: 'COST' }
    const query = withQuery('/api/fin/accounts/tree', {
      keyword: rest.keyword,
      type: typeMap[category]
    })
    return { query, category, direction, auxiliary }
  }

  const filterAccounts = (nodes, { category, direction, auxiliary }) => (nodes || [])
    .map(node => ({ ...node, children: filterAccounts(node.children, { category, direction, auxiliary }) }))
    .filter(node => {
      const categoryOk = !category || category === 'ALL' || node.category === category
      const directionOk = !direction || direction === 'ALL' || node.direction === direction
      const auxiliaryOk = !auxiliary || auxiliary === 'ALL'
        || (node.auxiliary || []).includes(auxiliary)
      const parentOk = node.children.length > 0
      return (categoryOk && directionOk && auxiliaryOk) || parentOk
    })

  return {
    mock: false,
    accountsTree: async params => {
      const filters = accountFilters(params)
      let data = toAccountTree(await request(filters.query))
      if (filters.category && filters.category !== 'ALL'
          || (filters.direction && filters.direction !== 'ALL')
          || (filters.auxiliary && filters.auxiliary !== 'ALL')) {
        data = { ...data, roots: filterAccounts(data.roots, filters) }
      }
      const items = data.items.length ? data.items : flattenTree(data.roots)
      return { ...data, items }
    },
    accounts: async params => toAccountList(await request(withQuery('/api/fin/accounts', {
      keyword: params?.keyword,
      type: params?.category && params.category !== 'ALL' && params.category !== 'PROFIT_LOSS'
        ? params.category : undefined,
      status: params?.status
    }))),
    createAccount: body => request('/api/fin/accounts', { method: 'POST', body: toAccountRequest(body) }),
    updateAccount: (id, body) =>
      request(`/api/fin/accounts/${id}`, { method: 'PUT', body: toAccountUpdate(body) }),
    periods: async () => toPeriods(await request('/api/fin/periods')),
    closePeriod: (id, remark) =>
      request(`/api/fin/periods/${id}/close`, { method: 'POST', body: { comment: remark } }),
    reopenPeriod: id =>
      request(`/api/fin/periods/${id}/reopen`, { method: 'POST', body: {} }),
    vouchers: async params => toVoucherPage(await request(voucherQuery(params))),
    voucher: async id => toVoucher(await request(`/api/fin/vouchers/${id}`)),
    createVoucher: async body =>
      toVoucher(await request('/api/fin/vouchers', { method: 'POST', body: toVoucherRequest(body) })),
    updateVoucher: async (id, body) =>
      toVoucher(await request(`/api/fin/vouchers/${id}`, { method: 'PUT', body: toVoucherRequest(body) })),
    submitVoucher: async id => toVoucher(await request(`/api/fin/vouchers/${id}/submit`, { method: 'POST', body: {} })),
    reviewVoucher: async id => toVoucher(await request(`/api/fin/vouchers/${id}/review`, { method: 'POST', body: {} })),
    postVoucher: async id => toVoucher(await request(`/api/fin/vouchers/${id}/post`, { method: 'POST', body: {} })),
    reverseVoucher: async id => toVoucher(await request(`/api/fin/vouchers/${id}/reverse`, { method: 'POST', body: {} })),
    balanceSheet: async period =>
      toBalanceSheet(await request(withQuery('/api/fin/reports/balance-sheet', { periodId: period }))),
    profitLoss: async period =>
      toIncomeStatement(await request(withQuery('/api/fin/reports/profit-loss', { periodId: period }))),
    cashFlow: async period =>
      toCashFlow(await request(withQuery('/api/fin/reports/cash-flow', { periodId: period }))),
    ledger: async params => toLedger(await request(withQuery('/api/fin/reports/ledger', {
      periodId: params?.period,
      accountId: params?.accountId
    }))),
    journal: async params => toJournal(await request(withQuery('/api/fin/reports/ledger', {
      periodId: params?.period,
      accountId: params?.accountId
    }))),
    metaOptions: async params => {
      const periods = toPeriods(await request('/api/fin/periods')).items
      const [meta, accounts] = await Promise.all([
        request(withQuery('/api/fin/meta/options', params)).catch(() => null),
        request(withQuery('/api/fin/accounts', {})).catch(() => null)
      ])
      return toMetaOptions(meta, periods, toAccountList(accounts).items)
    },
    // 应收与收入：真实模式按 /api/fin/ar/** 调用，经 ar/backend.js 适配
    arDashboard: async () => toArDashboard(await request('/api/fin/ar/dashboard')),
    arCustomers: async params => toArCustomerPage(await request(withQuery('/api/fin/ar/customers', params))),
    createArCustomer: async body =>
      toArCustomer(await request('/api/fin/ar/customers', {
        method: 'POST',
        body: toArCustomerRequest(body)
      })),
    updateArCustomer: async (id, body) =>
      toArCustomer(await request(`/api/fin/ar/customers/${id}`, {
        method: 'PUT',
        body: toArCustomerRequest(body)
      })),
    arInvoices: async params => toArInvoicePage(await request(withQuery('/api/fin/ar/invoices', params))),
    arInvoice: async id => toArInvoiceDetail(await request(`/api/fin/ar/invoices/${id}`)),
    createArInvoice: async body =>
      toArInvoice(await request('/api/fin/ar/invoices', {
        method: 'POST',
        body: toArInvoiceRequest(body)
      })),
    issueArInvoice: async id =>
      toArInvoiceDetail(await request(`/api/fin/ar/invoices/${id}/issue`, { method: 'POST', body: {} })),
    arReceipts: async params => toArReceiptPage(await request(withQuery('/api/fin/ar/receipts', params))),
    createArReceipt: async body =>
      toArReceipt(await request('/api/fin/ar/receipts', {
        method: 'POST',
        body: toArReceiptRequest(body)
      })),
    writeOffArReceipt: async (id, body) =>
      toArReceipt(await request(`/api/fin/ar/receipts/${id}/write-off`, {
        method: 'POST',
        body: toArWriteOffRequest(body)
      })),
    arAging: async () => toArAging(await request('/api/fin/ar/aging')),
    arCollections: async params =>
      toArCollectionList(await request(withQuery('/api/fin/ar/collections', params))),
    remindArCollection: async (id, body) =>
      request(`/api/fin/ar/collections/${id}/remind`, { method: 'POST', body }),
    // 应付与结算：真实模式按 /api/fin/ap/** 调用，经 ap/backend.js 适配
    apDashboard: async () => toApDashboard(await request('/api/fin/ap/dashboard')),
    apSuppliers: async params => toApSupplierPage(await request(withQuery('/api/fin/ap/suppliers', params))),
    createApSupplier: async body =>
      toApSupplier(await request('/api/fin/ap/suppliers', {
        method: 'POST',
        body: toApSupplierRequest(body)
      })),
    updateApSupplier: async (id, body) =>
      toApSupplier(await request(`/api/fin/ap/suppliers/${id}`, {
        method: 'PUT',
        body: toApSupplierRequest(body)
      })),
    apInvoices: async params => toApInvoicePage(await request(withQuery('/api/fin/ap/invoices', params))),
    apInvoice: async id => toApInvoiceDetail(await request(`/api/fin/ap/invoices/${id}`)),
    createApInvoice: async body =>
      toApInvoice(await request('/api/fin/ap/invoices', {
        method: 'POST',
        body: toApInvoiceRequest(body)
      })),
    registerApInvoice: async id =>
      toApInvoiceDetail(await request(`/api/fin/ap/invoices/${id}/register`, { method: 'POST', body: {} })),
    apPayments: async params => toApPaymentPage(await request(withQuery('/api/fin/ap/payments', params))),
    createApPayment: async body =>
      toApPayment(await request('/api/fin/ap/payments', {
        method: 'POST',
        body: toApPaymentRequest(body)
      })),
    writeOffApPayment: async (id, body) =>
      toApPayment(await request(`/api/fin/ap/payments/${id}/write-off`, {
        method: 'POST',
        body: toApWriteOffRequest(body)
      })),
    apPrepayments: async params =>
      toApPrepaymentPage(await request(withQuery('/api/fin/ap/prepayments', params))),
    createApPrepayment: async body =>
      toApPrepayment(await request('/api/fin/ap/prepayments', {
        method: 'POST',
        body: toApPrepaymentRequest(body)
      })),
    applyApPrepayment: async (id, body) =>
      toApPrepayment(await request(`/api/fin/ap/prepayments/${id}/apply`, {
        method: 'POST',
        body: toApWriteOffRequest(body)
      })),
    apAging: async () => toApAging(await request('/api/fin/ap/aging'))
  }
}
