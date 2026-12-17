// 丰麟云合同 · 合同全生命周期演示数据
// 合同日期按当前日期动态偏移，保证看板、到期提醒与履约里程碑始终处于可演示状态
import { addDays, today } from '../format'

const BASE = today()

function at(date, time = '09:30:00') {
  return `${date}T${time}`
}

function shift(days, time) {
  return at(addDays(BASE, days), time)
}

const PARTY_SEED = [
  {
    id: 'cp_001',
    code: 'CP-0001',
    name: '华东智造股份有限公司',
    shortName: '华东智造',
    type: 'CUSTOMER',
    creditCode: '91310000MA1FL8X23K',
    contact: '王海峰',
    phone: '021-6888 3201',
    email: 'wanghaifeng@hdzz.com',
    address: '上海市浦东新区金桥路 1688 号',
    status: 'ACTIVE',
    level: 'A',
    contractCount: 4,
    totalAmount: 12860000,
    lastContractAt: addDays(BASE, -12),
    remark: '战略客户，年度框架内滚动下单，回款记录良好。'
  },
  {
    id: 'cp_002',
    code: 'CP-0002',
    name: '云启数科（杭州）有限公司',
    shortName: '云启数科',
    type: 'SUPPLIER',
    creditCode: '91330106MA2B7K9L4C',
    contact: '林晓峰',
    phone: '0571-8899 6210',
    email: 'linxf@yunqi-tech.com',
    address: '杭州市西湖区文三路 478 号',
    status: 'ACTIVE',
    level: 'A',
    contractCount: 3,
    totalAmount: 6480000,
    lastContractAt: addDays(BASE, -40),
    remark: '云平台与数据中台核心服务商，SLA 达成率 99.95%。'
  },
  {
    id: 'cp_003',
    code: 'CP-0003',
    name: '宁波精工机械有限公司',
    shortName: '宁波精工',
    type: 'SUPPLIER',
    creditCode: '91330201MA2GQ6Y18X',
    contact: '陈国栋',
    phone: '0574-8766 1108',
    email: 'chengd@nbjg.com.cn',
    address: '宁波市北仑区大港工业城 12 号',
    status: 'WATCH',
    level: 'B',
    contractCount: 5,
    totalAmount: 9360000,
    lastContractAt: addDays(BASE, -65),
    remark: '交付周期波动较大，近两批次存在延期，重点关注履约进度。'
  },
  {
    id: 'cp_004',
    code: 'CP-0004',
    name: '恒远物流集团有限公司',
    shortName: '恒远物流',
    type: 'PARTNER',
    creditCode: '91440300MA5F8R2N6T',
    contact: '周立新',
    phone: '0755-2668 9921',
    email: 'zhoulx@hengyuan-logistics.com',
    address: '深圳市南山区物流园三号路 9 号',
    status: 'ACTIVE',
    level: 'A',
    contractCount: 2,
    totalAmount: 5400000,
    lastContractAt: addDays(BASE, -90),
    remark: '全国干线运输合作方，旺季运力保障需提前 15 天确认。'
  },
  {
    id: 'cp_005',
    code: 'CP-0005',
    name: '汇通置业有限公司',
    shortName: '汇通置业',
    type: 'SUPPLIER',
    creditCode: '91310115MA1K4B7P0H',
    contact: '赵敏',
    phone: '021-5208 7733',
    email: 'zhaomin@huitong-re.com',
    address: '上海市徐汇区漕溪北路 88 号',
    status: 'ACTIVE',
    level: 'B',
    contractCount: 2,
    totalAmount: 960000,
    lastContractAt: addDays(BASE, -140),
    remark: '办公场地出租方，续租需提前 60 天发起。'
  },
  {
    id: 'cp_006',
    code: 'CP-0006',
    name: '星海医疗科技股份有限公司',
    shortName: '星海医疗',
    type: 'CUSTOMER',
    creditCode: '91320100MA1M9T6P2W',
    contact: '许志远',
    phone: '025-8366 1188',
    email: 'xuzhiyuan@xinghai-med.com',
    address: '南京市江宁区科学园天元中路 58 号',
    status: 'ACTIVE',
    level: 'A',
    contractCount: 3,
    totalAmount: 11400000,
    lastContractAt: addDays(BASE, -8),
    remark: '医疗信息化重点客户，合同审批需法务与财务并行会签。'
  },
  {
    id: 'cp_007',
    code: 'CP-0007',
    name: '智联数据服务有限公司',
    shortName: '智联数据',
    type: 'PARTNER',
    creditCode: '91110108MA01L5Q67N',
    contact: '孙可',
    phone: '010-6278 3390',
    email: 'sunke@zhilian-data.com',
    address: '北京市海淀区中关村东路 66 号',
    status: 'WATCH',
    level: 'B',
    contractCount: 2,
    totalAmount: 0,
    lastContractAt: addDays(BASE, -22),
    remark: '数据交换合作方，保密协议需完成年度复审。'
  },
  {
    id: 'cp_008',
    code: 'CP-0008',
    name: '华信管理咨询有限公司',
    shortName: '华信咨询',
    type: 'SUPPLIER',
    creditCode: '91310000MA1G9K2R3D',
    contact: '顾晓宁',
    phone: '021-6336 5520',
    email: 'guxn@huaxin-consulting.com',
    address: '上海市黄浦区中山南路 100 号',
    status: 'ACTIVE',
    level: 'A',
    contractCount: 3,
    totalAmount: 3260000,
    lastContractAt: addDays(BASE, -35),
    remark: '流程咨询与实施服务商，顾问团队稳定。'
  },
  {
    id: 'cp_009',
    code: 'CP-0009',
    name: '远洋装备制造有限公司',
    shortName: '远洋装备',
    type: 'CUSTOMER',
    creditCode: '91370200MA3N7C8T5F',
    contact: '刘洋',
    phone: '0532-8577 9012',
    email: 'liuyang@yuanyang-equip.com',
    address: '青岛市黄岛区海西路 216 号',
    status: 'ACTIVE',
    level: 'B',
    contractCount: 2,
    totalAmount: 5100000,
    lastContractAt: addDays(BASE, -55),
    remark: '出口成套设备客户，结算币种为人民币。'
  }
]

