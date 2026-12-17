export const TODO_TYPES = [
  { value: 'ALL', label: '全部类型' },
  { value: 'EXPENSE_APPROVAL', label: '费用审批' },
  { value: 'SYSTEM_TASK', label: '系统待办' }
]

export const TODO_STATUSES = [
  { value: 'ALL', label: '全部状态' },
  { value: 'PENDING', label: '待处理' },
  { value: 'APPROVED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' }
]

export const TODO_PRIORITIES = [
  { value: 'ALL', label: '全部优先级' },
  { value: 'HIGH', label: '高' },
  { value: 'MEDIUM', label: '中' },
  { value: 'LOW', label: '低' }
]

export const MESSAGE_CATEGORIES = [
  { value: 'ALL', label: '全部消息' },
  { value: 'APPROVAL', label: '审批提醒' },
  { value: 'SYSTEM', label: '系统通知' },
  { value: 'ANNOUNCEMENT', label: '平台公告' },
  { value: 'SECURITY', label: '安全提醒' }
]

export const MESSAGE_FILTERS = [
  { value: 'ALL', label: '全部' },
  { value: 'UNREAD', label: '未读' }
]

export const TODO_STATUS_META = {
  PENDING: { label: '待处理', tone: 'warn' },
  APPROVED: { label: '已通过', tone: 'ok' },
  REJECTED: { label: '已驳回', tone: 'danger' }
}

export const TODO_PRIORITY_META = {
  HIGH: { label: '高优先级', tone: 'danger' },
  MEDIUM: { label: '中优先级', tone: 'warn' },
  LOW: { label: '低优先级', tone: 'gray' }
}

export const TODO_TYPE_LABELS = {
  EXPENSE_APPROVAL: '费用审批',
  SYSTEM_TASK: '系统待办'
}

export const MESSAGE_CATEGORY_LABELS = {
  APPROVAL: '审批提醒',
  SYSTEM: '系统通知',
  ANNOUNCEMENT: '平台公告',
  SECURITY: '安全提醒'
}

export function todoTypeLabel(type) {
  return TODO_TYPE_LABELS[type] || '系统待办'
}

export function messageCategoryLabel(category) {
  return MESSAGE_CATEGORY_LABELS[category] || '系统通知'
}

export function appInitial(app) {
  const name = (app?.brand || app?.name || '应用').replace('丰麟云', '')
  return name.charAt(0) || '应'
}

// 应用入口在工作台清单服务化之前由前端接管：
// 后端清单仍可能返回「丰麟云人力」「丰麟云财务」占位，这里统一为带业务域的全称并指向微应用路由
const APP_MANIFEST_OVERRIDES = {
  'fl-hcm': {
    name: '丰麟云人力·组织人事',
    description: '组织架构、编制、员工花名册、入转调离与通讯录',
    entryPath: '/apps/hcm'
  },
  'fl-fin': {
    name: '丰麟云财务·财务会计',
    description: '会计科目、凭证处理、期间关账与资产负债表/利润表/现金流量表',
    entryPath: '/apps/fin'
  }
}

export function normalizeAppManifest(app) {
  if (!app || app.subscription !== 'SUBSCRIBED') {
    return app
  }
  const override = APP_MANIFEST_OVERRIDES[app.appId]
  if (!override) {
    return app
  }
  return {
    ...app,
    ...override,
    availability: 'READY'
  }
}
