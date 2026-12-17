// 丰麟云资产 · 固定资产：权限点、导航、状态与演示视角常量
// 权限点与后端 /api/eam/** 的鉴权口径保持一致，前端仅做入口隐藏与按钮禁用

export const EAM_PERMISSIONS = {
  READ: 'eam:read',
  ASSET_WRITE: 'eam:asset:write',
  ASSET_DISPOSE: 'eam:asset:dispose',
  DEPRECIATION_RUN: 'eam:depreciation:run',
  INVENTORY_WRITE: 'eam:inventory:write'
}

export const NAV_GROUPS = [
  {
    key: 'operation',
    label: '资产运营',
    tabs: [
      { key: 'overview', label: '资产总览', icon: '总', permission: EAM_PERMISSIONS.READ },
      { key: 'assets', label: '资产台账', icon: '账', permission: EAM_PERMISSIONS.READ },
      { key: 'inventory', label: '资产盘点', icon: '盘', permission: EAM_PERMISSIONS.READ }
    ]
  },
  {
    key: 'finance',
    label: '财务处理',
    tabs: [
      { key: 'depreciation', label: '折旧计提', icon: '折', permission: EAM_PERMISSIONS.READ }
    ]
  },
  {
    key: 'setting',
    label: '基础设置',
    tabs: [
      { key: 'master', label: '分类与地点', icon: '基', permission: EAM_PERMISSIONS.READ }
    ]
  }
]

export const TABS = NAV_GROUPS.flatMap(group => group.tabs)

export const ASSET_STATUSES = [
  { value: 'IN_USE', label: '使用中', tone: 'ok' },
  { value: 'IDLE', label: '闲置', tone: 'info' },
  { value: 'BORROWED', label: '借出', tone: 'warn' },
  { value: 'REPAIRING', label: '维修中', tone: 'warn' },
  { value: 'PENDING_SCRAP', label: '待报废', tone: 'danger' },
  { value: 'SCRAPPED', label: '已报废', tone: 'gray' }
]

export const ASSET_STATUS_MAP = ASSET_STATUSES.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

export const ASSET_STATUS_LABELS = ASSET_STATUSES.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const DEPRECIATION_METHODS = [
  { value: 'STRAIGHT_LINE', label: '年限平均法' },
  { value: 'SUM_OF_YEARS', label: '年数总和法' },
  { value: 'DOUBLE_DECLINING', label: '双倍余额递减法' },
  { value: 'NO_DEPRECIATION', label: '不计提折旧' }
]

export const DEPRECIATION_METHOD_LABELS = DEPRECIATION_METHODS.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const INVENTORY_STATUSES = [
  { value: 'DRAFT', label: '待开始', tone: 'gray' },
  { value: 'IN_PROGRESS', label: '盘点中', tone: 'warn' },
  { value: 'COMPLETED', label: '已完成', tone: 'ok' }
]

export const INVENTORY_TASK_RESULTS = [
  { value: 'PENDING', label: '待盘点', tone: 'gray' },
  { value: 'NORMAL', label: '账实相符', tone: 'ok' },
  { value: 'SURPLUS', label: '盘盈', tone: 'info' },
  { value: 'DEFICIT', label: '盘亏', tone: 'danger' },
  { value: 'LOCATION_MISMATCH', label: '位置不符', tone: 'warn' }
]

export const INVENTORY_RESULT_MAP = INVENTORY_TASK_RESULTS.reduce((result, item) => {
  result[item.value] = item
  return result
}, {})

// 业务动作：form 为弹窗形态，permission 决定入口是否渲染
export const ASSET_ACTIONS = [
  {
    key: 'requisition',
    label: '领用',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '登记使用人、使用部门与领用日期，资产由闲置转为使用中。'
  },
  {
    key: 'return',
    label: '退库',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '使用人归还资产至指定地点，资产转为闲置。'
  },
  {
    key: 'transfer',
    label: '调拨',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '跨部门或跨地点转移资产，保留完整变更轨迹。'
  },
  {
    key: 'borrow',
    label: '借用',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '临时借出资产并登记预计归还日期。'
  },
  {
    key: 'return-borrow',
    label: '归还',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '借用归还后资产恢复使用中或闲置状态。'
  },
  {
    key: 'repair',
    label: '维修',
    permission: EAM_PERMISSIONS.ASSET_WRITE,
    description: '登记维修原因、服务商与预计完成日期。'
  },
  {
    key: 'scrap',
    label: '报废',
    permission: EAM_PERMISSIONS.ASSET_DISPOSE,
    description: '资产处置需具备处置权限，提交后进入待报废状态。'
  }
]

export const ACTION_MAP = ASSET_ACTIONS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

// 演示视角：仅 mock 模式下可切换，真实模式完全由登录态权限点决定
export const PERSONAS = [
  {
    key: 'admin',
    label: '资产管理员',
    description: '台账、业务办理、折旧、盘点与基础设置全量权限',
    permissions: [
      EAM_PERMISSIONS.READ,
      EAM_PERMISSIONS.ASSET_WRITE,
      EAM_PERMISSIONS.ASSET_DISPOSE,
      EAM_PERMISSIONS.DEPRECIATION_RUN,
      EAM_PERMISSIONS.INVENTORY_WRITE
    ]
  },
  {
    key: 'clerk',
    label: '资产专员',
    description: '可办理领用、退库、调拨、借用与维修，不可报废与计提折旧',
    permissions: [EAM_PERMISSIONS.READ, EAM_PERMISSIONS.ASSET_WRITE]
  },
  {
    key: 'finance',
    label: '财务折旧',
    description: '查看台账并执行折旧计提，维护盘点差异',
    permissions: [
      EAM_PERMISSIONS.READ,
      EAM_PERMISSIONS.DEPRECIATION_RUN,
      EAM_PERMISSIONS.INVENTORY_WRITE
    ]
  },
  {
    key: 'viewer',
    label: '只读查看',
    description: '仅可查看台账、折旧与盘点结果',
    permissions: [EAM_PERMISSIONS.READ]
  }
]

export const PERSONA_MAP = PERSONAS.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const DEFAULT_PAGE_SIZE = 10