const CLAUSE_SEED = [
  {
    id: 'cl_001',
    code: 'CL-001',
    title: '合同标的与交付',
    category: '交付条款',
    risk: 'MEDIUM',
    required: true,
    usageCount: 46,
    content:
      '乙方应按照附件《交付清单》约定的规格、数量与时间完成交付。交付地点为甲方指定地点，运输、保险及卸货费用由乙方承担。交付前 3 个工作日，乙方应书面通知甲方验收安排。'
  },
  {
    id: 'cl_002',
    code: 'CL-002',
    title: '价款与支付方式',
    category: '价款条款',
    risk: 'LOW',
    required: true,
    usageCount: 52,
    content:
      '合同含税总价为人民币壹佰万元整（¥1,000,000.00），税率 6%。合同生效后 10 个工作日内支付 30% 预付款；验收合格后支付 60%；质保期满支付 10% 尾款。所有款项以银行转账方式支付。'
  },
  {
    id: 'cl_003',
    code: 'CL-003',
    title: '违约责任',
    category: '责任条款',
    risk: 'HIGH',
    required: true,
    usageCount: 41,
    content:
      '任何一方违反本合同约定，应赔偿守约方因此遭受的直接损失。乙方逾期交付的，每逾期一日按合同总价的 0.5‰ 支付违约金；逾期超过 30 日，甲方有权解除合同并要求乙方支付合同总价 10% 的违约金。'
  },
  {
    id: 'cl_004',
    code: 'CL-004',
    title: '知识产权归属',
    category: '知识产权',
    risk: 'HIGH',
    required: true,
    usageCount: 33,
    content:
      '乙方为履行本合同专门开发的交付成果，其知识产权归甲方所有；乙方原有知识产权及通用组件仍归乙方所有，但乙方授予甲方永久、不可撤销、可转授的使用许可。任何第三方侵权主张由乙方负责处理并承担赔偿责任。'
  },
  {
    id: 'cl_005',
    code: 'CL-005',
    title: '保密义务',
    category: '保密条款',
    risk: 'MEDIUM',
    required: true,
    usageCount: 57,
    content:
      '双方对因履行本合同知悉的对方商业秘密、技术资料与经营信息承担保密义务，保密期限自合同签署之日起至合同终止后 5 年。未经对方书面同意，不得向任何第三方披露或用于本合同之外的用途。'
  },
  {
    id: 'cl_006',
    code: 'CL-006',
    title: '数据安全与合规',
    category: '合规条款',
    risk: 'HIGH',
    required: true,
    usageCount: 29,
    content:
      '涉及个人信息或重要数据的处理，应遵守《数据安全法》《个人信息保护法》及等保三级要求。乙方不得将数据出境或用于模型训练；发生数据安全事件应在 2 小时内通知甲方并配合处置。'
  },
  {
    id: 'cl_007',
    code: 'CL-007',
    title: '验收标准与质保',
    category: '质量条款',
    risk: 'LOW',
    required: true,
    usageCount: 44,
    content:
      '甲方应在交付后 10 个工作日内完成验收，验收标准以附件《技术规格书》为准。质保期为验收合格之日起 12 个月，质保期内非甲方原因造成的故障由乙方免费修复。'
  },
  {
    id: 'cl_008',
    code: 'CL-008',
    title: '合同解除与终止',
    category: '终止条款',
    risk: 'MEDIUM',
    required: false,
    usageCount: 26,
    content:
      '经双方协商一致可书面解除本合同。一方严重违约且在收到守约方书面催告后 15 日内仍未纠正的，守约方有权单方解除合同。合同解除不影响已发生的付款义务、保密义务与争议解决条款的效力。'
  },
  {
    id: 'cl_009',
    code: 'CL-009',
    title: '不可抗力',
    category: '通用条款',
    risk: 'LOW',
    required: true,
    usageCount: 48,
    content:
      '因不可抗力导致合同无法履行或延迟履行的，受影响方应在事件发生后 5 日内提供有效证明，双方协商延期或部分免除责任。不可抗力持续超过 60 日的，任何一方有权解除合同。'
  },
  {
    id: 'cl_010',
    code: 'CL-010',
    title: '争议解决与管辖',
    category: '争议解决',
    risk: 'LOW',
    required: true,
    usageCount: 51,
    content:
      '因本合同引起的争议，双方应友好协商解决；协商不成的，任一方可向甲方所在地有管辖权的人民法院提起诉讼。诉讼期间，双方应继续履行无争议部分。'
  },
  {
    id: 'cl_011',
    code: 'CL-011',
    title: '反腐败与商业道德',
    category: '合规条款',
    risk: 'MEDIUM',
    required: true,
    usageCount: 38,
    content:
      '双方承诺遵守反腐败法律法规，不得直接或间接向对方员工、代理人提供不正当利益。违反本条款的，守约方有权立即解除合同并要求赔偿全部损失。'
  },
  {
    id: 'cl_012',
    code: 'CL-012',
    title: '续约与价格调整',
    category: '续约条款',
    risk: 'MEDIUM',
    required: false,
    usageCount: 21,
    content:
      '合同期满前 60 日，双方可协商续签。续签价格调整幅度不超过上一合同年度服务单价的 5%，调整需以书面补充协议确认。'
  }
]

