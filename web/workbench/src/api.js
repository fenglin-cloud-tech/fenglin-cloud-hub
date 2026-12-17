const BASE = import.meta.env.VITE_API_BASE || ''

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok) {
    const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
    error.code = payload?.code
    error.status = response.status
    throw error
  }
  return payload?.data
}

export const api = {
  login: (username, password, clientId = 'fl-work') =>
    request('/api/auth/login', { method: 'POST', body: { username, password, clientId } }),
  switchTenant: (tenantId, token) =>
    request('/api/auth/switch-tenant', { method: 'POST', body: { tenantId }, token }),
  me: token => request('/api/auth/me', { token }),
  currentTenant: token => request('/api/tenants/current', { token }),
  expenseMeta: token => request('/api/expense/meta', { token }),
  expenseReports: token => request('/api/expense/reports', { token }),
  expenseSummary: token => request('/api/expense/summary', { token }),
  submitExpense: (token, body) =>
    request('/api/expense/reports', { method: 'POST', body, token })
}
