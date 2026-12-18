// 财务会计应用常量：科目类型、借贷方向、凭证状态、报表配置
// 与 ecosystem/contracts/openapi/fin.yaml（后端维护）保持语义一致

export const FIN_PERMISSIONS = {
  READ: 'fin:read',
  ACCOUNT_WRITE: 'fin:account:write',
  VOUCHER_WRITE: 'fin:voucher:write',
  VOUCHER_REVIEW: 'fin:voucher:review',
  VOUCHER_POST: 'fin:voucher:post',
  PERIOD_CLOSE: 'fin:period:close',
  REPORT_READ: 'fin:report:read',
  AR_READ: 'fin:ar:read',
  AR_WRITE: 'fin:ar:write',
  AR_ISSUE: 'fin:ar:issue',
  AR_RECEIPT: 'fin:ar:receipt',
  AP_READ: 'fin:ap:read',
  AP_WRITE: 'fin:ap:write',
  AP_REGISTER: 'fin:ap:register',
  AP_PAYMENT: 'fin:ap:payment',
  BUDGET_READ: 'fin:budget:read',
  BUDGET_WRITE: 'fin:budget:write',
  BUDGET_APPROVE: 'fin:budget:approve',
  TAX_READ: 'fin:tax:read',
  TAX_WRITE: 'fin:tax:write',
  TAX_FILE: 'fin:tax:file'
}

export const ACCOUNT_CATEGORIES = [
  { value: 'ASSET', label: '资产', tone: 'info' },
  { value: 'LIABILITY', label: '负债', tone: 'warn' },
  { value: 'EQUITY', label: '所有者权益', tone: 'ok' },
  { value: 'COST', label: '成本', tone: 'gray' },
  { value: 'PROFIT_LOSS', label: '损益', tone: 'danger' }
]

export const ACCOUNT_CATEGORY_META = ACCOUNT_CATEGORIES.reduce((acc, item) => {
  acc[item.value] = item
  return acc
}, {})

export const BALANCE_DIRECTIONS = [
  { value: 'DEBIT', label: '借' },
  { value: 'CREDIT', label: '贷' }
]

export const AUXILIARY_TYPES = [
  { value: 'LEGAL_ENTITY', label: '法人主体' },
  { value: 'DEPARTMENT', label: '部门' },
  { value: 'COST_CENTER', label: '成本中心' },
  { value: 'PROJECT', label: '项目' }
]

export const AUXILIARY_LABELS = {
  ...AUXILIARY_TYPES.reduce((acc, item) => {
    acc[item.value] = item.label
    return acc
  }, {}),
  // 历史演示数据/旧接口使用过的核算维度，仅保留展示兼容
  CUSTOMER: '客户',
  SUPPLIER: '供应商',
  EMPLOYEE: '员工'
}

export const VOUCHER_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'SUBMITTED', label: '待审核', tone: 'warn' },
  { value: 'REVIEWED', label: '已审核', tone: 'info' },
  { value: 'POSTED', label: '已记账', tone: 'ok' },
  { value: 'REVERSED', label: '已红冲', tone: 'danger' }
]

export const VOUCHER_STATUS_META = VOUCHER_STATUSES.reduce((acc, item) => {
  acc[item.value] = item
  return acc
}, {})

export const PERIOD_STATUSES = [
  { value: 'OPEN', label: '已开账', tone: 'ok' },
  { value: 'CLOSED', label: '已关账', tone: 'gray' }
]

export const PERIOD_STATUS_META = PERIOD_STATUSES.reduce((acc, item) => {
  acc[item.value] = item
  return acc
}, {})

export const TABS = [
  { key: 'accounts', label: '科目表', permission: 'fin:read' },
  { key: 'vouchers', label: '凭证', permission: 'fin:read' },
  { key: 'ar', label: '应收与收入', permission: 'fin:ar:read' },
  { key: 'ap', label: '应付与结算', permission: 'fin:ap:read' },
  { key: 'budget', label: '全面预算', permission: 'fin:budget:read' },
  { key: 'tax', label: '税务与发票', permission: 'fin:tax:read' },
  { key: 'periods', label: '期间管理', permission: 'fin:read' },
  { key: 'reports', label: '财务报表', permission: 'fin:report:read' }
]