const CLAUSE_MAP = CLAUSE_SEED.reduce((result, item) => {
  result[item.id] = item
  return result
}, {})

function clauses(ids) {
  return ids.map(id => ({ ...CLAUSE_MAP[id] })).filter(Boolean)
}

const TEMPLATE_SEED = [
  {
    id: 'tpl_001',
    code: 'TPL-SALES-001',
    name: '标准销售合同（设备类）',
    type: 'SALES',
    version: 'v3.2',
    status: 'PUBLISHED',
    description: '适用于成套设备、硬件产品的销售交付，含验收、质保与知识产权保护条款。',
    owner: '法务部 · 王敏',
    usageCount: 38,
    updatedAt: addDays(BASE, -16),
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_007', 'cl_010']
  },
  {
    id: 'tpl_002',
    code: 'TPL-SERVICE-002',
    name: '服务采购合同（运维类）',
    type: 'SERVICE',
    version: 'v2.1',
    status: 'PUBLISHED',
    description: '适用于云平台、系统运维与技术支持服务，含 SLA、数据安全与保密条款。',
    owner: '法务部 · 王敏',
    usageCount: 27,
    updatedAt: addDays(BASE, -32),
    clauseIds: ['cl_002', 'cl_005', 'cl_006', 'cl_007', 'cl_010']
  },
  {
    id: 'tpl_003',
    code: 'TPL-PURCHASE-003',
    name: '采购框架协议',
    type: 'PURCHASE',
    version: 'v1.6',
    status: 'PUBLISHED',
    description: '适用于年度采购框架，约定价格机制、下单流程与质量责任。',
    owner: '采购中心 · 陈国栋',
    usageCount: 19,
    updatedAt: addDays(BASE, -48),
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_007', 'cl_011']
  },
  {
    id: 'tpl_004',
    code: 'TPL-LEASE-004',
    name: '办公场地租赁合同',
    type: 'LEASE',
    version: 'v1.3',
    status: 'PUBLISHED',
    description: '适用于办公场地租赁，含租金、押金、修缮责任与提前解约条款。',
    owner: '综合管理部 · 赵敏',
    usageCount: 12,
    updatedAt: addDays(BASE, -70),
    clauseIds: ['cl_002', 'cl_003', 'cl_008', 'cl_009', 'cl_010']
  },
  {
    id: 'tpl_005',
    code: 'TPL-NDA-005',
    name: '双向保密协议',
    type: 'NDA',
    version: 'v2.0',
    status: 'PUBLISHED',
    description: '适用于合作洽谈、数据交换与供应商准入场景的双向保密约定。',
    owner: '法务部 · 王敏',
    usageCount: 31,
    updatedAt: addDays(BASE, -25),
    clauseIds: ['cl_005', 'cl_006', 'cl_009', 'cl_010']
  }
]

