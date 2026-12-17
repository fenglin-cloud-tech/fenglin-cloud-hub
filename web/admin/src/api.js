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
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
    error.code = payload?.code
    throw error
  }
  return payload?.data
}

export const api = {
  login: (username, password) =>
    request('/api/auth/login', { method: 'POST', body: { username, password, clientId: 'fl-admin' } }),
  tenants: token => request('/api/admin/tenants', { token }),
  auditEvents: (token, limit = 50) => request(`/api/audit/events?limit=${limit}`, { token }),
  auditSummary: token => request('/api/audit/summary', { token })
}
