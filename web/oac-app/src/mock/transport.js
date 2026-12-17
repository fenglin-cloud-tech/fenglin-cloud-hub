// 协同办公演示数据服务：与真实接口 /api/oac/** 同一套路径、查询参数与出参形状
import { createOacState } from './data'
import { TASK_ACTIONS } from '../constants'
import { todayISO } from '../format'

const BASE = 'http://oac.mock'

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function nowIso() {
  const date = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

function today() {
  return todayISO()
}

function fail(message, status = 400) {
  const error = new Error(message)
  error.status = status
  throw error
}

function text(value) {
  return String(value || '').toLowerCase()
}

function pageOf(items, page = 1, size = 50) {
  const current = Math.max(1, Number(page) || 1)
  const pageSize = Math.max(1, Number(size) || 50)
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    total: items.length,
    page: current,
    size: pageSize
  }
}

function summaryOf(item) {
  const { body, receipts, ...rest } = item
  return rest
}

function myTasks(state) {
  return state.tasks.filter(task =>
    task.ownerId === state.currentUser.id || (task.collaborators || []).includes(state.currentUser.name))
}

function taskDetail(task) {
  return {
    ...task,
    comments: [...(task.comments || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)))
  }
}

export function createMockTransport(initialState = createOacState()) {
  const state = initialState

  function overview() {
    const day = today()
    const published = state.announcements.filter(item => item.status === 'PUBLISHED')
    const meetings = state.meetings
      .filter(item => String(item.startAt).startsWith(day))
      .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
    const mine = myTasks(state)
    return {
      stats: {
        unreadAnnouncements: published.filter(item => !item.isRead).length,
        pendingTodos: state.todos.filter(item => item.status === 'PENDING').length,
        todayMeetings: meetings.filter(item => item.status !== 'CANCELLED').length,
        activeTasks: mine.filter(item => item.status !== 'DONE').length,
        documents: state.documents.length
      },
      announcements: published
        .slice()
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.publishedAt).localeCompare(String(a.publishedAt)))
        .slice(0, 4)
        .map(summaryOf),
      todos: state.todos.slice(0, 5),
      meetings,
      tasks: mine
        .slice()
        .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))
        .slice(0, 4),
      schedule: state.schedules
        .filter(item => item.ownerId === state.currentUser.id && String(item.startAt).startsWith(day))
        .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
    }
  }

  function listAnnouncements(query) {
    const keyword = text(query.get('keyword'))
    const status = query.get('status') || ''
    const category = query.get('category') || ''
    let items = state.announcements.slice()
    if (keyword) {
      items = items.filter(item =>
        text(item.title).includes(keyword) || text(item.summary).includes(keyword))
    }
    if (status && status !== 'ALL') {
      items = items.filter(item => item.status === status)
    }
    if (category && category !== 'ALL') {
      items = items.filter(item => item.category === category)
    }
    items.sort((a, b) => Number(b.pinned) - Number(a.pinned)
      || String(b.updatedAt).localeCompare(String(a.updatedAt)))
    return pageOf(items.map(summaryOf), query.get('page'), query.get('size'))
  }

  function findAnnouncement(id) {
    const item = state.announcements.find(entry => entry.id === id)
    if (!item) {
      fail('公告不存在或已被删除', 404)
    }
    return item
  }

  function publishAnnouncement(body) {
    if (!body?.title) {
      fail('公告标题不能为空', 422)
    }
    const item = {
      id: `a_${Date.now()}`,
      title: body.title,
      category: body.category || 'COMPANY',
      status: body.publish === false ? 'DRAFT' : 'PUBLISHED',
      priority: body.priority || 'NORMAL',
      department: body.department || state.currentUser.department,
      author: state.currentUser.name,
      authorId: state.currentUser.id,
      publishedAt: body.publish === false ? '' : nowIso(),
      updatedAt: nowIso(),
      audience: body.audience || '全体员工',
      pinned: Boolean(body.pinned),
      isRead: true,
      readCount: body.publish === false ? 0 : 1,
      totalCount: body.totalCount || 52,
      summary: body.summary || String(body.content || '').slice(0, 80),
      body: String(body.content || '')
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean),
      attachments: body.attachments || [],
      receipts: body.publish === false ? [] : [{
        userId: state.currentUser.id,
        name: state.currentUser.name,
        department: state.currentUser.department,
        readAt: nowIso(),
        channel: '工作台'
      }]
    }
    state.announcements.unshift(item)
    return clone(item)
  }

  function markAnnouncementRead(id) {
    const item = findAnnouncement(id)
    if (!item.isRead) {
      item.isRead = true
      item.readCount = Math.min(item.totalCount, item.readCount + 1)
      if (!item.receipts.some(receipt => receipt.userId === state.currentUser.id)) {
        item.receipts.unshift({
          userId: state.currentUser.id,
          name: state.currentUser.name,
          department: state.currentUser.department,
          readAt: nowIso(),
          channel: '工作台'
        })
      }
    }
    return clone(item)
  }

  function withdrawAnnouncement(id) {
    const item = findAnnouncement(id)
    if (item.status !== 'PUBLISHED') {
      fail('只有已发布的公告可以撤回', 409)
    }
    item.status = 'WITHDRAWN'
    item.updatedAt = nowIso()
    return clone(item)
  }

  function listDocuments(query) {
    const keyword = text(query.get('keyword'))
    const folderId = query.get('folderId') || ''
    const permission = query.get('permission') || ''
    let items = state.documents.slice()
    if (keyword) {
      items = items.filter(item =>
        text(item.name).includes(keyword)
        || (item.tags || []).some(tag => text(tag).includes(keyword))
        || text(item.summary).includes(keyword))
    }
    if (folderId && folderId !== 'ALL') {
      items = items.filter(item => item.folderId === folderId)
    }
    if (permission && permission !== 'ALL_PERMISSION') {
      items = items.filter(item => item.permission === permission)
    }
    items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    return pageOf(items, query.get('page'), query.get('size'))
  }

  function findDocument(id) {
    const item = state.documents.find(entry => entry.id === id)
    if (!item) {
      fail('文档不存在或无权访问', 404)
    }
    return item
  }

  function createDocument(body) {
    if (!body?.name) {
      fail('文档名称不能为空', 422)
    }
    const version = body.version || 'v1.0'
    const size = body.size || 358400
    const item = {
      id: `doc_${Date.now()}`,
      folderId: body.folderId || 'fld_policy',
      name: body.name,
      version,
      type: body.type || 'DOC',
      size,
      updatedAt: nowIso(),
      ownerId: state.currentUser.id,
      owner: state.currentUser.name,
      department: state.currentUser.department,
      permission: body.permission || 'DEPARTMENT',
      tags: body.tags || [],
      summary: body.summary || '新建文档，等待补充内容。',
      versions: [{
        version,
        size,
        author: state.currentUser.name,
        note: body.note || '创建文档',
        createdAt: nowIso(),
        current: true
      }]
    }
    state.documents.unshift(item)
    return clone(item)
  }

  function addDocumentVersion(id, body) {
    const item = findDocument(id)
    const current = parseFloat(String(item.version).replace('v', '')) || 1
    const version = `v${(current + 0.1).toFixed(1)}`
    const size = body?.size || Math.round(item.size * 1.08)
    item.versions = item.versions.map(entry => ({ ...entry, current: false }))
    item.versions.unshift({
      version,
      size,
      author: state.currentUser.name,
      note: body?.note || '上传新版本',
      createdAt: nowIso(),
      current: true
    })
    item.version = version
    item.size = size
    item.updatedAt = nowIso()
    return clone(item)
  }

  function listMeetings(query) {
    const from = query.get('from') || ''
    const to = query.get('to') || ''
    const items = state.meetings
      .filter(item => {
        const date = String(item.startAt).slice(0, 10)
        if (from && date < from) {
          return false
        }
        if (to && date > to) {
          return false
        }
        return true
      })
      .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
    return pageOf(items, 1, 100)
  }

  function findMeeting(id) {
    const item = state.meetings.find(entry => entry.id === id)
    if (!item) {
      fail('会议不存在或已被取消', 404)
    }
    return item
  }

  function createMeeting(body) {
    if (!body?.title) {
      fail('会议主题不能为空', 422)
    }
    if (!body.date || !body.startTime || !body.endTime) {
      fail('请选择会议日期与时间', 422)
    }
    if (body.endTime <= body.startTime) {
      fail('结束时间需晚于开始时间', 422)
    }
    const startAt = `${body.date}T${body.startTime}:00`
    const endAt = `${body.date}T${body.endTime}:00`
    const roomId = body.roomId || 'room_online'
    const conflict = state.meetings.find(item =>
      item.roomId === roomId
      && ['SCHEDULED', 'ONGOING'].includes(item.status)
      && startAt < item.endAt
      && endAt > item.startAt)
    if (conflict) {
      fail(`该会议室在所选时段已有「${conflict.title}」，请更换时间或会议室`, 409)
    }
    const item = {
      id: `mt_${Date.now()}`,
      title: body.title,
      roomId,
      room: body.roomName || (roomId === 'room_online' ? '线上会议室' : roomId),
      organizer: state.currentUser.name,
      organizerId: state.currentUser.id,
      startAt,
      endAt,
      status: 'SCHEDULED',
      type: body.type || '会议',
      participants: (body.participants || []).map(person => ({
        id: person.id,
        name: person.name,
        department: person.department,
        title: person.title || '',
        role: '参会人',
        rsvp: 'PENDING'
      })),
      agenda: body.agenda || [],
      minutes: '',
      minutesUpdatedAt: ''
    }
    state.meetings.push(item)
    return clone(item)
  }

  function saveMinutes(id, body) {
    const item = findMeeting(id)
    item.minutes = body?.minutes || ''
    item.minutesUpdatedAt = nowIso()
    if (item.status === 'SCHEDULED' || item.status === 'ONGOING') {
      item.status = 'COMPLETED'
    }
    return clone(item)
  }

  function listSchedules(query) {
    const scope = query.get('scope') || 'mine'
    const from = query.get('from') || ''
    const to = query.get('to') || ''
    let items = state.schedules.slice()
    if (scope === 'mine') {
      items = items.filter(item => item.ownerId === state.currentUser.id)
    }
    if (from) {
      items = items.filter(item => String(item.startAt).slice(0, 10) >= from)
    }
    if (to) {
      items = items.filter(item => String(item.startAt).slice(0, 10) <= to)
    }
    items.sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
    return pageOf(items, 1, 100)
  }

  function createSchedule(body) {
    if (!body?.title) {
      fail('日程标题不能为空', 422)
    }
    const item = {
      id: `sc_${Date.now()}`,
      ownerId: state.currentUser.id,
      owner: state.currentUser.name,
      department: state.currentUser.department,
      title: body.title,
      type: body.type || 'MEETING',
      startAt: `${body.date}T${body.startTime || '09:00'}:00`,
      endAt: `${body.date}T${body.endTime || '10:00'}:00`,
      location: body.location || '',
      visibility: body.visibility || 'TEAM'
    }
    state.schedules.push(item)
    return clone(item)
  }

  function listTasks(query) {
    const scope = query.get('scope') || 'mine'
    const status = query.get('status') || ''
    const keyword = text(query.get('keyword'))
    let items = scope === 'team' ? state.tasks.slice() : myTasks(state)
    if (status && status !== 'ALL') {
      items = items.filter(item => item.status === status)
    }
    if (keyword) {
      items = items.filter(item =>
        text(item.title).includes(keyword) || text(item.code).includes(keyword))
    }
    items.sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))
    return pageOf(items.map(taskDetail), 1, 100)
  }

  function findTask(id) {
    const item = state.tasks.find(entry => entry.id === id)
    if (!item) {
      fail('任务不存在或已被删除', 404)
    }
    return item
  }

  function createTask(body) {
    if (!body?.title) {
      fail('任务标题不能为空', 422)
    }
    const item = {
      id: `tk_${Date.now()}`,
      code: `OAC-${230 + state.tasks.length}`,
      title: body.title,
      status: 'TODO',
      priority: body.priority || 'MEDIUM',
      ownerId: state.currentUser.id,
      owner: state.currentUser.name,
      department: state.currentUser.department,
      collaborators: body.collaborators || [],
      dueAt: body.dueDate ? `${body.dueDate}T18:00:00` : '',
      progress: 0,
      tags: body.tags || [],
      description: body.description || '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      comments: []
    }
    state.tasks.unshift(item)
    return clone(taskDetail(item))
  }

  function changeTaskStatus(id, body) {
    const item = findTask(id)
    const action = TASK_ACTIONS.find(entry => entry.value === body?.action)
    if (!action) {
      fail('不支持的任务动作', 422)
    }
    if (item.status !== action.from) {
      fail(`当前状态（${item.status}）无法执行「${action.label}」`, 409)
    }
    item.status = action.to
    item.progress = action.to === 'DONE' ? 100 : action.to === 'REVIEW' ? Math.max(item.progress, 90) : item.progress
    item.updatedAt = nowIso()
    return clone(taskDetail(item))
  }

  function addComment(id, body) {
    if (!body?.content) {
      fail('评论内容不能为空', 422)
    }
    const item = findTask(id)
    item.comments = item.comments || []
    item.comments.push({
      id: `c_${Date.now()}`,
      author: state.currentUser.name,
      at: nowIso(),
      content: body.content
    })
    item.updatedAt = nowIso()
    return clone(taskDetail(item))
  }

  function handle(rawPath, { method = 'GET', body } = {}) {
    const url = new URL(rawPath, BASE)
    const path = url.pathname
    const query = url.searchParams
    const upper = String(method).toUpperCase()

    if (path === '/api/oac/overview' && upper === 'GET') {
      return clone(overview())
    }
    if (path === '/api/oac/announcements' && upper === 'GET') {
      return clone(listAnnouncements(query))
    }
    if (path === '/api/oac/announcements' && upper === 'POST') {
      return publishAnnouncement(body)
    }
    if (path === '/api/oac/folders' && upper === 'GET') {
      const counts = state.documents.reduce((result, item) => {
        result[item.folderId] = (result[item.folderId] || 0) + 1
        return result
      }, {})
      return clone(state.folders.map(folder => ({ ...folder, count: counts[folder.id] || 0 })))
    }
    if (path === '/api/oac/documents' && upper === 'GET') {
      return clone(listDocuments(query))
    }
    if (path === '/api/oac/documents' && upper === 'POST') {
      return createDocument(body)
    }
    if (path === '/api/oac/meetings' && upper === 'GET') {
      return clone(listMeetings(query))
    }
    if (path === '/api/oac/meetings' && upper === 'POST') {
      return createMeeting(body)
    }
    if (path === '/api/oac/schedules' && upper === 'GET') {
      return clone(listSchedules(query))
    }
    if (path === '/api/oac/schedules' && upper === 'POST') {
      return createSchedule(body)
    }
    if (path === '/api/oac/tasks' && upper === 'GET') {
      return clone(listTasks(query))
    }
    if (path === '/api/oac/tasks' && upper === 'POST') {
      return createTask(body)
    }

    const announcementMatch = path.match(/^\/api\/oac\/announcements\/([^/]+)$/)
    if (announcementMatch && upper === 'GET') {
      return clone(findAnnouncement(announcementMatch[1]))
    }
    const announcementAction = path.match(/^\/api\/oac\/announcements\/([^/]+)\/(read|withdraw)$/)
    if (announcementAction && upper === 'POST') {
      return announcementAction[2] === 'read'
        ? markAnnouncementRead(announcementAction[1])
        : withdrawAnnouncement(announcementAction[1])
    }

    const documentMatch = path.match(/^\/api\/oac\/documents\/([^/]+)$/)
    if (documentMatch && upper === 'GET') {
      return clone(findDocument(documentMatch[1]))
    }
    const documentVersion = path.match(/^\/api\/oac\/documents\/([^/]+)\/versions$/)
    if (documentVersion && upper === 'POST') {
      return addDocumentVersion(documentVersion[1], body)
    }

    const meetingMatch = path.match(/^\/api\/oac\/meetings\/([^/]+)$/)
    if (meetingMatch && upper === 'GET') {
      return clone(findMeeting(meetingMatch[1]))
    }
    const minutesMatch = path.match(/^\/api\/oac\/meetings\/([^/]+)\/minutes$/)
    if (minutesMatch && ['PUT', 'POST'].includes(upper)) {
      return saveMinutes(minutesMatch[1], body)
    }

    const taskMatch = path.match(/^\/api\/oac\/tasks\/([^/]+)$/)
    if (taskMatch && upper === 'GET') {
      return clone(taskDetail(findTask(taskMatch[1])))
    }
    const taskStatus = path.match(/^\/api\/oac\/tasks\/([^/]+)\/status$/)
    if (taskStatus && ['PATCH', 'POST'].includes(upper)) {
      return changeTaskStatus(taskStatus[1], body)
    }
    const taskComment = path.match(/^\/api\/oac\/tasks\/([^/]+)\/comments$/)
    if (taskComment && upper === 'POST') {
      return addComment(taskComment[1], body)
    }

    fail(`演示服务未实现的接口：${upper} ${path}`, 404)
  }

  return { handle, state }
}

export const mockTransport = createMockTransport()

export function resetMockState() {
  const fresh = createOacState()
  Object.keys(mockTransport.state).forEach(key => {
    delete mockTransport.state[key]
  })
  Object.assign(mockTransport.state, fresh)
}
