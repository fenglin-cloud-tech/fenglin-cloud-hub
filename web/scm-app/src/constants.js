// 丰麟云供应链 · 微应用常量：权限点、模块导航、状态字典与演示视角
// 权限点与 /api/scm/** 鉴权口径一致，前端仅做入口隐藏与按钮禁用

export const SCM_PERMISSIONS = {
  SUPPLIER_READ: 'scm:supplier:read',
  SUPPLIER_WRITE: 'scm:supplier:write',
  // 准入审核、冻结/黑名单共用后端 scm:supplier:approve
  SUPPLIER_REVIEW: 'scm:supplier:approve',
  SUPPLIER_EVALUATE: 'scm:supplier:write',
  SUPPLIER_BLOCK: 'scm:supplier:approve',
  PURCHASE_READ: 'scm:purchase:read',
  PURCHASE_WRITE: 'scm:purchase:write',
  PURCHASE_APPROVE: 'scm:purchase:approve',
  // 收货/退货建单走 purchase:write，确认入库走 purchase:approve
  PURCHASE_RECEIVE: 'scm:purchase:write',
  PURCHASE_PRICE: 'scm:purchase:read',
  INVENTORY_READ: 'scm:inventory:read',
  INVENTORY_WRITE: 'scm:inventory:write',
  INVENTORY_TRANSFER: 'scm:inventory:write',
  INVENTORY_COUNT: 'scm:inventory:adjust',
  INVENTORY_RESERVE: 'scm:inventory:write'
}

export const PERMISSION_LABELS = {
  'scm:supplier:read': '查看供应商',
  'scm:supplier:write': '维护供应商档案',
  'scm:supplier:approve': '供应商准入审核与冻结/黑名单',
  'scm:purchase:read': '查看采购业务',
  'scm:purchase:write': '维护请购与采购订单',
  'scm:purchase:approve': '采购审批',
  'scm:inventory:read': '查看库存仓储',
  'scm:inventory:write': '出入库、调拨与物料维护',
  'scm:inventory:adjust': '库存盘点差异调整'
}

// 顶层页签即需求中的三个工作台入口，子页签承载具体业务场景
export const MODULES = [
  {
    key: 'supplier',
    label: '供应商管理',
    icon: '供',
    permission: SCM_PERMISSIONS.SUPPLIER_READ,
    kicker: 'SUPPLIER GOVERNANCE',
    desc: '供应商准入、分类分级、联系人银行、资质附件元数据、冻结黑名单与绩效评估评分评级。',
    tabs: [
      { key: 'list', label: '供应商档案', permission: SCM_PERMISSIONS.SUPPLIER_READ },
      { key: 'review', label: '准入审核', permission: SCM_PERMISSIONS.SUPPLIER_REVIEW },
      { key: 'performance', label: '绩效评估', permission: SCM_PERMISSIONS.SUPPLIER_EVALUATE }
    ]
  },
  {
    key: 'purchase',
    label: '采购管理',
    icon: '采',
    permission: SCM_PERMISSIONS.PURCHASE_READ,
    kicker: 'SOURCE TO PAY',
    desc: '请购单、询价比价、采购订单、审批、收货退货与价格库历史价，串联完整采购链路。',
    tabs: [
      { key: 'requisitions', label: '请购单', permission: SCM_PERMISSIONS.PURCHASE_READ },
      { key: 'rfq', label: '询价比价', permission: SCM_PERMISSIONS.PURCHASE_READ },
      { key: 'orders', label: '采购订单', permission: SCM_PERMISSIONS.PURCHASE_READ },
      { key: 'receipts', label: '收货与退货', permission: SCM_PERMISSIONS.PURCHASE_READ },
      { key: 'prices', label: '价格库', permission: SCM_PERMISSIONS.PURCHASE_PRICE }
    ]
  },
  {
    key: 'inventory',
    label: '库存与仓储',
    icon: '仓',
    permission: SCM_PERMISSIONS.INVENTORY_READ,
    kicker: 'WAREHOUSE CONTROL',
    desc: '仓库库位、物料档案、出入库调拨盘点、预留、安全库存预警与移动加权平均成本。',
    tabs: [
      { key: 'warehouses', label: '仓库与库位', permission: SCM_PERMISSIONS.INVENTORY_READ },
      { key: 'materials', label: '物料档案', permission: SCM_PERMISSIONS.INVENTORY_READ },
      { key: 'movements', label: '出入库与调拨', permission: SCM_PERMISSIONS.INVENTORY_READ },
      { key: 'stocktakes', label: '盘点', permission: SCM_PERMISSIONS.INVENTORY_READ },
      { key: 'reservations', label: '预留与预警', permission: SCM_PERMISSIONS.INVENTORY_READ }
    ]
  }
]

