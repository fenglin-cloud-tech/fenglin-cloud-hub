// 丰麟云协同·协同办公：权限点、导航、状态与演示视角
// 权限点与 /api/oac/** 的鉴权口径一致，前端仅做入口隐藏、按钮禁用与只读提示

export const OAC_PERMISSIONS = {
  READ: 'oac:read',
  ANNOUNCEMENT_WRITE: 'oac:announcement:write',
  DOCUMENT_WRITE: 'oac:document:write',
  MEETING_WRITE: 'oac:meeting:write',
  TASK_WRITE: 'oac:task:write'
}

export const ALL_OAC_PERMISSIONS = Object.values(OAC_PERMISSIONS)

export const PERMISSION_LABELS = {
  [OAC_PERMISSIONS.READ]: '协同办公访问',
  [OAC_PERMISSIONS.ANNOUNCEMENT_WRITE]: '公告发布',
  [OAC_PERMISSIONS.DOCUMENT_WRITE]: '文档维护',
  [OAC_PERMISSIONS.MEETING_WRITE]: '会议预约',
  [OAC_PERMISSIONS.TASK_WRITE]: '任务协作'
}

export const NAV_GROUPS = [
  {
    key: 'desk',
    label: '协同工作台',
    tabs: [{ key: 'home', label: '协同首页', icon: '枢', permission: OAC_PERMISSIONS.READ }]
  },
  {
    key: 'info',
    label: '信息与知识',
    tabs: [
      { key: 'announcements', label: '公告中心', icon: '公', permission: OAC_PERMISSIONS.READ },
      { key: 'documents', label: '文档库', icon: '档', permission: OAC_PERMISSIONS.READ }
    ]
  },
  {
    key: 'time',
    label: '会议与日程',
    tabs: [
      { key: 'meetings', label: '会议室与预约', icon: '会', permission: OAC_PERMISSIONS.READ },
      { key: 'schedules', label: '日程', icon: '程', permission: OAC_PERMISSIONS.READ }
    ]
  },
  {
    key: 'work',
    label: '协作执行',
    tabs: [{ key: 'tasks', label: '任务', icon: '任', permission: OAC_PERMISSIONS.READ }]
  }
]

export const TABS = NAV_GROUPS.flatMap(group => group.tabs)
export const TAB_MAP = TABS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const PERSONAS = [
  {
    key: 'admin',
    label: '综合管理员视图',
    hint: '行政与协同管理员：公告、文档、会议与任务全部可写',
    permissions: ALL_OAC_PERMISSIONS
  },
  {
    key: 'manager',
    label: '部门负责人视图',
    hint: '部门负责人：可预约会议并推进团队任务，公告与文档只读',
    permissions: [OAC_PERMISSIONS.READ, OAC_PERMISSIONS.MEETING_WRITE, OAC_PERMISSIONS.TASK_WRITE]
  },
  {
    key: 'staff',
    label: '普通员工视图',
    hint: '普通员工：仅可查看公告、文档、会议与本人任务',
    permissions: [OAC_PERMISSIONS.READ]
  }
]

export const PERSONA_MAP = PERSONAS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const ANNOUNCEMENT_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PUBLISHED', label: '已发布', tone: 'ok' },
  { value: 'WITHDRAWN', label: '已撤回', tone: 'danger' }
]

export const ANNOUNCEMENT_STATUS_MAP = ANNOUNCEMENT_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 类别 code 与 /api/oac/announcement-categories 返回的 code 保持一致（客户端按 code 换 categoryId 提交）
export const ANNOUNCEMENT_CATEGORIES = [
  { value: 'ALL', label: '全部类别' },
  { value: 'NOTICE', label: '公司通知' },
  { value: 'POLICY', label: '制度流程' },
  { value: 'ACTIVITY', label: '活动公告' }
]

export const ANNOUNCEMENT_CATEGORY_LABELS = ANNOUNCEMENT_CATEGORIES
  .filter(item => item.value !== 'ALL')
  .reduce((result, item) => {
    result[item.value] = item.label
    return result
  }, {})

export const ANNOUNCEMENT_PRIORITIES = [
  { value: 'NORMAL', label: '普通', tone: 'gray' },
  { value: 'IMPORTANT', label: '重要', tone: 'warn' },
  { value: 'URGENT', label: '紧急', tone: 'danger' }
]