export const TAB_PERMISSION_LABELS = {
  'fin:ar:read': '查看应收与收入',
  'fin:ap:read': '查看应付与结算',
  'fin:budget:read': '查看全面预算',
  'fin:tax:read': '查看税务与发票',
  'fin:report:read': '查看财务报表'
}

export const REPORT_TABS = [
  { key: 'balance-sheet', label: '资产负债表' },
  { key: 'profit-loss', label: '利润表' },
  { key: 'cash-flow', label: '现金流量表' },
  { key: 'ledger', label: '科目余额表' },
  { key: 'journal', label: '明细账' }
]

export const VOUCHER_TYPES = ['记', '收', '付', '转']

// 演示视角：同一套界面按权限点收缩，用于验证隐藏/禁用策略
export const PERSONAS = [
  {
    key: 'chief',
    label: '财务主管',
    roles: ['FIN_MANAGER'],
    permissions: [
      'fin:read',
      'fin:account:write',
      'fin:voucher:write',
      'fin:voucher:review',
      'fin:voucher:post',
      'fin:period:close',
      'fin:report:read',
      'fin:ar:read',
      'fin:ar:write',
      'fin:ar:issue',
      'fin:ar:receipt',
      'fin:ap:read',
      'fin:ap:write',
      'fin:ap:register',
      'fin:ap:payment',
      'fin:budget:read',
      'fin:budget:write',
      'fin:budget:approve',
      'fin:tax:read',
      'fin:tax:write',
      'fin:tax:file'
    ],
    note: '全部财务会计权限；受三权分离约束，不能审核/记账本人制单的凭证，也不能审批本人编制的预算版本'
  },
  {
    key: 'maker',
    label: '制单会计',
    roles: ['FIN_ACCOUNTANT'],
    permissions: [
      'fin:read',
      'fin:account:write',
      'fin:voucher:write',
      'fin:report:read',
      'fin:ar:read',
      'fin:ar:write',
      'fin:ar:issue',
      'fin:ap:read',
      'fin:ap:write',
      'fin:ap:register',
      'fin:budget:read',
      'fin:budget:write',
      'fin:tax:read',
      'fin:tax:write',
      'fin:tax:file'
    ],
    note: '可维护科目、制单、开票与发票登记，可编制预算、维护税码，无收款/付款核销与预算审批权限'
  },
  {
    key: 'reviewer',
    label: '审核会计',
    roles: ['FIN_REVIEWER'],
    permissions: [
      'fin:read',
      'fin:voucher:review',
      'fin:report:read',
      'fin:ar:read',
      'fin:ap:read',
      'fin:budget:read',
      'fin:budget:approve',
      'fin:tax:read'
    ],
    note: '仅审核待审核凭证、审批预算版本并查看往来与税务，不可制单、编制预算或办理涉税业务'
  },
  {
    key: 'readonly',
    label: '只读查看',
    roles: ['FIN_VIEWER'],
    permissions: ['fin:read'],
    note: '仅可浏览科目与凭证，报表需 fin:report:read'
  }
]

export function accountCategoryMeta(category) {
  return ACCOUNT_CATEGORY_META[category] || { label: category || '未分类', tone: 'gray' }
}

export function voucherStatusMeta(status) {
  return VOUCHER_STATUS_META[status] || { label: status || '未知', tone: 'gray' }
}

export function periodStatusMeta(status) {
  return PERIOD_STATUS_META[status] || { label: status || '未知', tone: 'gray' }
}

export function directionLabel(direction) {
  return direction === 'CREDIT' ? '贷' : '借'
}

export function auxiliaryLabels(values = []) {
  return (values || []).map(item => AUXILIARY_LABELS[item] || item)
}

export function pageSizeText(total, page, size) {
  if (!total) {
    return '共 0 条'
  }
  const start = (page - 1) * size + 1
  const end = Math.min(total, page * size)
  return `第 ${start}-${end} 条 / 共 ${total} 条`
}