function partyOf(id) {
  return PARTY_SEED.find(item => item.id === id) || PARTY_SEED[0]
}

function approvalsFor(status) {
  const nodes = [
    { node: '商务初审', approver: '陈涛' },
    { node: '法务会签', approver: '王敏' },
    { node: '财务会签', approver: '李思' },
    { node: '总经理审批', approver: '周敏' }
  ]
  if (status === 'DRAFT') {
    return []
  }
  if (status === 'PENDING_APPROVAL') {
    return [
      { ...nodes[0], status: 'APPROVED', comment: '商务条款与报价符合授权，同意提交。', at: shift(-2, '10:20:00') },
      { ...nodes[1], status: 'PENDING', comment: '', at: '' },
      { ...nodes[2], status: 'PENDING', comment: '', at: '' }
    ].map((item, index) => ({ id: `ap_${index + 1}`, ...item }))
  }
  if (status === 'REJECTED') {
    return [
      { ...nodes[0], status: 'APPROVED', comment: '商务条款无异议。', at: shift(-4, '10:20:00') },
      { ...nodes[1], status: 'REJECTED', comment: '违约责任条款未覆盖逾期交付上限，请补充后重新提交。', at: shift(-3, '15:40:00') }
    ].map((item, index) => ({ id: `ap_${index + 1}`, ...item }))
  }
  return nodes.map((item, index) => ({
    id: `ap_${index + 1}`,
    ...item,
    status: 'APPROVED',
    comment: index === 1 ? '条款已按法务意见修订，同意用印。' : '同意。',
    at: shift(-5 + index, '11:00:00')
  }))
}

function signaturesFor(status, party, signDate) {
  if (!['APPROVED', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'ARCHIVED'].includes(status)) {
    return []
  }
  const signed = ['ACTIVE', 'EXPIRED', 'TERMINATED', 'ARCHIVED'].includes(status)
  return [
    {
      id: 'sg_1',
      party: '丰麟云创科技有限公司',
      signer: '周敏',
      method: 'ESIGN',
      status: signed ? 'SIGNED' : 'PENDING',
      signedAt: signed ? at(signDate, '14:10:00') : ''
    },
    {
      id: 'sg_2',
      party: party.name,
      signer: party.contact,
      method: 'ESIGN',
      status: signed ? 'SIGNED' : 'PENDING',
      signedAt: signed ? at(signDate, '16:30:00') : ''
    }
  ]
}

function milestonesFor(status, offsetDays = 30) {
  const done = ['EXPIRED', 'ARCHIVED'].includes(status)
  const active = ['ACTIVE', 'TERMINATED'].includes(status)
  return [
    {
      id: 'ms_1',
      name: '合同签署与生效',
      plannedDate: shift(-90),
      actualDate: shift(-88),
      status: 'DONE',
      owner: '陈涛',
      amount: 0,
      remark: '双方完成电子签章'
    },
    {
      id: 'ms_2',
      name: '首批交付与验收',
      plannedDate: shift(-20),
      actualDate: done || active ? shift(-18) : '',
      status: done ? 'DONE' : active ? 'DONE' : 'PENDING',
      owner: '项目交付部',
      amount: 0,
      remark: '按技术规格书完成验收'
    },
    {
      id: 'ms_3',
      name: '中期履约检查',
      plannedDate: shift(Math.max(8, Math.floor(offsetDays / 2))),
      actualDate: '',
      status: active ? 'IN_PROGRESS' : 'PENDING',
      owner: '合同负责人',
      amount: 0,
      remark: '核对交付进度与付款节点'
    },
    {
      id: 'ms_4',
      name: '验收结算与尾款',
      plannedDate: shift(offsetDays),
      actualDate: done ? shift(offsetDays) : '',
      status: done ? 'DONE' : 'PENDING',
      owner: '财务共享中心',
      amount: 0,
      remark: '质保金按合同约定结算'
    }
  ]
}

