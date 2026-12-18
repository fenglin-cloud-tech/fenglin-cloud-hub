// 丰麟云客户域 · 微应用常量：权限点、导航、状态字典与演示视角
// 权限点与 /api/crm/** 鉴权口径一致，前端仅做入口隐藏与按钮禁用，最终以后端判定为准

export const CRM_PERMISSIONS = {
  ACCOUNT_READ: 'crm:account:read',
  ACCOUNT_WRITE: 'crm:account:write',
  LEAD_READ: 'crm:lead:read',
  LEAD_WRITE: 'crm:lead:write',
  // 契约仅提供 crm:lead:write，线索转客户复用写权限
  LEAD_CONVERT: 'crm:lead:write',
  OPPORTUNITY_READ: 'crm:opportunity:read',
  OPPORTUNITY_WRITE: 'crm:opportunity:write',
  // 契约仅提供 crm:opportunity:write，赢/输判定复用写权限
  OPPORTUNITY_CLOSE: 'crm:opportunity:write',
  QUOTE_READ: 'crm:quote:read',
  QUOTE_WRITE: 'crm:quote:write',
  QUOTE_APPROVE: 'crm:quote:approve',
  CONTRACT_READ: 'crm:contract:read',
  CONTRACT_WRITE: 'crm:contract:write',
  // 契约仅提供 crm:contract:write，签署复用写权限
  CONTRACT_SIGN: 'crm:contract:write'
}

export const PERMISSION_LABELS = {
  'crm:account:read': '查看客户档案与 360',
  'crm:account:write': '维护客户、联系人与标签',
  'crm:lead:read': '查看线索池',
  'crm:lead:write': '维护线索与线索转客户',
  'crm:opportunity:read': '查看商机与预测',
  'crm:opportunity:write': '维护商机、阶段推进与赢输判定',
  'crm:quote:read': '查看报价单',
  'crm:quote:write': '创建报价与版本',
  'crm:quote:approve': '报价审批',
  'crm:contract:read': '查看销售合同',
  'crm:contract:write': '维护销售合同与签署'
}

// 顶层页签即工作台三个入口：客户 360 / 线索与商机 / 报价与销售合同
export const MODULES = [
  {
    key: 'account',
    label: '客户 360',
    icon: '客',
    permission: CRM_PERMISSIONS.ACCOUNT_READ,
    kicker: 'CUSTOMER 360',
    desc: '客户主数据、联系人与标签、活动时间线，以及商机 / 报价 / 合同 / 发票四域聚合快照。',
    tabs: [
      { key: 'list', label: '客户列表', permission: CRM_PERMISSIONS.ACCOUNT_READ },
      { key: 'timeline', label: '活动时间线', permission: CRM_PERMISSIONS.ACCOUNT_READ }
    ]
  },
  {
    key: 'lead',
    label: '线索与商机',
    icon: '线',
    permission: CRM_PERMISSIONS.LEAD_READ,
    kicker: 'LEAD TO CASH',
    desc: '线索培育与转客户、商机看板与阶段推进，金额、概率、加权预测、赢输原因与竞争对手。',
    tabs: [
      { key: 'leads', label: '线索池', permission: CRM_PERMISSIONS.LEAD_READ },
      { key: 'board', label: '商机看板', permission: CRM_PERMISSIONS.OPPORTUNITY_READ }
    ]
  },
  {
    key: 'quote',
    label: '报价与销售合同',
    icon: '价',
    permission: CRM_PERMISSIONS.QUOTE_READ,
    kicker: 'QUOTE TO CONTRACT',
    desc: '报价单多版本、行项目与折扣、审批流转与转销售合同；合同列表、详情与电子签署。',
    tabs: [
      { key: 'quotes', label: '报价单', permission: CRM_PERMISSIONS.QUOTE_READ },
      { key: 'contracts', label: '销售合同', permission: CRM_PERMISSIONS.CONTRACT_READ }
    ]
  }
]

export const MODULE_MAP = MODULES.reduce((result, item) => {
  result[item.key] = item
  return result
}, {})

export const ACCOUNT_STATUSES = [
  { value: 'ACTIVE', label: '合作中', tone: 'ok' },
  { value: 'POTENTIAL', label: '潜在客户', tone: 'info' },
  { value: 'INACTIVE', label: '已停用', tone: 'gray' },
  { value: 'CHURNED', label: '已流失', tone: 'danger' }
]