export const MODULE_MAP = MODULES.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const SUPPLIER_CATEGORIES = [
  { value: 'RAW', label: '原材料', tone: 'info' },
  { value: 'ELECTRONIC', label: '电子元件', tone: 'copper' },
  { value: 'MACHINING', label: '机加工件', tone: 'warn' },
  { value: 'PACKAGE', label: '包装耗材', tone: 'info' },
  { value: 'LOGISTICS', label: '物流服务', tone: 'ok' },
  { value: 'SERVICE', label: '服务外包', tone: 'gray' },
  { value: 'OFFICE', label: '办公物资', tone: 'gray' }
]

export const SUPPLIER_GRADES = [
  { value: 'A_PLUS', label: 'A+ 优秀', tone: 'ok' },
  { value: 'A', label: 'A 级 · 战略', tone: 'ok' },
  { value: 'B', label: 'B 级 · 优选', tone: 'info' },
  { value: 'C', label: 'C 级 · 合格', tone: 'warn' },
  { value: 'D', label: 'D 级 · 观察', tone: 'danger' }
]

export const SUPPLIER_LEVELS = [
  { value: 'STRATEGIC', label: '战略供应商' },
  { value: 'KEY', label: '重点供应商' },
  { value: 'GENERAL', label: '一般供应商' },
  { value: 'TEMPORARY', label: '临时供应商' }
]

export const SUPPLIER_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_REVIEW', label: '待准入审核', tone: 'warn' },
  { value: 'ACTIVE', label: '合格在册', tone: 'ok' },
  { value: 'FROZEN', label: '已冻结', tone: 'info' },
  { value: 'BLACKLIST', label: '黑名单', tone: 'danger' },
  { value: 'REJECTED', label: '准入驳回', tone: 'danger' }
]

export const EVALUATION_LEVELS = [
  { value: 'A_PLUS', label: 'A+ 级 · 优秀', tone: 'ok' },
  { value: 'A', label: 'A 级 · 优秀', tone: 'ok' },
  { value: 'B', label: 'B 级 · 良好', tone: 'info' },
  { value: 'C', label: 'C 级 · 合格', tone: 'warn' },
  { value: 'D', label: 'D 级 · 不合格', tone: 'danger' }
]

export const EVALUATION_DIMENSIONS = [
  { key: 'delivery', label: '交付', weight: 0.3 },
  { key: 'quality', label: '质量', weight: 0.3 },
  { key: 'price', label: '价格', weight: 0.2 },
  { key: 'service', label: '服务', weight: 0.2 }
]

export const REQUISITION_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_APPROVAL', label: '待审批', tone: 'warn' },
  { value: 'APPROVED', label: '已批准', tone: 'ok' },
  { value: 'REJECTED', label: '已驳回', tone: 'danger' },
  { value: 'CONVERTED', label: '已转订单', tone: 'info' },
  { value: 'CLOSED', label: '已关闭', tone: 'gray' }
]

export const RFQ_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'OPEN', label: '询价中', tone: 'warn' },
  { value: 'COMPARING', label: '比价中', tone: 'info' },
  { value: 'AWARDED', label: '已定标', tone: 'ok' },
  { value: 'CLOSED', label: '已关闭', tone: 'gray' }
]

export const ORDER_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_APPROVAL', label: '待审批', tone: 'warn' },
  { value: 'APPROVED', label: '已批准', tone: 'info' },
  { value: 'PARTIAL_RECEIVED', label: '部分收货', tone: 'copper' },
  { value: 'RECEIVED', label: '已收货', tone: 'ok' },
  { value: 'CLOSED', label: '已关闭', tone: 'gray' },
  { value: 'REJECTED', label: '已驳回', tone: 'danger' },
  { value: 'CANCELLED', label: '已取消', tone: 'danger' }
]

