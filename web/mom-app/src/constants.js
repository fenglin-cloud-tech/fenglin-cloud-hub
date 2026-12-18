// 丰麟云制造域 · 微应用常量：权限点、导航、状态字典与演示视角
// 权限点与后端 /api/mom/** 鉴权口径一致，前端仅做入口隐藏与按钮禁用，最终以后端判定为准

export const MOM_PERMISSIONS = {
  BOM_READ: 'mom:bom:read',
  BOM_WRITE: 'mom:bom:write',
  BOM_RELEASE: 'mom:bom:release',
  PLAN_READ: 'mom:plan:read',
  PLAN_WRITE: 'mom:plan:write',
  PLAN_RUN: 'mom:plan:run'
}

export const PERMISSION_LABELS = {
  'mom:bom:read': '查看 BOM、工艺路线与 ECN',
  'mom:bom:write': '维护 BOM、替代料与发起 ECN',
  'mom:bom:release': '发布 BOM / 工艺路线版本与 ECN 审批',
  'mom:plan:read': '查看 MPS、MRP、产能、APS 与工单',
  'mom:plan:write': '维护 MPS 主计划与工单下达',
  'mom:plan:run': '执行 MRP 运算与 APS 重新排程'
}

// 顶层页签对应工作台两个入口：工艺与 BOM / 生产计划与排程
export const MODULES = [
  {
    key: 'bom',
    label: '工艺与 BOM',
    icon: '工',
    permission: MOM_PERMISSIONS.BOM_READ,
    kicker: 'MOM-05 · PROCESS & BOM',
    desc: 'BOM 清单与多级结构、版本与生效状态、替代料与用量损耗、工艺路线与工序参数、ECN 变更发起与审批。',
    tabs: [
      { key: 'boms', label: 'BOM 清单', permission: MOM_PERMISSIONS.BOM_READ },
      { key: 'tree', label: '多级结构', permission: MOM_PERMISSIONS.BOM_READ },
      { key: 'routing', label: '工艺路线', permission: MOM_PERMISSIONS.BOM_READ },
      { key: 'ecn', label: 'ECN 变更', permission: MOM_PERMISSIONS.BOM_READ }
    ]
  },
  {
    key: 'planning',
    label: '生产计划与排程',
    icon: '产',
    permission: MOM_PERMISSIONS.PLAN_READ,
    kicker: 'MOM-01 · PLANNING & SCHEDULING',
    desc: 'MPS 主计划维护、MRP 运算参数与毛/净需求、计划订单、产能负荷、APS 排程甘特与工单下达。',
    tabs: [
      { key: 'mps', label: 'MPS 主计划', permission: MOM_PERMISSIONS.PLAN_READ },
      { key: 'mrp', label: 'MRP 运算', permission: MOM_PERMISSIONS.PLAN_READ },
      { key: 'capacity', label: '产能负荷', permission: MOM_PERMISSIONS.PLAN_READ },
      { key: 'aps', label: 'APS 排程', permission: MOM_PERMISSIONS.PLAN_READ },
      { key: 'orders', label: '工单下达', permission: MOM_PERMISSIONS.PLAN_READ }
    ]
  }
]

export const MODULE_MAP = MODULES.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const BOM_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'RELEASED', label: '已发布', tone: 'ok' },
  { value: 'INACTIVE', label: '已停用', tone: 'danger' }
]

export const ROUTE_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'RELEASED', label: '已发布', tone: 'ok' },
  { value: 'INACTIVE', label: '已停用', tone: 'danger' }
]

export const ECN_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING', label: '待审批', tone: 'warn' },
  { value: 'APPROVED', label: '已通过', tone: 'ok' },
  { value: 'EFFECTIVE', label: '已生效', tone: 'ok' },
  { value: 'REJECTED', label: '已驳回', tone: 'danger' }
]

export const ECN_TYPES = [
  { value: 'BOM', label: 'BOM 变更' },
  { value: 'ROUTING', label: '工艺路线变更' }
]

export const MPS_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'CONFIRMED', label: '已确认', tone: 'ok' },
  { value: 'CLOSED', label: '已关闭', tone: 'danger' }
]

export const PRIORITIES = [
  { value: 'HIGH', label: '高', tone: 'danger' },
  { value: 'MEDIUM', label: '中', tone: 'warn' },
  { value: 'LOW', label: '低', tone: 'gray' }
]

export const LOT_POLICIES = [
  { value: 'LOT_FOR_LOT', label: '逐批（L4L）' },
  { value: 'FIXED', label: '固定批量' },
  { value: 'WEEKLY', label: '周批量' }
]

export const MRP_ORDER_TYPES = [
  { value: 'MAKE', label: '自制', tone: 'info' },
  { value: 'BUY', label: '采购', tone: 'warn' }
]

export const WORK_ORDER_STATUSES = [
  { value: 'PLANNED', label: '计划', tone: 'gray' },
  { value: 'RELEASED', label: '已下达', tone: 'info' },
  { value: 'IN_PROGRESS', label: '生产中', tone: 'warn' },
  { value: 'DONE', label: '已完工', tone: 'ok' }
]

// 制造域演示视角：mock 模式可切换，真实模式以工作台透传权限为准
export const PERSONAS = [
  {
    key: 'manager',
    label: '制造运营经理',
    description: '工艺与计划全权限',
    permissions: [
      MOM_PERMISSIONS.BOM_READ,
      MOM_PERMISSIONS.BOM_WRITE,
      MOM_PERMISSIONS.BOM_RELEASE,
      MOM_PERMISSIONS.PLAN_READ,
      MOM_PERMISSIONS.PLAN_WRITE,
      MOM_PERMISSIONS.PLAN_RUN
    ]
  },
  {
    key: 'engineer',
    label: '工艺工程师',
    description: 'BOM 与工艺全权限，计划只读',
    permissions: [
      MOM_PERMISSIONS.BOM_READ,
      MOM_PERMISSIONS.BOM_WRITE,
      MOM_PERMISSIONS.BOM_RELEASE,
      MOM_PERMISSIONS.PLAN_READ
    ]
  },
  {
    key: 'planner',
    label: '生产计划员',
    description: '计划与排程全权限，BOM 只读',
    permissions: [
      MOM_PERMISSIONS.BOM_READ,
      MOM_PERMISSIONS.PLAN_READ,
      MOM_PERMISSIONS.PLAN_WRITE,
      MOM_PERMISSIONS.PLAN_RUN
    ]
  },
  {
    key: 'viewer',
    label: '只读访客',
    description: '仅查看，所有维护与审批入口隐藏或禁用',
    permissions: [MOM_PERMISSIONS.BOM_READ, MOM_PERMISSIONS.PLAN_READ]
  },
  {
    key: 'denied',
    label: '无制造域权限',
    description: '无 mom:* 权限，微应用展示无权限说明',
    permissions: []
  }
]

export function metaOf(list, value) {
  return list.find(item => item.value === value) || { value, label: value || '—', tone: 'gray' }
}

export const WORK_CENTER_LABELS = {
  'WC-SMT-01': 'SMT 贴片一线',
  'WC-WAVE-01': '波峰焊线',
  'WC-ASM-02': '总装二线',
  'WC-TEST-01': '老化测试间',
  'WC-PACK-01': '包装线',
  'WC-CNC-01': '精密加工中心'
}