export const ACCOUNT_LEVELS = [
  { value: 'A', label: 'A · 战略客户', tone: 'ok' },
  { value: 'B', label: 'B · 重点客户', tone: 'copper' },
  { value: 'C', label: 'C · 一般客户', tone: 'info' },
  { value: 'D', label: 'D · 观察客户', tone: 'gray' }
]

export const INDUSTRIES = [
  { value: 'MANUFACTURE', label: '智能制造' },
  { value: 'IT', label: '信息技术' },
  { value: 'FINANCE', label: '金融保险' },
  { value: 'MEDICAL', label: '医疗健康' },
  { value: 'EDUCATION', label: '教育' },
  { value: 'ENERGY', label: '能源电力' },
  { value: 'RETAIL', label: '零售连锁' },
  { value: 'LOGISTICS', label: '物流运输' },
  { value: 'REAL_ESTATE', label: '建筑地产' },
  { value: 'GOVERNMENT', label: '政府公共' }
]

export const TIMELINE_TYPES = [
  { value: 'CALL', label: '电话沟通', tone: 'info' },
  { value: 'VISIT', label: '上门拜访', tone: 'copper' },
  { value: 'EMAIL', label: '邮件往来', tone: 'gray' },
  { value: 'MEETING', label: '客户拜访', tone: 'copper' },
  { value: 'NOTE', label: '内部备注', tone: 'gray' },
  { value: 'OPPORTUNITY', label: '商机进展', tone: 'warn' },
  { value: 'QUOTE', label: '报价流转', tone: 'warn' },
  { value: 'CONTRACT', label: '合同签署', tone: 'ok' },
  { value: 'INVOICE', label: '开票收款', tone: 'ok' }
]

// 契约 crm.yaml 活动类型仅允许 CALL/VISIT/EMAIL/MEETING/NOTE
export const ACTIVITY_TYPES = [
  { value: 'CALL', label: '电话沟通' },
  { value: 'VISIT', label: '上门拜访' },
  { value: 'EMAIL', label: '邮件往来' },
  { value: 'MEETING', label: '会议沟通' },
  { value: 'NOTE', label: '内部备注' }
]

export const LEAD_STATUSES = [
  { value: 'NEW', label: '新线索', tone: 'info' },
  { value: 'CONTACTED', label: '已联系', tone: 'warn' },
  { value: 'QUALIFIED', label: '已确认', tone: 'copper' },
  { value: 'CONVERTED', label: '已转客户', tone: 'ok' },
  { value: 'LOST', label: '已失效', tone: 'danger' }
]

export const LEAD_SOURCES = [
  { value: 'WEB', label: '官网表单' },
  { value: 'EXHIBITION', label: '行业展会' },
  { value: 'REFERRAL', label: '客户转介绍' },
  { value: 'OUTBOUND', label: '主动拓展' },
  { value: 'AD', label: '广告投放' },
  { value: 'PARTNER', label: '渠道伙伴' },
  { value: 'PHONE', label: '电话来源' },
  { value: 'OTHER', label: '其他来源' }
]

export const OPPORTUNITY_STAGES = [
  { value: 'QUALIFY', label: '需求确认', tone: 'info', probability: 20 },
  { value: 'PROPOSAL', label: '方案报价', tone: 'copper', probability: 45 },
  { value: 'NEGOTIATION', label: '商务谈判', tone: 'warn', probability: 70 },
  { value: 'WON', label: '赢单', tone: 'ok', probability: 100 },
  { value: 'LOST', label: '输单', tone: 'danger', probability: 0 }
]

export const OPEN_STAGES = ['QUALIFY', 'PROPOSAL', 'NEGOTIATION']

export const WIN_REASONS = [
  { value: 'SOLUTION', label: '方案匹配度' },
  { value: 'PRICE', label: '价格优势' },
  { value: 'RELATIONSHIP', label: '客户关系' },
  { value: 'SERVICE', label: '交付与服务' },
  { value: 'BRAND', label: '品牌与案例' }
]

export const LOSS_REASONS = [
  { value: 'PRICE', label: '价格偏高' },
  { value: 'FEATURE', label: '功能缺失' },
  { value: 'COMPETITION', label: '竞争对手介入' },
  { value: 'TIMING', label: '项目时机' },
  { value: 'BUDGET', label: '预算取消' },
  { value: 'RELATIONSHIP', label: '客户关系' }
]

