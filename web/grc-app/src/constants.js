// 丰麟云合同 · 合同全生命周期：权限点、导航、状态、动作与演示视角
// 权限点与 /api/grc/** 的鉴权口径一致，前端仅做入口隐藏与按钮禁用

export const GRC_PERMISSIONS = {
  READ: 'grc:read',
  CONTRACT_WRITE: 'grc:contract:write',
  CONTRACT_APPROVE: 'grc:contract:approve',
  CONTRACT_SIGN: 'grc:contract:sign',
  CONTRACT_ARCHIVE: 'grc:contract:archive'
}

export const NAV_GROUPS = [
  {
    key: 'operation',
    label: '合同运营',
    tabs: [
      { key: 'dashboard', label: '合同看板', icon: '看', permission: GRC_PERMISSIONS.READ },
      { key: 'contracts', label: '合同列表', icon: '约', permission: GRC_PERMISSIONS.READ },
      { key: 'reminders', label: '到期提醒', icon: '期', permission: GRC_PERMISSIONS.READ }
    ]
  },
  {
    key: 'library',
    label: '合同资产',
    tabs: [
      { key: 'templates', label: '模板与条款', icon: '模', permission: GRC_PERMISSIONS.READ },
      { key: 'parties', label: '相对方', icon: '方', permission: GRC_PERMISSIONS.READ }
    ]
  }
]

export const TABS = NAV_GROUPS.flatMap(group => group.tabs)

export const CONTRACT_TYPES = [
  { value: 'SALES', label: '销售合同', tone: 'info' },
  { value: 'PURCHASE', label: '采购合同', tone: 'copper' },
  { value: 'SERVICE', label: '服务合同', tone: 'ok' },
  { value: 'LEASE', label: '租赁合同', tone: 'warn' },
  { value: 'FRAMEWORK', label: '框架协议', tone: 'gray' },
  { value: 'NDA', label: '保密协议', tone: 'gray' }
]

export const CONTRACT_TYPE_MAP = CONTRACT_TYPES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const CONTRACT_TYPE_LABELS = CONTRACT_TYPES.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const CONTRACT_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_APPROVAL', label: '待审批', tone: 'warn' },
  { value: 'APPROVED', label: '待签署', tone: 'info' },
  { value: 'ACTIVE', label: '执行中', tone: 'ok' },
  { value: 'RENEWED', label: '已续签', tone: 'gray' },
  { value: 'EXPIRED', label: '已到期', tone: 'danger' },
  { value: 'TERMINATED', label: '已终止', tone: 'danger' },
  { value: 'ARCHIVED', label: '已归档', tone: 'gray' },
  { value: 'REJECTED', label: '已驳回', tone: 'danger' }
]

export const CONTRACT_STATUS_MAP = CONTRACT_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const CONTRACT_STATUS_LABELS = CONTRACT_STATUSES.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const CLAUSE_RISKS = [
  { value: 'LOW', label: '低风险', tone: 'ok' },
  { value: 'MEDIUM', label: '中风险', tone: 'warn' },
  { value: 'HIGH', label: '高风险', tone: 'danger' }
]

export const CLAUSE_RISK_MAP = CLAUSE_RISKS.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const PARTY_TYPES = [
  { value: 'CUSTOMER', label: '客户' },
  { value: 'SUPPLIER', label: '供应商' },
  { value: 'PARTNER', label: '合作伙伴' },
  { value: 'OTHER', label: '其他' }
]

export const PARTY_TYPE_LABELS = PARTY_TYPES.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const PARTY_STATUSES = [
  { value: 'ACTIVE', label: '合作中', tone: 'ok' },
  { value: 'WATCH', label: '重点关注', tone: 'warn' },
  { value: 'BLACKLIST', label: '黑名单', tone: 'danger' }
]

export const MILESTONE_STATUSES = [
  { value: 'PENDING', label: '待开始', tone: 'gray' },
  { value: 'IN_PROGRESS', label: '进行中', tone: 'warn' },
  { value: 'DONE', label: '已完成', tone: 'ok' },
  { value: 'OVERDUE', label: '已逾期', tone: 'danger' }
]