const CONTRACT_SEED = [
  {
    id: 'ctr_001',
    contractNo: 'CR-2026-001',
    name: '智能制造产线升级项目销售合同',
    type: 'SALES',
    status: 'ACTIVE',
    owner: '陈涛',
    department: '智能制造事业部',
    counterpartyId: 'cp_001',
    amount: 3860000,
    signDate: addDays(BASE, -168),
    effectiveDate: addDays(BASE, -160),
    expireDate: addDays(BASE, 12),
    autoRenew: false,
    templateId: 'tpl_001',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -180),
    changeSummary: '因产线扩容追加两组视觉检测工位，合同金额由 356 万元调整为 386 万元。',
    previousAmount: 3560000
  },
  {
    id: 'ctr_002',
    contractNo: 'CR-2026-002',
    name: '云平台年度运维服务合同',
    type: 'SERVICE',
    status: 'ACTIVE',
    owner: '李思',
    department: '信息技术中心',
    counterpartyId: 'cp_002',
    amount: 1280000,
    signDate: addDays(BASE, -155),
    effectiveDate: addDays(BASE, -150),
    expireDate: addDays(BASE, 25),
    autoRenew: true,
    templateId: 'tpl_002',
    clauseIds: ['cl_002', 'cl_005', 'cl_006', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -170)
  },
  {
    id: 'ctr_003',
    contractNo: 'CR-2026-003',
    name: '精密传动部件采购框架合同',
    type: 'PURCHASE',
    status: 'ACTIVE',
    owner: '陈国栋',
    department: '采购中心',
    counterpartyId: 'cp_003',
    amount: 920000,
    signDate: addDays(BASE, -120),
    effectiveDate: addDays(BASE, -115),
    expireDate: addDays(BASE, 58),
    autoRenew: true,
    templateId: 'tpl_003',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_007', 'cl_011'],
    createdAt: addDays(BASE, -140)
  },
  {
    id: 'ctr_004',
    contractNo: 'CR-2026-004',
    name: '全国干线运输服务框架协议',
    type: 'FRAMEWORK',
    status: 'ACTIVE',
    owner: '刘洋',
    department: '供应链管理部',
    counterpartyId: 'cp_004',
    amount: 2400000,
    signDate: addDays(BASE, -320),
    effectiveDate: addDays(BASE, -300),
    expireDate: addDays(BASE, 180),
    autoRenew: true,
    templateId: 'tpl_003',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_008', 'cl_010'],
    createdAt: addDays(BASE, -340),
    renewSummary: '首年合作运力达成率 98.6%，双方协商续签一年并维持原单价。',
    previousExpireDate: addDays(BASE, -180)
  },
  {
    id: 'ctr_005',
    contractNo: 'CR-2026-005',
    name: '上海研发中心办公场地租赁合同',
    type: 'LEASE',
    status: 'ACTIVE',
    owner: '赵敏',
    department: '综合管理部',
    counterpartyId: 'cp_005',
    amount: 480000,
    signDate: addDays(BASE, -260),
    effectiveDate: addDays(BASE, -245),
    expireDate: addDays(BASE, 300),
    autoRenew: false,
    templateId: 'tpl_004',
    clauseIds: ['cl_002', 'cl_003', 'cl_008', 'cl_009', 'cl_010'],
    createdAt: addDays(BASE, -275)
  },
  {
    id: 'ctr_006',
    contractNo: 'CR-2026-018',
    name: '区域医疗信息化平台建设合同',
    type: 'SALES',
    status: 'PENDING_APPROVAL',
    owner: '陈涛',
    department: '智能制造事业部',
    counterpartyId: 'cp_006',
    amount: 5200000,
    signDate: '',
    effectiveDate: addDays(BASE, 15),
    expireDate: addDays(BASE, 380),
    autoRenew: false,
    templateId: 'tpl_001',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_006', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -6)
  },
  {
    id: 'ctr_007',
    contractNo: 'CR-2026-007',
    name: '客户数据保密协议（智联数据）',
    type: 'NDA',
    status: 'PENDING_APPROVAL',
    owner: '王敏',
    department: '法务部',
    counterpartyId: 'cp_007',
    amount: 0,
    signDate: '',
    effectiveDate: addDays(BASE, 5),
    expireDate: addDays(BASE, 735),
    autoRenew: false,
    templateId: 'tpl_005',
    clauseIds: ['cl_005', 'cl_006', 'cl_009', 'cl_010'],
    createdAt: addDays(BASE, -4)
  },
  {
    id: 'ctr_008',
    contractNo: 'CR-2026-008',
    name: '集团流程咨询与实施服务合同',
    type: 'SERVICE',
    status: 'APPROVED',
    owner: '李思',
    department: '企业管理部',
    counterpartyId: 'cp_008',
    amount: 760000,
    signDate: '',
    effectiveDate: addDays(BASE, 10),
    expireDate: addDays(BASE, 220),
    autoRenew: false,
    templateId: 'tpl_002',
    clauseIds: ['cl_002', 'cl_005', 'cl_006', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -12)
  },
  {
    id: 'ctr_009',
    contractNo: 'CR-2026-009',
    name: '伺服电机批量采购合同',
    type: 'PURCHASE',
    status: 'DRAFT',
    owner: '陈国栋',
    department: '采购中心',
    counterpartyId: 'cp_003',
    amount: 1100000,
    signDate: '',
    effectiveDate: addDays(BASE, 20),
    expireDate: addDays(BASE, 200),
    autoRenew: false,
    templateId: 'tpl_003',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_007', 'cl_011'],
    createdAt: addDays(BASE, -2)
  },
  {
    id: 'ctr_010',
    contractNo: 'CR-2026-010',
    name: '海外成套设备出口销售合同',
    type: 'SALES',
    status: 'DRAFT',
    owner: '刘洋',
    department: '国际业务部',
    counterpartyId: 'cp_009',
    amount: 2750000,
    signDate: '',
    effectiveDate: addDays(BASE, 30),
    expireDate: addDays(BASE, 400),
    autoRenew: false,
    templateId: 'tpl_001',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_006', 'cl_010'],
    createdAt: addDays(BASE, -1)
  },
  {
    id: 'ctr_011',
    contractNo: 'CR-2026-011',
    name: '北京办事处办公场地租赁合同',
    type: 'LEASE',
    status: 'EXPIRED',
    owner: '赵敏',
    department: '综合管理部',
    counterpartyId: 'cp_005',
    amount: 360000,
    signDate: addDays(BASE, -400),
    effectiveDate: addDays(BASE, -380),
    expireDate: addDays(BASE, -20),
    autoRenew: false,
    templateId: 'tpl_004',
    clauseIds: ['cl_002', 'cl_003', 'cl_008', 'cl_009', 'cl_010'],
    createdAt: addDays(BASE, -420)
  },
  {
    id: 'ctr_012',
    contractNo: 'CR-2026-012',
    name: '数据中台运维补充服务合同',
    type: 'SERVICE',
    status: 'EXPIRED',
    owner: '李思',
    department: '信息技术中心',
    counterpartyId: 'cp_002',
    amount: 640000,
    signDate: addDays(BASE, -200),
    effectiveDate: addDays(BASE, -190),
    expireDate: addDays(BASE, -5),
    autoRenew: false,
    templateId: 'tpl_002',
    clauseIds: ['cl_002', 'cl_005', 'cl_006', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -210)
  },
  {
    id: 'ctr_013',
    contractNo: 'CR-2026-013',
    name: '华南区域物流合作框架协议',
    type: 'FRAMEWORK',
    status: 'TERMINATED',
    owner: '刘洋',
    department: '供应链管理部',
    counterpartyId: 'cp_004',
    amount: 1500000,
    signDate: addDays(BASE, -250),
    effectiveDate: addDays(BASE, -240),
    expireDate: addDays(BASE, 120),
    autoRenew: false,
    templateId: 'tpl_003',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_008', 'cl_010'],
    createdAt: addDays(BASE, -270),
    terminateDate: addDays(BASE, -30),
    terminateReason: '合作方区域网络调整，双方协商一致提前终止，已完成的运输服务据实结算。'
  },
  {
    id: 'ctr_014',
    contractNo: 'CR-2026-014',
    name: '工装夹具采购合同',
    type: 'PURCHASE',
    status: 'ARCHIVED',
    owner: '陈国栋',
    department: '采购中心',
    counterpartyId: 'cp_003',
    amount: 880000,
    signDate: addDays(BASE, -500),
    effectiveDate: addDays(BASE, -480),
    expireDate: addDays(BASE, -120),
    autoRenew: false,
    templateId: 'tpl_003',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_007', 'cl_011'],
    createdAt: addDays(BASE, -520),
    archivedAt: addDays(BASE, -90)
  },
  {
    id: 'ctr_015',
    contractNo: 'CR-2026-015',
    name: '智慧园区系统集成销售合同',
    type: 'SALES',
    status: 'REJECTED',
    owner: '陈涛',
    department: '智能制造事业部',
    counterpartyId: 'cp_006',
    amount: 3200000,
    signDate: '',
    effectiveDate: addDays(BASE, 25),
    expireDate: addDays(BASE, 365),
    autoRenew: false,
    templateId: 'tpl_001',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_010'],
    createdAt: addDays(BASE, -8)
  },
  {
    id: 'ctr_016',
    contractNo: 'CR-2026-016',
    name: '核心系统安全评估服务合同',
    type: 'SERVICE',
    status: 'ACTIVE',
    owner: '王敏',
    department: '信息安全部',
    counterpartyId: 'cp_008',
    amount: 260000,
    signDate: addDays(BASE, -110),
    effectiveDate: addDays(BASE, -100),
    expireDate: addDays(BASE, 7),
    autoRenew: false,
    templateId: 'tpl_002',
    clauseIds: ['cl_002', 'cl_005', 'cl_006', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -125)
  },
  {
    id: 'ctr_017',
    contractNo: 'CR-2026-017',
    name: '新能源电池模组销售合同',
    type: 'SALES',
    status: 'ACTIVE',
    owner: '陈涛',
    department: '智能制造事业部',
    counterpartyId: 'cp_001',
    amount: 1950000,
    signDate: addDays(BASE, -80),
    effectiveDate: addDays(BASE, -75),
    expireDate: addDays(BASE, 72),
    autoRenew: true,
    templateId: 'tpl_001',
    clauseIds: ['cl_001', 'cl_002', 'cl_003', 'cl_004', 'cl_007', 'cl_010'],
    createdAt: addDays(BASE, -95)
  },
  {
    id: 'ctr_018',
    contractNo: 'CR-2026-018B',
    name: '供应商数据交换保密协议',
    type: 'NDA',
    status: 'ACTIVE',
    owner: '王敏',
    department: '法务部',
    counterpartyId: 'cp_007',
    amount: 0,
    signDate: addDays(BASE, -60),
    effectiveDate: addDays(BASE, -55),
    expireDate: addDays(BASE, 675),
    autoRenew: true,
    templateId: 'tpl_005',
    clauseIds: ['cl_005', 'cl_006', 'cl_009', 'cl_010'],
    createdAt: addDays(BASE, -70)
  }
]