export const RECEIPT_TYPES = [
  { value: 'RECEIPT', label: '收货', tone: 'ok' },
  { value: 'RETURN', label: '退货', tone: 'danger' }
]

export const MOVEMENT_TYPES = [
  { value: 'INBOUND', label: '入库', tone: 'ok' },
  { value: 'OUTBOUND', label: '出库', tone: 'warn' },
  { value: 'TRANSFER', label: '调拨', tone: 'info' },
  { value: 'ADJUST', label: '盘盈亏调整', tone: 'copper' }
]

export const STOCKTAKE_STATUSES = [
  { value: 'DRAFT', label: '待盘点', tone: 'gray' },
  { value: 'COUNTING', label: '盘点中', tone: 'warn' },
  { value: 'DIFFERENCE', label: '有差异', tone: 'danger' },
  { value: 'CLOSED', label: '已关闭', tone: 'ok' }
]

export const RESERVATION_STATUSES = [
  { value: 'ACTIVE', label: '占用中', tone: 'warn' },
  { value: 'FULFILLED', label: '已履行', tone: 'ok' },
  { value: 'RELEASED', label: '已释放', tone: 'gray' }
]

export const WAREHOUSE_TYPES = [
  { value: 'RAW', label: '原料仓' },
  { value: 'FINISHED', label: '成品仓' },
  { value: 'SPARE', label: '备件仓' },
  { value: 'TRANSIT', label: '周转仓' }
]

export const MATERIAL_CATEGORIES = [
  { value: 'RAW', label: '原材料' },
  { value: 'PART', label: '零部件' },
  { value: 'PACKAGE', label: '包装材料' },
  { value: 'CONSUMABLE', label: '低值易耗' }
]

export const ABC_CLASSES = [
  { value: 'A', label: 'A 类' },
  { value: 'B', label: 'B 类' },
  { value: 'C', label: 'C 类' }
]

export const PAYMENT_TERMS = [
  { value: 'NET_30', label: '月结 30 天' },
  { value: 'NET_60', label: '月结 60 天' },
  { value: 'NET_90', label: '月结 90 天' },
  { value: 'PREPAID', label: '预付' },
  { value: 'COD', label: '货到付款' }
]

export function metaOf(list, value) {
  return list.find(item => item.value === value) || { label: value || '—', tone: 'gray' }
}

// 演示视角：仅 mock 模式下可切换，真实模式完全由登录态权限点决定
export const PERSONAS = [
  {
    key: 'manager',
    label: '供应链经理',
    description: '供应商、采购、库存仓储全量权限，可审核准入与采购审批',
    permissions: Object.values(SCM_PERMISSIONS)
  },
  {
    key: 'buyer',
    label: '采购专员',
    description: '维护供应商档案与采购单据、收货与价格库，不可准入审核与采购审批',
    permissions: [
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.SUPPLIER_WRITE,
      SCM_PERMISSIONS.SUPPLIER_EVALUATE,
      SCM_PERMISSIONS.PURCHASE_READ,
      SCM_PERMISSIONS.PURCHASE_WRITE,
      SCM_PERMISSIONS.PURCHASE_RECEIVE,
      SCM_PERMISSIONS.PURCHASE_PRICE,
      SCM_PERMISSIONS.INVENTORY_READ
    ]
  },
  {
    key: 'warehouse',
    label: '仓管员',
    description: '出入库、调拨、盘点与预留，查看采购订单与价格库，不可审批或维护供应商',
    permissions: [
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.PURCHASE_READ,
      SCM_PERMISSIONS.PURCHASE_RECEIVE,
      SCM_PERMISSIONS.PURCHASE_PRICE,
      SCM_PERMISSIONS.INVENTORY_READ,
      SCM_PERMISSIONS.INVENTORY_WRITE,
      SCM_PERMISSIONS.INVENTORY_TRANSFER,
      SCM_PERMISSIONS.INVENTORY_COUNT,
      SCM_PERMISSIONS.INVENTORY_RESERVE
    ]
  },
  {
    key: 'viewer',
    label: '只读查看',
    description: '仅可浏览供应商、采购与库存数据，所有写操作隐藏或禁用',
    permissions: [
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.PURCHASE_READ,
      SCM_PERMISSIONS.INVENTORY_READ
    ]
  }
]

export const DEFAULT_PAGE_SIZE = 10
export const PAGE_SIZES = [10, 20, 50]