export const MILESTONE_STATUS_MAP = MILESTONE_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 业务动作：key 即后端 /api/grc/contracts/{id}/{action} 的动作名
export const CONTRACT_ACTIONS = [
  {
    key: 'submit',
    label: '提交审批',
    permission: GRC_PERMISSIONS.CONTRACT_WRITE,
    description: '将起草完成的合同提交审批流，进入法务与商务会签。'
  },
  {
    key: 'approve',
    label: '审批',
    permission: GRC_PERMISSIONS.CONTRACT_APPROVE,
    description: '审批合同条款、金额与相对方资质，通过或驳回并记录意见。'
  },
  {
    key: 'sign',
    label: '签署',
    permission: GRC_PERMISSIONS.CONTRACT_SIGN,
    description: '登记双方签署信息，签署完成后合同进入执行中。'
  },
  {
    key: 'change',
    label: '变更',
    permission: GRC_PERMISSIONS.CONTRACT_WRITE,
    description: '变更合同金额、到期日或补充条款，保留变更前后快照。'
  },
  {
    key: 'renew',
    label: '续签',
    permission: GRC_PERMISSIONS.CONTRACT_WRITE,
    description: '延长合同有效期并登记续签金额，自动写入续签记录。'
  },
  {
    key: 'terminate',
    label: '终止',
    permission: GRC_PERMISSIONS.CONTRACT_WRITE,
    description: '提前终止执行中的合同，需登记终止原因与生效日期。'
  },
  {
    key: 'archive',
    label: '归档',
    permission: GRC_PERMISSIONS.CONTRACT_ARCHIVE,
    description: '将已签署、履约中、已续签、已到期或已终止合同归档留存，归档后不可再办理业务。'
  }
]

export const ACTION_MAP = CONTRACT_ACTIONS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const TIMELINE_TYPE_LABELS = {
  CREATE: '起草',
  SUBMIT: '提交审批',
  APPROVE: '审批通过',
  REJECT: '审批驳回',
  SIGN: '签署完成',
  CHANGE: '合同变更',
  RENEW: '合同续签',
  TERMINATE: '合同终止',
  ARCHIVE: '合同归档',
  EXPIRED: '合同到期',
  REMINDER: '到期提醒'
}

// 演示视角：仅 mock 模式下可切换，真实模式完全由登录态权限点决定
export const PERSONAS = [
  {
    key: 'admin',
    label: '合同管理员',
    description: '合同全生命周期、审批、签署与归档全量权限',
    permissions: [
      GRC_PERMISSIONS.READ,
      GRC_PERMISSIONS.CONTRACT_WRITE,
      GRC_PERMISSIONS.CONTRACT_APPROVE,
      GRC_PERMISSIONS.CONTRACT_SIGN,
      GRC_PERMISSIONS.CONTRACT_ARCHIVE
    ]
  },
  {
    key: 'owner',
    label: '业务负责人',
    description: '起草、变更、续签与终止合同，不可审批、签署与归档',
    permissions: [GRC_PERMISSIONS.READ, GRC_PERMISSIONS.CONTRACT_WRITE]
  },
  {
    key: 'legal',
    label: '法务审批',
    description: '查看合同并提出审批意见，可签署用印，不可修改正文',
    permissions: [
      GRC_PERMISSIONS.READ,
      GRC_PERMISSIONS.CONTRACT_APPROVE,
      GRC_PERMISSIONS.CONTRACT_SIGN
    ]
  },
  {
    key: 'viewer',
    label: '只读查看',
    description: '仅可查看合同、模板条款、相对方与到期提醒',
    permissions: [GRC_PERMISSIONS.READ]
  }
]

export const PERSONA_MAP = PERSONAS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const DEFAULT_PAGE_SIZE = 10

export const REMINDER_WINDOWS = [
  { value: 30, label: '30 天内' },
  { value: 60, label: '60 天内' },
  { value: 90, label: '90 天内' }
]