export const COMPETITOR_THREATS = [
  { value: 'HIGH', label: '高威胁', tone: 'danger' },
  { value: 'MEDIUM', label: '中威胁', tone: 'warn' },
  { value: 'LOW', label: '低威胁', tone: 'gray' }
]

export const QUOTE_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_APPROVAL', label: '待审批', tone: 'warn' },
  { value: 'APPROVED', label: '已批准', tone: 'ok' },
  { value: 'REJECTED', label: '已驳回', tone: 'danger' },
  { value: 'CONVERTED', label: '已转合同', tone: 'info' }
]

export const CONTRACT_STATUSES = [
  { value: 'DRAFT', label: '草稿', tone: 'gray' },
  { value: 'PENDING_SIGN', label: '待签署', tone: 'warn' },
  { value: 'SIGNED', label: '已签署', tone: 'ok' },
  { value: 'ACTIVE', label: '履约中', tone: 'info' },
  { value: 'CLOSED', label: '已关闭', tone: 'gray' }
]

export const INVOICE_STATUSES = [
  { value: 'ISSUED', label: '已开票', tone: 'info' },
  { value: 'PAID', label: '已收款', tone: 'ok' },
  { value: 'OVERDUE', label: '逾期未收', tone: 'danger' }
]

export const PAYMENT_TERMS = [
  { value: 'NET_30', label: '月结 30 天' },
  { value: 'NET_60', label: '月结 60 天' },
  { value: 'NET_90', label: '月结 90 天' },
  { value: 'PREPAID', label: '预付全款' },
  { value: 'MILESTONE', label: '按里程碑分期' }
]

export const TAX_RATES = [0.13, 0.09, 0.06, 0.03]

export function metaOf(list, value) {
  return list.find(item => item.value === value) || { label: value || '—', tone: 'gray' }
}

// 演示视角：仅 mock 模式下可切换，真实模式完全由登录态权限点决定
export const PERSONAS = [
  {
    key: 'director',
    label: '客户总监',
    description: '客户、线索、商机、报价与合同全量权限，可审批报价与签署合同',
    permissions: Object.values(CRM_PERMISSIONS)
  },
  {
    key: 'sales',
    label: '销售代表',
    description: '维护客户与线索、推进商机、创建报价；不可审批报价、不可签署合同',
    permissions: [
      CRM_PERMISSIONS.ACCOUNT_READ,
      CRM_PERMISSIONS.ACCOUNT_WRITE,
      CRM_PERMISSIONS.LEAD_READ,
      CRM_PERMISSIONS.LEAD_WRITE,
      CRM_PERMISSIONS.LEAD_CONVERT,
      CRM_PERMISSIONS.OPPORTUNITY_READ,
      CRM_PERMISSIONS.OPPORTUNITY_WRITE,
      CRM_PERMISSIONS.OPPORTUNITY_CLOSE,
      CRM_PERMISSIONS.QUOTE_READ,
      CRM_PERMISSIONS.QUOTE_WRITE,
      CRM_PERMISSIONS.CONTRACT_READ
    ]
  },
  {
    key: 'salesops',
    label: '销售运营',
    description: '查看客户与线索、商机预测、审批报价并维护合同，不可修改客户档案与商机金额',
    permissions: [
      CRM_PERMISSIONS.ACCOUNT_READ,
      CRM_PERMISSIONS.LEAD_READ,
      CRM_PERMISSIONS.OPPORTUNITY_READ,
      CRM_PERMISSIONS.OPPORTUNITY_CLOSE,
      CRM_PERMISSIONS.QUOTE_READ,
      CRM_PERMISSIONS.QUOTE_APPROVE,
      CRM_PERMISSIONS.CONTRACT_READ,
      CRM_PERMISSIONS.CONTRACT_WRITE,
      CRM_PERMISSIONS.CONTRACT_SIGN
    ]
  },
  {
    key: 'viewer',
    label: '只读查看',
    description: '仅可浏览客户、线索、商机、报价与合同，所有写操作隐藏或禁用',
    permissions: [
      CRM_PERMISSIONS.ACCOUNT_READ,
      CRM_PERMISSIONS.LEAD_READ,
      CRM_PERMISSIONS.OPPORTUNITY_READ,
      CRM_PERMISSIONS.QUOTE_READ,
      CRM_PERMISSIONS.CONTRACT_READ
    ]
  }
]

export const DEFAULT_PAGE_SIZE = 10
export const PAGE_SIZES = [10, 20, 50]