function buildTimeline(contract) {
  const party = partyOf(contract.counterpartyId)
  const items = [
    {
      id: 'tl_create',
      at: at(contract.createdAt, '09:10:00'),
      type: 'CREATE',
      title: '合同起草',
      operator: contract.owner,
      detail: `依据模板「${TEMPLATE_SEED.find(item => item.id === contract.templateId)?.name || '标准模板'}」起草，相对方 ${party.name}`
    }
  ]
  if (contract.status !== 'DRAFT') {
    items.push({
      id: 'tl_submit',
      at: at(addDays(contract.createdAt, 1), '10:30:00'),
      type: 'SUBMIT',
      title: '提交审批',
      operator: contract.owner,
      detail: '提交商务、法务与财务会签'
    })
  }
  if (['PENDING_APPROVAL', 'REJECTED'].includes(contract.status)) {
    items.push({
      id: 'tl_approval',
      at: at(addDays(contract.createdAt, 2), '14:20:00'),
      type: contract.status === 'REJECTED' ? 'REJECT' : 'APPROVE',
      title: contract.status === 'REJECTED' ? '法务会签驳回' : '商务初审通过',
      operator: '王敏',
      detail: contract.status === 'REJECTED' ? '违约责任条款需补充逾期上限' : '等待法务与财务会签'
    })
  }
  if (['APPROVED', 'ACTIVE', 'EXPIRED', 'TERMINATED', 'ARCHIVED'].includes(contract.status)) {
    items.push({
      id: 'tl_approve',
      at: at(addDays(contract.createdAt, 3), '11:00:00'),
      type: 'APPROVE',
      title: '审批通过',
      operator: '周敏',
      detail: '商务、法务、财务会签完成，进入用印签署'
    })
  }
  if (['ACTIVE', 'EXPIRED', 'TERMINATED', 'ARCHIVED'].includes(contract.status) && contract.signDate) {
    items.push({
      id: 'tl_sign',
      at: at(contract.signDate, '16:30:00'),
      type: 'SIGN',
      title: '双方签署完成',
      operator: '周敏',
      detail: `电子签章完成，相对方签署人 ${party.contact}`
    })
  }
  if (contract.previousAmount) {
    items.push({
      id: 'tl_change',
      at: at(addDays(contract.createdAt, 60), '15:10:00'),
      type: 'CHANGE',
      title: '合同变更',
      operator: contract.owner,
      detail: contract.changeSummary
    })
  }
  if (contract.previousExpireDate) {
    items.push({
      id: 'tl_renew',
      at: at(contract.previousExpireDate, '10:40:00'),
      type: 'RENEW',
      title: '合同续签',
      operator: contract.owner,
      detail: contract.renewSummary
    })
  }
  if (['EXPIRED'].includes(contract.status)) {
    items.push({
      id: 'tl_expired',
      at: at(contract.expireDate, '23:59:00'),
      type: 'EXPIRED',
      title: '合同到期',
      operator: '系统',
      detail: '合同有效期届满，等待归档或续签'
    })
  }
  if (contract.status === 'TERMINATED' && contract.terminateDate) {
    items.push({
      id: 'tl_terminate',
      at: at(contract.terminateDate, '17:00:00'),
      type: 'TERMINATE',
      title: '合同终止',
      operator: contract.owner,
      detail: contract.terminateReason
    })
  }
  if (contract.status === 'ARCHIVED' && contract.archivedAt) {
    items.push({
      id: 'tl_archive',
      at: at(contract.archivedAt, '09:00:00'),
      type: 'ARCHIVE',
      title: '合同归档',
      operator: '王敏',
      detail: '合同正文、签署记录与履约材料归档留存'
    })
  }
  return items.sort((a, b) => String(b.at).localeCompare(String(a.at)))
}