export const ANNOUNCEMENT_PRIORITY_MAP = ANNOUNCEMENT_PRIORITIES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 与契约 Visibility 枚举一致：PUBLIC / DEPARTMENT / PRIVATE
export const DOCUMENT_PERMISSIONS = [
  { value: 'PUBLIC', label: '全员可见', tone: 'ok', mark: '全' },
  { value: 'DEPARTMENT', label: '部门可见', tone: 'warn', mark: '部' },
  { value: 'PRIVATE', label: '仅自己可见', tone: 'gray', mark: '私' }
]

export const DOCUMENT_PERMISSION_MAP = DOCUMENT_PERMISSIONS.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const DOCUMENT_TYPES = [
  { value: 'DOC', label: '文档' },
  { value: 'SHEET', label: '表格' },
  { value: 'PDF', label: 'PDF' },
  { value: 'SLIDE', label: '演示' }
]

export const DOCUMENT_TYPE_LABELS = DOCUMENT_TYPES.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const MEETING_STATUSES = [
  { value: 'BOOKED', label: '已预约', tone: 'info' },
  { value: 'FINISHED', label: '已结束', tone: 'ok' },
  { value: 'CANCELLED', label: '已取消', tone: 'gray' }
]

export const MEETING_STATUS_MAP = MEETING_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const MEETING_ROOMS = [
  { id: 'room_yunshu', name: '云枢厅', capacity: 16, floor: '12F', equipment: '视频会议 · 双屏 · 白板' },
  { id: 'room_jianshan', name: '见山阁', capacity: 10, floor: '12F', equipment: '视频会议 · 投影' },
  { id: 'room_tingyu', name: '听雨轩', capacity: 6, floor: '11F', equipment: '白板 · 投屏' },
  { id: 'room_online', name: '线上会议室', capacity: 100, floor: '云会议', equipment: '云录制 · 实时字幕' }
]

// 参会人回执枚举与契约 attendanceStatus 一致：INVITED / ACCEPTED / DECLINED
export const RSVP_META = {
  INVITED: { label: '待回复', tone: 'warn' },
  ACCEPTED: { label: '已接受', tone: 'ok' },
  DECLINED: { label: '已拒绝', tone: 'gray' }
}

export const SCHEDULE_TYPES = [
  { value: 'MEETING', label: '会议', color: 'azure' },
  { value: 'FOCUS', label: '专注时间', color: 'indigo' },
  { value: 'REVIEW', label: '评审', color: 'vermilion' },
  { value: 'TRAVEL', label: '外出', color: 'brass' },
  { value: 'PERSONAL', label: '个人', color: 'green' }
]

export const SCHEDULE_TYPE_MAP = SCHEDULE_TYPES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 任务状态枚举与契约 TaskStatus 一致：TODO / IN_PROGRESS / REVIEW / DONE / CANCELLED
export const TASK_STATUSES = [
  { value: 'TODO', label: '待处理', tone: 'gray' },
  { value: 'IN_PROGRESS', label: '进行中', tone: 'info' },
  { value: 'REVIEW', label: '待验收', tone: 'warn' },
  { value: 'DONE', label: '已完成', tone: 'ok' },
  { value: 'CANCELLED', label: '已取消', tone: 'gray' }
]

export const TASK_STATUS_MAP = TASK_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const TASK_PRIORITIES = [
  { value: 'HIGH', label: '高', tone: 'danger' },
  { value: 'MEDIUM', label: '中', tone: 'warn' },
  { value: 'LOW', label: '低', tone: 'gray' }
]

export const TASK_PRIORITY_MAP = TASK_PRIORITIES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 任务状态机与后端一致：待处理 → 进行中 → 待验收 → 已完成；待验收可退回进行中，已完成/已取消为终态
export const TASK_ACTIONS = [
  { value: 'start', label: '开始处理', from: 'TODO', to: 'IN_PROGRESS' },
  { value: 'submit', label: '提交验收', from: 'IN_PROGRESS', to: 'REVIEW' },
  { value: 'reject', label: '退回处理', from: 'REVIEW', to: 'IN_PROGRESS' },
  { value: 'complete', label: '验收通过', from: 'REVIEW', to: 'DONE' }
]

export function taskActionsOf(status) {
  return TASK_ACTIONS.filter(item => item.from === status)
}

export const TODO_TYPES = {
  ANNOUNCEMENT: '公告确认',
  TASK: '任务',
  MEETING: '会议',
  DOCUMENT: '文档'
}
