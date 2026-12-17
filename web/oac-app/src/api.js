// 协同办公接口客户端：默认演示数据，显式开关切换真实接口 /api/oac/**
// - 环境变量 VITE_OAC_MOCK=0/1
// - URL ?oacMock=0/1（兼容 ?mock=0/1）
// - 界面右上角开关写入 localStorage fl.oac.mock
// - 未显式指定时：工作台嵌入且已有登录态走真实接口，独立预览无令牌走演示数据
//
// 契约对齐：ecosystem/contracts/openapi/oac.yaml 由后端维护，本客户端只消费其已发布接口，
// 全部请求集中在本文件，后端契约收敛时仅需调整这里的路径映射：
//   GET    /api/oac/overview
//   GET    /api/oac/announcements?keyword&status&category&page&size
//   GET    /api/oac/announcements/{id}
//   POST   /api/oac/announcements
//   POST   /api/oac/announcements/{id}/withdraw
//   POST   /api/oac/announcements/{id}/read
//   GET    /api/oac/folders
//   GET    /api/oac/documents?folderId&keyword&page&size
//   GET    /api/oac/documents/{id}
//   POST   /api/oac/documents
//   POST   /api/oac/documents/{id}/versions
//   GET    /api/oac/meetings?from&to
//   GET    /api/oac/meetings/{id}
//   POST   /api/oac/meetings
//   PUT    /api/oac/meetings/{id}/minutes
//   GET    /api/oac/schedules?scope&from&to
//   POST   /api/oac/schedules
//   GET    /api/oac/tasks?scope&status&keyword
//   GET    /api/oac/tasks/{id}
//   POST   /api/oac/tasks
//   PATCH  /api/oac/tasks/{id}/status
//   POST   /api/oac/tasks/{id}/comments
import { mockTransport } from './mock/transport'

const BASE = import.meta.env.VITE_API_BASE || ''
const MOCK_STORAGE_KEY = 'fl.oac.mock'

export function isMockEnabled(hasToken = false) {
  const env = import.meta.env.VITE_OAC_MOCK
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
    const flag = search.get('oacMock') ?? search.get('mock')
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

export function createApi({ token, apiBase = BASE, mock = isMockEnabled(), transport } = {}) {
  const mockLayer = mock ? transport || mockTransport : null

  async function request(path, { method = 'GET', body } = {}) {
    if (mockLayer) {
      return mockLayer.handle(path, { method, body })
    }
    const headers = { 'Content-Type': 'application/json' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    const response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const raw = await response.text()
    let payload = null
    try {
      payload = raw ? JSON.parse(raw) : null
    } catch {
      payload = null
    }
    if (!response.ok) {
      const error = new Error(payload?.message || `请求失败（HTTP ${response.status}）`)
      error.code = payload?.code
      error.status = response.status
      throw error
    }
    if (payload === null && raw) {
      throw new Error('协同办公接口返回非 JSON 数据，请确认网关与 /api/oac 服务已就绪')
    }
    return unwrap(payload)
  }

  return {
    mock: Boolean(mockLayer),

    overview: async () => request('/api/oac/overview'),

    announcements: async (params = {}) =>
      request(withQuery('/api/oac/announcements', params)),
    announcement: async id => request(`/api/oac/announcements/${id}`),
    createAnnouncement: async body =>
      request('/api/oac/announcements', { method: 'POST', body }),
    withdrawAnnouncement: async id =>
      request(`/api/oac/announcements/${id}/withdraw`, { method: 'POST' }),
    markAnnouncementRead: async id =>
      request(`/api/oac/announcements/${id}/read`, { method: 'POST' }),

    folders: async () => request('/api/oac/folders'),
    documents: async (params = {}) => request(withQuery('/api/oac/documents', params)),
    document: async id => request(`/api/oac/documents/${id}`),
    createDocument: async body => request('/api/oac/documents', { method: 'POST', body }),
    uploadDocumentVersion: async (id, body) =>
      request(`/api/oac/documents/${id}/versions`, { method: 'POST', body }),

    meetings: async (params = {}) => request(withQuery('/api/oac/meetings', params)),
    meeting: async id => request(`/api/oac/meetings/${id}`),
    createMeeting: async body => request('/api/oac/meetings', { method: 'POST', body }),
    saveMeetingMinutes: async (id, minutes) =>
      request(`/api/oac/meetings/${id}/minutes`, { method: 'PUT', body: { minutes } }),

    schedules: async (params = {}) => request(withQuery('/api/oac/schedules', params)),
    createSchedule: async body => request('/api/oac/schedules', { method: 'POST', body }),

    tasks: async (params = {}) => request(withQuery('/api/oac/tasks', params)),
    task: async id => request(`/api/oac/tasks/${id}`),
    createTask: async body => request('/api/oac/tasks', { method: 'POST', body }),
    changeTaskStatus: async (id, action) =>
      request(`/api/oac/tasks/${id}/status`, { method: 'PATCH', body: { action } }),
    addTaskComment: async (id, content) =>
      request(`/api/oac/tasks/${id}/comments`, { method: 'POST', body: { content } })
  }
}