function buildChanges(contract) {
  const items = []
  if (contract.previousAmount) {
    items.push({
      id: 'chg_1',
      type: 'CHANGE',
      summary: contract.changeSummary,
      oldAmount: contract.previousAmount,
      newAmount: contract.amount,
      oldExpireDate: '',
      newExpireDate: '',
      operator: contract.owner,
      at: at(addDays(contract.createdAt, 60), '15:10:00'),
      remark: '补充协议已双方签署'
    })
  }
  if (contract.previousExpireDate) {
    items.push({
      id: 'chg_2',
      type: 'RENEW',
      summary: contract.renewSummary,
      oldAmount: contract.amount,
      newAmount: contract.amount,
      oldExpireDate: contract.previousExpireDate,
      newExpireDate: contract.expireDate,
      operator: contract.owner,
      at: at(contract.previousExpireDate, '10:40:00'),
      remark: '续签补充协议'
    })
  }
  if (contract.terminateDate) {
    items.push({
      id: 'chg_3',
      type: 'TERMINATE',
      summary: '合同提前终止',
      oldAmount: contract.amount,
      newAmount: contract.amount,
      oldExpireDate: contract.expireDate,
      newExpireDate: contract.terminateDate,
      operator: contract.owner,
      at: at(contract.terminateDate, '17:00:00'),
      remark: contract.terminateReason
    })
  }
  return items
}

function buildContract(seed, index) {
  const party = partyOf(seed.counterpartyId)
  const template = TEMPLATE_SEED.find(item => item.id === seed.templateId)
  const offsetDays = Math.round(
    (new Date(`${seed.expireDate}T00:00:00`) - new Date(`${BASE}T00:00:00`)) / 86400000
  )
  return {
    ...seed,
    counterpartyName: party.name,
    templateName: template?.name || '',
    currency: 'CNY',
    clauses: clauses(seed.clauseIds),
    attachments: [
      { id: `att_${index}_1`, name: `${seed.contractNo}-合同正文.pdf`, size: '1.2 MB', type: 'pdf', uploadedAt: at(seed.createdAt), placeholder: true },
      { id: `att_${index}_2`, name: '对方资质与授权材料.pdf', size: '684 KB', type: 'pdf', uploadedAt: at(seed.createdAt), placeholder: true },
      { id: `att_${index}_3`, name: '商务报价与比价记录.xlsx', size: '126 KB', type: 'xlsx', uploadedAt: at(seed.createdAt), placeholder: true }
    ],
    approvals: approvalsFor(seed.status),
    signatures: signaturesFor(seed.status, party, seed.signDate || seed.createdAt),
    milestones: milestonesFor(seed.status, Math.max(7, offsetDays)),
    timeline: buildTimeline(seed),
    changes: buildChanges(seed),
    updatedAt: at(addDays(seed.createdAt, 4), '18:00:00'),
    remark: seed.remark || ''
  }
}

export function createSeed() {
  return {
    contracts: CONTRACT_SEED.map(buildContract),
    parties: PARTY_SEED.map(item => ({ ...item })),
    templates: TEMPLATE_SEED.map(item => ({
      ...item,
      clauses: clauses(item.clauseIds),
      clauseCount: item.clauseIds.length,
      typeLabel: undefined
    })),
    clauses: CLAUSE_SEED.map(item => ({ ...item })),
    meta: {
      currentPeriod: BASE.slice(0, 7),
      departments: [
        { id: 'dept_sales', name: '智能制造事业部' },
        { id: 'dept_it', name: '信息技术中心' },
        { id: 'dept_purchase', name: '采购中心' },
        { id: 'dept_scm', name: '供应链管理部' },
        { id: 'dept_admin', name: '综合管理部' },
        { id: 'dept_legal', name: '法务部' },
        { id: 'dept_fin', name: '财务共享中心' },
        { id: 'dept_intl', name: '国际业务部' },
        { id: 'dept_mgmt', name: '企业管理部' },
        { id: 'dept_sec', name: '信息安全部' }
      ],
      owners: [
        { id: 'usr_chentao', name: '陈涛', department: '智能制造事业部' },
        { id: 'usr_lisi', name: '李思', department: '信息技术中心' },
        { id: 'usr_chenguodong', name: '陈国栋', department: '采购中心' },
        { id: 'usr_liuyang', name: '刘洋', department: '供应链管理部' },
        { id: 'usr_zhaomin', name: '赵敏', department: '综合管理部' },
        { id: 'usr_wangmin', name: '王敏', department: '法务部' }
      ]
    }
  }
}

export { BASE }
