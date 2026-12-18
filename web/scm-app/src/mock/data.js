// 供应链演示数据：供应商、采购（请购/询价/订单/收货/价格库）、库存（仓库/物料/库存/流水/盘点/预留）
// 结构对齐 /api/scm/** 的 REST 约定，金额单位 CNY

export function createSeed() {
  const suppliers = [
    {
      id: 'sup_001',
      code: 'SUP-2026-001',
      name: '宁波精工机械有限公司',
      shortName: '宁波精工',
      category: 'MACHINING',
      grade: 'A',
      status: 'ACTIVE',
      buyer: '周明',
      paymentTerm: 'NET_60',
      currency: 'CNY',
      taxNo: '91330200MA2AF1X23K',
      address: '浙江省宁波市北仑区大港工业城兴业路 18 号',
      website: 'www.nbjinggong.example.com',
      establishedAt: '2011-04-18',
      registeredCapital: 8600000,
      contact: { name: '陈立群', title: '销售总监', phone: '138-5741-2290', email: 'chenlq@nbjinggong.example.com' },
      bank: { accountName: '宁波精工机械有限公司', bankName: '中国银行宁波北仑支行', accountNo: '3901 5688 2210 0091' },
      qualifications: [
        { id: 'q_001', name: '营业执照', type: 'LICENSE', issuedAt: '2011-04-18', expireAt: '2031-04-17', fileName: '宁波精工-营业执照.pdf', fileSize: '1.2 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-11-02T02:10:00', uploadedBy: '周明' },
        { id: 'q_002', name: 'ISO9001 质量体系认证', type: 'CERTIFICATE', issuedAt: '2024-06-12', expireAt: '2027-06-11', fileName: 'ISO9001-2024.pdf', fileSize: '860 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-11-02T02:12:00', uploadedBy: '周明' },
        { id: 'q_003', name: '环保排污许可证', type: 'PERMIT', issuedAt: '2023-09-01', expireAt: '2026-12-31', fileName: '排污许可证.pdf', fileSize: '540 KB', fileType: 'pdf', status: 'EXPIRING', uploadedAt: '2026-11-02T02:14:00', uploadedBy: '周明' }
      ],
      admission: { submittedAt: '2026-10-28T03:20:00', reviewer: '林清', reviewedAt: '2026-11-03T06:40:00', comment: '资质齐全，现场审核通过，纳入 A 级战略供应商。', round: 2 },
      performance: {
        period: '2026-Q4',
        score: 92.4,
        level: 'A',
        dimensions: { quality: 94, delivery: 91, price: 88, service: 95 },
        evaluatedAt: '2026-12-12T08:00:00',
        evaluator: '林清',
        trend: 'UP'
      },
      metrics: { orderCount: 46, amountYtd: 8620000, onTimeRate: 0.972, defectRate: 0.004, avgLeadTimeDays: 12, lastOrderAt: '2026-12-14' },
      tags: ['战略供应商', 'ISO9001', '现场审核通过'],
      remark: '精密机加工核心供应商，年度框架协议价已锁定。',
      createdAt: '2025-03-11T02:00:00',
      updatedAt: '2026-12-12T08:00:00'
    },
    {
      id: 'sup_002',
      code: 'SUP-2026-002',
      name: '苏州华芯电子科技有限公司',
      shortName: '苏州华芯',
      category: 'ELECTRONIC',
      grade: 'A',
      status: 'ACTIVE',
      buyer: '周明',
      paymentTerm: 'NET_30',
      currency: 'CNY',
      taxNo: '91320594MA1WQ8L66T',
      address: '江苏省苏州市工业园区星湖街 328 号创意产业园 7 栋',
      website: 'www.huaxin-elec.example.com',
      establishedAt: '2014-08-06',
      registeredCapital: 12000000,
      contact: { name: '许文韬', title: '大客户经理', phone: '139-6255-4471', email: 'xuwt@huaxin-elec.example.com' },
      bank: { accountName: '苏州华芯电子科技有限公司', bankName: '招商银行苏州工业园区支行', accountNo: '5129 0288 1100 6620' },
      qualifications: [
        { id: 'q_011', name: '营业执照', type: 'LICENSE', issuedAt: '2014-08-06', expireAt: '2034-08-05', fileName: '华芯-营业执照.pdf', fileSize: '1.1 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-09-18T01:30:00', uploadedBy: '周明' },
        { id: 'q_012', name: 'RoHS 检测报告', type: 'REPORT', issuedAt: '2026-03-20', expireAt: '2027-03-19', fileName: 'RoHS-2026.pdf', fileSize: '2.4 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-09-18T01:32:00', uploadedBy: '周明' },
        { id: 'q_013', name: 'UL 认证证书', type: 'CERTIFICATE', issuedAt: '2025-01-15', expireAt: '2027-01-14', fileName: 'UL-Certificate.pdf', fileSize: '720 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-09-18T01:33:00', uploadedBy: '周明' }
      ],
      admission: { submittedAt: '2026-09-10T06:00:00', reviewer: '林清', reviewedAt: '2026-09-19T02:20:00', comment: '电子元件主供，样品测试合格。', round: 1 },
      performance: {
        period: '2026-Q4',
        score: 90.1,
        level: 'A',
        dimensions: { quality: 92, delivery: 89, price: 86, service: 93 },
        evaluatedAt: '2026-12-10T07:30:00',
        evaluator: '林清',
        trend: 'FLAT'
      },
      metrics: { orderCount: 38, amountYtd: 5240000, onTimeRate: 0.958, defectRate: 0.006, avgLeadTimeDays: 9, lastOrderAt: '2026-12-15' },
      tags: ['战略供应商', 'RoHS', 'UL'],
      remark: '主控板与传感器核心供应商，支持 VMI 寄售。',
      createdAt: '2025-06-20T03:00:00',
      updatedAt: '2026-12-10T07:30:00'
    },
    {
      id: 'sup_003',
      code: 'SUP-2026-003',
      name: '上海恒远金属材料有限公司',
      shortName: '上海恒远',
      category: 'RAW',
      grade: 'B',
      status: 'ACTIVE',
      buyer: '赵倩',
      paymentTerm: 'NET_60',
      currency: 'CNY',
      taxNo: '91310115MA1K2P8X4B',
      address: '上海市浦东新区外高桥保税区富特北路 211 号',
      website: 'www.hengyuan-metal.example.com',
      establishedAt: '2009-11-23',
      registeredCapital: 20000000,
      contact: { name: '王海峰', title: '业务经理', phone: '137-0188-6620', email: 'wanghf@hengyuan-metal.example.com' },
      bank: { accountName: '上海恒远金属材料有限公司', bankName: '交通银行上海外高桥支行', accountNo: '3100 6621 8800 1133' },
      qualifications: [
        { id: 'q_021', name: '营业执照', type: 'LICENSE', issuedAt: '2009-11-23', expireAt: '2029-11-22', fileName: '恒远-营业执照.pdf', fileSize: '980 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-08-05T05:10:00', uploadedBy: '赵倩' },
        { id: 'q_022', name: '材质检测报告', type: 'REPORT', issuedAt: '2026-10-08', expireAt: '2027-10-07', fileName: '钢材材质单-202610.pdf', fileSize: '1.6 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-10-12T02:00:00', uploadedBy: '赵倩' }
      ],
      admission: { submittedAt: '2026-08-01T02:30:00', reviewer: '林清', reviewedAt: '2026-08-06T09:10:00', comment: '钢材现货供应稳定，账期 60 天。', round: 1 },
      performance: {
        period: '2026-Q4',
        score: 84.6,
        level: 'B',
        dimensions: { quality: 86, delivery: 83, price: 88, service: 80 },
        evaluatedAt: '2026-12-09T03:40:00',
        evaluator: '赵倩',
        trend: 'UP'
      },
      metrics: { orderCount: 27, amountYtd: 3860000, onTimeRate: 0.931, defectRate: 0.009, avgLeadTimeDays: 7, lastOrderAt: '2026-12-16' },
      tags: ['钢材现货', '账期 60 天'],
      remark: '冷轧板与不锈钢板主供，价格随行就市按月调价。',
      createdAt: '2025-08-12T06:00:00',
      updatedAt: '2026-12-09T03:40:00'
    },
    {
      id: 'sup_004',
      code: 'SUP-2026-004',
      name: '深圳蓝海包装制品有限公司',
      shortName: '蓝海包装',
      category: 'PACKAGE',
      grade: 'B',
      status: 'ACTIVE',
      buyer: '赵倩',
      paymentTerm: 'NET_30',
      currency: 'CNY',
      taxNo: '91440300MA5FL9C21N',
      address: '广东省深圳市宝安区福永街道桥头社区工业路 9 号',
      website: 'www.lanhai-pack.example.com',
      establishedAt: '2016-02-29',
      registeredCapital: 5000000,
      contact: { name: '林晓彤', title: '客户成功', phone: '136-3299-5521', email: 'linxt@lanhai-pack.example.com' },
      bank: { accountName: '深圳蓝海包装制品有限公司', bankName: '中国工商银行深圳福永支行', accountNo: '4000 0233 0920 0188' },
      qualifications: [
        { id: 'q_031', name: '营业执照', type: 'LICENSE', issuedAt: '2016-02-29', expireAt: '2036-02-28', fileName: '蓝海-营业执照.pdf', fileSize: '1.0 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-07-02T01:00:00', uploadedBy: '赵倩' },
        { id: 'q_032', name: 'FSC 森林认证', type: 'CERTIFICATE', issuedAt: '2025-05-30', expireAt: '2026-12-29', fileName: 'FSC-2025.pdf', fileSize: '460 KB', fileType: 'pdf', status: 'EXPIRING', uploadedAt: '2026-07-02T01:02:00', uploadedBy: '赵倩' }
      ],
      admission: { submittedAt: '2026-06-25T07:00:00', reviewer: '林清', reviewedAt: '2026-07-03T05:30:00', comment: '包装打样合格，小批量试产通过。', round: 1 },
      performance: {
        period: '2026-Q4',
        score: 82.2,
        level: 'B',
        dimensions: { quality: 84, delivery: 81, price: 83, service: 80 },
        evaluatedAt: '2026-12-08T06:20:00',
        evaluator: '赵倩',
        trend: 'DOWN'
      },
      metrics: { orderCount: 33, amountYtd: 1260000, onTimeRate: 0.916, defectRate: 0.012, avgLeadTimeDays: 6, lastOrderAt: '2026-12-11' },
      tags: ['FSC 认证', '包装打样'],
      remark: '纸箱、缓冲材料与标签供应，支持 JIT 分批送货。',
      createdAt: '2025-09-15T02:00:00',
      updatedAt: '2026-12-08T06:20:00'
    },
    {
      id: 'sup_005',
      code: 'SUP-2026-005',
      name: '广州顺捷物流有限公司',
      shortName: '顺捷物流',
      category: 'LOGISTICS',
      grade: 'B',
      status: 'ACTIVE',
      buyer: '周明',
      paymentTerm: 'NET_30',
      currency: 'CNY',
      taxNo: '91440101MA5CJ7T48Q',
      address: '广东省广州市黄埔区港前路 66 号物流园 B 座',
      website: 'www.shunjie-logistics.example.com',
      establishedAt: '2012-07-19',
      registeredCapital: 10000000,
      contact: { name: '罗志强', title: '运营总监', phone: '135-7020-8819', email: 'luozq@shunjie-logistics.example.com' },
      bank: { accountName: '广州顺捷物流有限公司', bankName: '中国建设银行广州黄埔支行', accountNo: '4400 1488 5010 0521' },
      qualifications: [
        { id: 'q_041', name: '道路运输经营许可证', type: 'PERMIT', issuedAt: '2023-03-12', expireAt: '2027-03-11', fileName: '道路运输许可证.pdf', fileSize: '620 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-04-18T03:00:00', uploadedBy: '周明' },
        { id: 'q_042', name: '营业执照', type: 'LICENSE', issuedAt: '2012-07-19', expireAt: '2032-07-18', fileName: '顺捷-营业执照.pdf', fileSize: '900 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-04-18T03:01:00', uploadedBy: '周明' }
      ],
      admission: { submittedAt: '2026-04-10T02:00:00', reviewer: '林清', reviewedAt: '2026-04-19T08:00:00', comment: '华南干线运输与仓配一体服务商。', round: 1 },
      performance: {
        period: '2026-Q4',
        score: 86.8,
        level: 'B',
        dimensions: { quality: 88, delivery: 89, price: 82, service: 86 },
        evaluatedAt: '2026-12-11T02:30:00',
        evaluator: '周明',
        trend: 'FLAT'
      },
      metrics: { orderCount: 52, amountYtd: 980000, onTimeRate: 0.964, defectRate: 0.002, avgLeadTimeDays: 3, lastOrderAt: '2026-12-17' },
      tags: ['仓配一体', '华南干线'],
      remark: '负责华南区域干线运输与厂内短驳。',
      createdAt: '2025-04-08T01:00:00',
      updatedAt: '2026-12-11T02:30:00'
    },
    {
      id: 'sup_006',
      code: 'SUP-2026-006',
      name: '杭州云帆信息技术有限公司',
      shortName: '云帆信息',
      category: 'SERVICE',
      grade: 'C',
      status: 'ACTIVE',
      buyer: '孙悦',
      paymentTerm: 'NET_30',
      currency: 'CNY',
      taxNo: '91330106MA2B7Y6H3D',
      address: '浙江省杭州市西湖区文三路 478 号华星时代广场 12 层',
      website: 'www.yunfan-tech.example.com',
      establishedAt: '2018-10-08',
      registeredCapital: 3000000,
      contact: { name: '方启明', title: '交付负责人', phone: '138-5718-9920', email: 'fangqm@yunfan-tech.example.com' },
      bank: { accountName: '杭州云帆信息技术有限公司', bankName: '杭州银行西溪支行', accountNo: '3301 0288 0012 7788' },
      qualifications: [
        { id: 'q_051', name: '营业执照', type: 'LICENSE', issuedAt: '2018-10-08', expireAt: '2038-10-07', fileName: '云帆-营业执照.pdf', fileSize: '1.1 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-05-06T02:00:00', uploadedBy: '孙悦' },
        { id: 'q_052', name: '信息安全服务资质', type: 'CERTIFICATE', issuedAt: '2024-12-01', expireAt: '2026-11-30', fileName: '信息安全资质.pdf', fileSize: '780 KB', fileType: 'pdf', status: 'EXPIRED', uploadedAt: '2026-05-06T02:02:00', uploadedBy: '孙悦' }
      ],
      admission: { submittedAt: '2026-04-28T06:00:00', reviewer: '林清', reviewedAt: '2026-05-07T03:10:00', comment: 'IT 运维外包服务，需在 2027 年前补齐资质。', round: 1 },
      performance: {
        period: '2026-Q4',
        score: 76.5,
        level: 'C',
        dimensions: { quality: 78, delivery: 74, price: 80, service: 77 },
        evaluatedAt: '2026-12-07T05:00:00',
        evaluator: '孙悦',
        trend: 'DOWN'
      },
      metrics: { orderCount: 18, amountYtd: 460000, onTimeRate: 0.882, defectRate: 0.018, avgLeadTimeDays: 5, lastOrderAt: '2026-12-05' },
      tags: ['IT 运维', '资质待更新'],
      remark: '信息安全服务资质已过期，已要求 30 天内提交续证材料。',
      createdAt: '2025-05-06T02:00:00',
      updatedAt: '2026-12-07T05:00:00'
    },
    {
      id: 'sup_007',
      code: 'SUP-2026-007',
      name: '常州瑞达紧固件有限公司',
      shortName: '瑞达紧固件',
      category: 'MACHINING',
      grade: 'C',
      status: 'PENDING_REVIEW',
      buyer: '赵倩',
      paymentTerm: 'NET_60',
      currency: 'CNY',
      taxNo: '91320412MA1XK3R55C',
      address: '江苏省常州市武进区遥观镇工业集中区瑞达路 6 号',
      website: '',
      establishedAt: '2017-05-16',
      registeredCapital: 4000000,
      contact: { name: '蒋伟', title: '总经理', phone: '139-6122-3378', email: 'jiangwei@ruida-fastener.example.com' },
      bank: { accountName: '常州瑞达紧固件有限公司', bankName: '江苏银行常州武进支行', accountNo: '3202 1188 0000 6622' },
      qualifications: [
        { id: 'q_061', name: '营业执照', type: 'LICENSE', issuedAt: '2017-05-16', expireAt: '2037-05-15', fileName: '瑞达-营业执照.pdf', fileSize: '1.0 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-12-15T02:00:00', uploadedBy: '赵倩' },
        { id: 'q_062', name: 'ISO9001 质量体系认证', type: 'CERTIFICATE', issuedAt: '2025-08-01', expireAt: '2028-07-31', fileName: '瑞达-ISO9001.pdf', fileSize: '640 KB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-12-15T02:01:00', uploadedBy: '赵倩' },
        { id: 'q_063', name: '紧固件检测报告', type: 'REPORT', issuedAt: '2026-11-20', expireAt: '2027-11-19', fileName: '紧固件检测-202611.pdf', fileSize: '1.8 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-12-15T02:02:00', uploadedBy: '赵倩' }
      ],
      admission: { submittedAt: '2026-12-15T02:30:00', reviewer: '', reviewedAt: '', comment: '新增紧固件二供，替代进口件降本。', round: 1 },
      performance: {
        period: '—',
        score: 0,
        level: '',
        dimensions: { quality: 0, delivery: 0, price: 0, service: 0 },
        evaluatedAt: '',
        evaluator: '',
        trend: 'FLAT'
      },
      metrics: { orderCount: 0, amountYtd: 0, onTimeRate: 0, defectRate: 0, avgLeadTimeDays: 15, lastOrderAt: '' },
      tags: ['二供导入', '待现场审核'],
      remark: '样品已通过尺寸与盐雾测试，等待准入审核。',
      createdAt: '2026-12-10T03:00:00',
      updatedAt: '2026-12-15T02:30:00'
    },
    {
      id: 'sup_008',
      code: 'SUP-2026-008',
      name: '天津北方工业材料有限公司',
      shortName: '北方材料',
      category: 'RAW',
      grade: 'D',
      status: 'FROZEN',
      buyer: '赵倩',
      paymentTerm: 'NET_90',
      currency: 'CNY',
      taxNo: '91120116MA06Y8N12F',
      address: '天津市滨海新区临港经济区渤海 12 路 88 号',
      website: '',
      establishedAt: '2008-03-25',
      registeredCapital: 15000000,
      contact: { name: '李国栋', title: '销售经理', phone: '136-0217-8845', email: 'ligd@bf-material.example.com' },
      bank: { accountName: '天津北方工业材料有限公司', bankName: '中国农业银行天津临港支行', accountNo: '0221 0188 2400 9911' },
      qualifications: [
        { id: 'q_071', name: '营业执照', type: 'LICENSE', issuedAt: '2008-03-25', expireAt: '2028-03-24', fileName: '北方-营业执照.pdf', fileSize: '1.2 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2026-03-02T02:00:00', uploadedBy: '赵倩' },
        { id: 'q_072', name: '材质检测报告', type: 'REPORT', issuedAt: '2025-09-10', expireAt: '2026-09-09', fileName: '材质单-202509.pdf', fileSize: '1.1 MB', fileType: 'pdf', status: 'EXPIRED', uploadedAt: '2026-03-02T02:02:00', uploadedBy: '赵倩' }
      ],
      admission: { submittedAt: '2026-02-20T02:00:00', reviewer: '林清', reviewedAt: '2026-03-03T06:00:00', comment: '历史合格供应商，因来料批次不合格冻结。', round: 3 },
      performance: {
        period: '2026-Q3',
        score: 62.0,
        level: 'D',
        dimensions: { quality: 55, delivery: 68, price: 72, service: 60 },
        evaluatedAt: '2026-09-30T08:00:00',
        evaluator: '赵倩',
        trend: 'DOWN'
      },
      metrics: { orderCount: 12, amountYtd: 860000, onTimeRate: 0.842, defectRate: 0.038, avgLeadTimeDays: 11, lastOrderAt: '2026-11-28' },
      tags: ['质量整改中', '来料不合格'],
      remark: '2026-11 来料抗拉强度不合格，冻结采购并启动质量整改。',
      createdAt: '2024-12-01T02:00:00',
      updatedAt: '2026-11-30T09:00:00',
      frozen: { reason: '2026-11 批次钢材抗拉强度不合格，暂停新订单并启动整改', operator: '林清', at: '2026-11-30T09:00:00' }
    },
    {
      id: 'sup_009',
      code: 'SUP-2026-009',
      name: '无锡华辰精密铸造有限公司',
      shortName: '华辰铸造',
      category: 'MACHINING',
      grade: 'D',
      status: 'BLACKLIST',
      buyer: '周明',
      paymentTerm: 'NET_60',
      currency: 'CNY',
      taxNo: '91320205MA1N8Q7P2L',
      address: '江苏省无锡市锡山区安镇街道工业园华辰路 3 号',
      website: '',
      establishedAt: '2010-06-30',
      registeredCapital: 6000000,
      contact: { name: '吴建平', title: '业务负责人', phone: '137-7100-2288', email: 'wujp@huachen-casting.example.com' },
      bank: { accountName: '无锡华辰精密铸造有限公司', bankName: '无锡农商银行安镇支行', accountNo: '8001 2288 0010 3322' },
      qualifications: [
        { id: 'q_081', name: '营业执照', type: 'LICENSE', issuedAt: '2010-06-30', expireAt: '2030-06-29', fileName: '华辰-营业执照.pdf', fileSize: '1.0 MB', fileType: 'pdf', status: 'VALID', uploadedAt: '2025-05-20T02:00:00', uploadedBy: '周明' }
      ],
      admission: { submittedAt: '2025-05-10T02:00:00', reviewer: '林清', reviewedAt: '2025-05-21T07:00:00', comment: '因交付严重逾期且伪造检测报告，列入黑名单。', round: 2 },
      performance: {
        period: '2026-Q2',
        score: 48.0,
        level: 'D',
        dimensions: { quality: 45, delivery: 40, price: 65, service: 42 },
        evaluatedAt: '2026-06-30T08:00:00',
        evaluator: '周明',
        trend: 'DOWN'
      },
      metrics: { orderCount: 6, amountYtd: 210000, onTimeRate: 0.62, defectRate: 0.086, avgLeadTimeDays: 28, lastOrderAt: '2026-05-20' },
      tags: ['黑名单', '伪造检测报告'],
      remark: '永久停止合作。',
      createdAt: '2025-05-20T02:00:00',
      updatedAt: '2026-06-30T08:00:00',
      blacklist: { reason: '交付严重逾期并伪造材质检测报告，按供应商管理办法列入黑名单', operator: '林清', at: '2026-06-30T08:00:00' }
    },
    {
      id: 'sup_010',
      code: 'SUP-2026-010',
      name: '南京新元办公用品有限公司',
      shortName: '新元办公',
      category: 'OFFICE',
      grade: 'C',
      status: 'DRAFT',
      buyer: '孙悦',
      paymentTerm: 'COD',
      currency: 'CNY',
      taxNo: '91320104MA1MT6K09J',
      address: '江苏省南京市秦淮区中山南路 88 号 3 层',
      website: '',
      establishedAt: '2019-09-09',
      registeredCapital: 1000000,
      contact: { name: '李婧', title: '门店经理', phone: '138-5178-6612', email: 'lijing@xinyuan-office.example.com' },
      bank: { accountName: '南京新元办公用品有限公司', bankName: '南京银行秦淮支行', accountNo: '0101 2288 0033 9911' },
      qualifications: [],
      admission: { submittedAt: '', reviewer: '', reviewedAt: '', comment: '办公用品零星采购备选，草稿待补充资质。', round: 1 },
      performance: {
        period: '—',
        score: 0,
        level: '',
        dimensions: { quality: 0, delivery: 0, price: 0, service: 0 },
        evaluatedAt: '',
        evaluator: '',
        trend: 'FLAT'
      },
      metrics: { orderCount: 0, amountYtd: 0, onTimeRate: 0, defectRate: 0, avgLeadTimeDays: 2, lastOrderAt: '' },
      tags: ['草稿'],
      remark: '待补充营业执照与开户许可证。',
      createdAt: '2026-12-16T06:00:00',
      updatedAt: '2026-12-16T06:00:00'
    }
  ]

  const evaluations = [
    {
      id: 'ev_001',
      supplierId: 'sup_001',
      supplierName: '宁波精工机械有限公司',
      period: '2026-Q4',
      quality: 94,
      delivery: 91,
      price: 88,
      service: 95,
      score: 92.4,
      level: 'A',
      evaluator: '林清',
      evaluatedAt: '2026-12-12T08:00:00',
      comment: '全年交付稳定，联合改善项目推进顺利，维持 A 级。'
    },
    {
      id: 'ev_002',
      supplierId: 'sup_002',
      supplierName: '苏州华芯电子科技有限公司',
      period: '2026-Q4',
      quality: 92,
      delivery: 89,
      price: 86,
      service: 93,
      score: 90.1,
      level: 'A',
      evaluator: '林清',
      evaluatedAt: '2026-12-10T07:30:00',
      comment: 'VMI 库存周转良好，建议 2027 年扩大寄售品类。'
    },
    {
      id: 'ev_003',
      supplierId: 'sup_003',
      supplierName: '上海恒远金属材料有限公司',
      period: '2026-Q4',
      quality: 86,
      delivery: 83,
      price: 88,
      service: 80,
      score: 84.6,
      level: 'B',
      evaluator: '赵倩',
      evaluatedAt: '2026-12-09T03:40:00',
      comment: '价格竞争力较好，交付准时率需提升。'
    },
    {
      id: 'ev_004',
      supplierId: 'sup_004',
      supplierName: '深圳蓝海包装制品有限公司',
      period: '2026-Q4',
      quality: 84,
      delivery: 81,
      price: 83,
      service: 80,
      score: 82.2,
      level: 'B',
      evaluator: '赵倩',
      evaluatedAt: '2026-12-08T06:20:00',
      comment: 'FSC 证书临近到期，需跟进续证。'
    },
    {
      id: 'ev_005',
      supplierId: 'sup_005',
      supplierName: '广州顺捷物流有限公司',
      period: '2026-Q4',
      quality: 88,
      delivery: 89,
      price: 82,
      service: 86,
      score: 86.8,
      level: 'B',
      evaluator: '周明',
      evaluatedAt: '2026-12-11T02:30:00',
      comment: '旺季运力保障到位，建议签订年度框架价。'
    },
    {
      id: 'ev_006',
      supplierId: 'sup_006',
      supplierName: '杭州云帆信息技术有限公司',
      period: '2026-Q4',
      quality: 78,
      delivery: 74,
      price: 80,
      service: 77,
      score: 76.5,
      level: 'C',
      evaluator: '孙悦',
      evaluatedAt: '2026-12-07T05:00:00',
      comment: '工单响应超时 3 次，资质到期未续，限期整改。'
    },
    {
      id: 'ev_007',
      supplierId: 'sup_008',
      supplierName: '天津北方工业材料有限公司',
      period: '2026-Q3',
      quality: 55,
      delivery: 68,
      price: 72,
      service: 60,
      score: 62,
      level: 'D',
      evaluator: '赵倩',
      evaluatedAt: '2026-09-30T08:00:00',
      comment: '来料合格率下降，已冻结。'
    }
  ]

  const warehouses = [
    {
      id: 'wh_001',
      code: 'WH-SH-01',
      name: '上海原料仓',
      type: 'RAW',
      manager: '徐建国',
      phone: '138-1722-0091',
      address: '上海市嘉定区兴顺路 199 号 1 号库',
      status: 'ACTIVE',
      capacity: 12000,
      used: 8620,
      remark: '钢材、板材与型材主仓，配置 5 吨行车。',
      locations: [
        { id: 'loc_0011', code: 'A-01-01', name: 'A 区 01 排 01 位', zone: 'A', type: '货架', capacity: 800, used: 620, status: 'ACTIVE' },
        { id: 'loc_0012', code: 'A-01-02', name: 'A 区 01 排 02 位', zone: 'A', type: '货架', capacity: 800, used: 540, status: 'ACTIVE' },
        { id: 'loc_0013', code: 'B-02-01', name: 'B 区 02 排 01 位', zone: 'B', type: '地堆', capacity: 2000, used: 1580, status: 'ACTIVE' },
        { id: 'loc_0014', code: 'B-02-02', name: 'B 区 02 排 02 位', zone: 'B', type: '地堆', capacity: 2000, used: 300, status: 'LOCKED' }
      ]
    },
    {
      id: 'wh_002',
      code: 'WH-SZ-02',
      name: '苏州电子仓',
      type: 'RAW',
      manager: '顾晓芸',
      phone: '139-6211-7742',
      address: '江苏省苏州市工业园区唯新路 58 号保税库 2 层',
      status: 'ACTIVE',
      capacity: 6000,
      used: 4180,
      remark: '电子元件恒温恒湿库，支持 VMI 寄售。',
      locations: [
        { id: 'loc_0021', code: 'E-01-01', name: 'E 区 01 排 01 位', zone: 'E', type: '恒温货架', capacity: 500, used: 420, status: 'ACTIVE' },
        { id: 'loc_0022', code: 'E-01-02', name: 'E 区 01 排 02 位', zone: 'E', type: '恒温货架', capacity: 500, used: 280, status: 'ACTIVE' },
        { id: 'loc_0023', code: 'E-02-01', name: 'E 区 02 排 01 位', zone: 'E', type: '恒温货架', capacity: 500, used: 160, status: 'ACTIVE' }
      ]
    },
    {
      id: 'wh_003',
      code: 'WH-SH-03',
      name: '上海成品仓',
      type: 'FINISHED',
      manager: '徐建国',
      phone: '138-1722-0091',
      address: '上海市嘉定区兴顺路 199 号 3 号库',
      status: 'ACTIVE',
      capacity: 8000,
      used: 5260,
      remark: '整机与备件发货仓，含待检区与退货区。',
      locations: [
        { id: 'loc_0031', code: 'F-01-01', name: 'F 区 01 排 01 位', zone: 'F', type: '货架', capacity: 1000, used: 760, status: 'ACTIVE' },
        { id: 'loc_0032', code: 'F-01-02', name: 'F 区 01 排 02 位', zone: 'F', type: '货架', capacity: 1000, used: 520, status: 'ACTIVE' },
        { id: 'loc_0033', code: 'R-01-01', name: '退货暂存区', zone: 'R', type: '暂存', capacity: 300, used: 90, status: 'ACTIVE' }
      ]
    },
    {
      id: 'wh_004',
      code: 'WH-GZ-04',
      name: '广州周转仓',
      type: 'TRANSIT',
      manager: '罗志强',
      phone: '135-7020-8819',
      address: '广东省广州市黄埔区港前路 66 号物流园 C 座',
      status: 'ACTIVE',
      capacity: 4000,
      used: 2140,
      remark: '华南区域中转与越库作业。',
      locations: [
        { id: 'loc_0041', code: 'T-01-01', name: 'T 区 01 排 01 位', zone: 'T', type: '地堆', capacity: 1200, used: 860, status: 'ACTIVE' },
        { id: 'loc_0042', code: 'T-01-02', name: 'T 区 01 排 02 位', zone: 'T', type: '地堆', capacity: 1200, used: 640, status: 'ACTIVE' }
      ]
    }
  ]

  const materials = [
    { id: 'mat_001', code: 'RM-STEEL-001', name: '冷轧钢板', spec: 'SPCC 1.5mm × 1250mm × 2500mm', category: 'RAW', unit: '张', abcClass: 'A', safetyStock: 320, minOrderQty: 200, leadTimeDays: 7, standardCost: 286, status: 'ACTIVE', defaultWarehouseId: 'wh_001', supplierId: 'sup_003', supplierName: '上海恒远金属材料有限公司', barcode: '6901234500011', createdAt: '2025-03-01' },
    { id: 'mat_002', code: 'RM-STEEL-002', name: '不锈钢板', spec: 'SUS304 2.0mm × 1219mm × 2438mm', category: 'RAW', unit: '张', abcClass: 'A', safetyStock: 180, minOrderQty: 100, leadTimeDays: 9, standardCost: 642, status: 'ACTIVE', defaultWarehouseId: 'wh_001', supplierId: 'sup_003', supplierName: '上海恒远金属材料有限公司', barcode: '6901234500028', createdAt: '2025-03-01' },
    { id: 'mat_003', code: 'PT-MOTOR-010', name: '伺服电机', spec: '750W · 3000rpm · 带制动', category: 'PART', unit: '台', abcClass: 'A', safetyStock: 60, minOrderQty: 30, leadTimeDays: 21, standardCost: 1680, status: 'ACTIVE', defaultWarehouseId: 'wh_002', supplierId: 'sup_002', supplierName: '苏州华芯电子科技有限公司', barcode: '6901234500035', createdAt: '2025-04-12' },
    { id: 'mat_004', code: 'PT-SENSOR-021', name: '光电传感器', spec: 'PNP 常开 · 检测距离 300mm', category: 'PART', unit: '只', abcClass: 'B', safetyStock: 240, minOrderQty: 100, leadTimeDays: 12, standardCost: 86, status: 'ACTIVE', defaultWarehouseId: 'wh_002', supplierId: 'sup_002', supplierName: '苏州华芯电子科技有限公司', barcode: '6901234500042', createdAt: '2025-04-12' },
    { id: 'mat_005', code: 'PT-BEARING-032', name: '深沟球轴承', spec: '6205-2RS · 内径 25mm', category: 'PART', unit: '套', abcClass: 'B', safetyStock: 400, minOrderQty: 200, leadTimeDays: 10, standardCost: 32, status: 'ACTIVE', defaultWarehouseId: 'wh_001', supplierId: 'sup_001', supplierName: '宁波精工机械有限公司', barcode: '6901234500059', createdAt: '2025-05-06' },
    { id: 'mat_006', code: 'PT-FASTENER-045', name: '内六角螺栓', spec: 'M8 × 30 · 12.9 级 · 发黑', category: 'PART', unit: '盒', abcClass: 'C', safetyStock: 150, minOrderQty: 100, leadTimeDays: 15, standardCost: 58, status: 'ACTIVE', defaultWarehouseId: 'wh_001', supplierId: 'sup_007', supplierName: '常州瑞达紧固件有限公司', barcode: '6901234500066', createdAt: '2026-12-15' },
    { id: 'mat_007', code: 'PK-CARTON-070', name: '五层瓦楞纸箱', spec: '600 × 400 × 350mm · 双瓦', category: 'PACKAGE', unit: '个', abcClass: 'C', safetyStock: 1200, minOrderQty: 500, leadTimeDays: 5, standardCost: 8.6, status: 'ACTIVE', defaultWarehouseId: 'wh_003', supplierId: 'sup_004', supplierName: '深圳蓝海包装制品有限公司', barcode: '6901234500073', createdAt: '2025-07-01' },
    { id: 'mat_008', code: 'PK-FOAM-081', name: 'EPE 缓冲棉', spec: '30mm × 1000mm × 2000mm', category: 'PACKAGE', unit: '张', abcClass: 'C', safetyStock: 300, minOrderQty: 200, leadTimeDays: 4, standardCost: 12.4, status: 'ACTIVE', defaultWarehouseId: 'wh_003', supplierId: 'sup_004', supplierName: '深圳蓝海包装制品有限公司', barcode: '6901234500080', createdAt: '2025-07-01' },
    { id: 'mat_009', code: 'CS-GLOVE-091', name: '防割手套', spec: '5 级防割 · 均码', category: 'CONSUMABLE', unit: '双', abcClass: 'C', safetyStock: 500, minOrderQty: 300, leadTimeDays: 3, standardCost: 9.8, status: 'ACTIVE', defaultWarehouseId: 'wh_001', supplierId: 'sup_010', supplierName: '南京新元办公用品有限公司', barcode: '6901234500097', createdAt: '2025-09-01' },
    { id: 'mat_010', code: 'FG-ROBOT-100', name: '六轴协作机器人', spec: '负载 12kg · 臂展 1300mm', category: 'PART', unit: '台', abcClass: 'A', safetyStock: 8, minOrderQty: 2, leadTimeDays: 45, standardCost: 128000, status: 'ACTIVE', defaultWarehouseId: 'wh_003', supplierId: 'sup_001', supplierName: '宁波精工机械有限公司', barcode: '6901234500103', createdAt: '2025-10-10' }
  ]

  const stock = [
    { id: 'st_001', materialId: 'mat_001', warehouseId: 'wh_001', locationId: 'loc_0011', onHand: 426, reserved: 86, inTransit: 200, movingAvgCost: 281.42, lastInCost: 279.8, safetyStock: 320, updatedAt: '2026-12-17T09:20:00' },
    { id: 'st_002', materialId: 'mat_002', warehouseId: 'wh_001', locationId: 'loc_0013', onHand: 214, reserved: 24, inTransit: 100, movingAvgCost: 638.75, lastInCost: 645.0, safetyStock: 180, updatedAt: '2026-12-16T05:10:00' },
    { id: 'st_003', materialId: 'mat_003', warehouseId: 'wh_002', locationId: 'loc_0021', onHand: 38, reserved: 12, inTransit: 30, movingAvgCost: 1662.4, lastInCost: 1680, safetyStock: 60, updatedAt: '2026-12-17T02:40:00' },
    { id: 'st_004', materialId: 'mat_004', warehouseId: 'wh_002', locationId: 'loc_0022', onHand: 186, reserved: 40, inTransit: 100, movingAvgCost: 84.6, lastInCost: 86, safetyStock: 240, updatedAt: '2026-12-16T08:30:00' },
    { id: 'st_005', materialId: 'mat_005', warehouseId: 'wh_001', locationId: 'loc_0012', onHand: 512, reserved: 60, inTransit: 0, movingAvgCost: 31.28, lastInCost: 32, safetyStock: 400, updatedAt: '2026-12-15T03:20:00' },
    { id: 'st_006', materialId: 'mat_006', warehouseId: 'wh_001', locationId: 'loc_0014', onHand: 96, reserved: 0, inTransit: 100, movingAvgCost: 57.2, lastInCost: 58, safetyStock: 150, updatedAt: '2026-12-18T01:10:00' },
    { id: 'st_007', materialId: 'mat_007', warehouseId: 'wh_003', locationId: 'loc_0031', onHand: 1680, reserved: 320, inTransit: 0, movingAvgCost: 8.42, lastInCost: 8.6, safetyStock: 1200, updatedAt: '2026-12-16T09:00:00' },
    { id: 'st_008', materialId: 'mat_008', warehouseId: 'wh_003', locationId: 'loc_0032', onHand: 268, reserved: 30, inTransit: 200, movingAvgCost: 12.18, lastInCost: 12.4, safetyStock: 300, updatedAt: '2026-12-14T06:00:00' },
    { id: 'st_009', materialId: 'mat_009', warehouseId: 'wh_001', locationId: 'loc_0012', onHand: 620, reserved: 120, inTransit: 300, movingAvgCost: 9.65, lastInCost: 9.8, safetyStock: 500, updatedAt: '2026-12-17T07:30:00' },
    { id: 'st_010', materialId: 'mat_010', warehouseId: 'wh_003', locationId: 'loc_0033', onHand: 6, reserved: 2, inTransit: 4, movingAvgCost: 126400, lastInCost: 128000, safetyStock: 8, updatedAt: '2026-12-12T02:00:00' },
    { id: 'st_011', materialId: 'mat_003', warehouseId: 'wh_004', locationId: 'loc_0041', onHand: 14, reserved: 0, inTransit: 0, movingAvgCost: 1671.8, lastInCost: 1668, safetyStock: 60, updatedAt: '2026-12-11T04:00:00' },
    { id: 'st_012', materialId: 'mat_005', warehouseId: 'wh_004', locationId: 'loc_0042', onHand: 88, reserved: 0, inTransit: 0, movingAvgCost: 31.5, lastInCost: 31.8, safetyStock: 400, updatedAt: '2026-12-10T03:00:00' }
  ]

  const movements = [
    { id: 'mv_001', no: 'MV-20261218-001', type: 'INBOUND', date: '2026-12-18', warehouseId: 'wh_001', materialId: 'mat_006', quantity: 96, unit: '盒', unitCost: 57.2, amount: 5491.2, operator: '徐建国', sourceNo: 'PO-2026-0088', remark: '紧固件首批到货入库', status: 'DONE' },
    { id: 'mv_002', no: 'MV-20261217-006', type: 'OUTBOUND', date: '2026-12-17', warehouseId: 'wh_003', materialId: 'mat_007', quantity: 240, unit: '个', unitCost: 8.42, amount: 2020.8, operator: '徐建国', sourceNo: 'SO-2026-1024', remark: '华南客户发货领用', status: 'DONE' },
    { id: 'mv_003', no: 'MV-20261217-004', type: 'TRANSFER', date: '2026-12-17', warehouseId: 'wh_001', targetWarehouseId: 'wh_004', materialId: 'mat_005', quantity: 80, unit: '套', unitCost: 31.28, amount: 2502.4, operator: '罗志强', sourceNo: 'TR-2026-0031', remark: '华南周转仓补货', status: 'DONE' },
    { id: 'mv_004', no: 'MV-20261216-011', type: 'INBOUND', date: '2026-12-16', warehouseId: 'wh_002', materialId: 'mat_004', quantity: 120, unit: '只', unitCost: 84.6, amount: 10152, operator: '顾晓芸', sourceNo: 'PO-2026-0086', remark: '传感器到货质检合格', status: 'DONE' },
    { id: 'mv_005', no: 'MV-20261216-003', type: 'OUTBOUND', date: '2026-12-16', warehouseId: 'wh_001', materialId: 'mat_001', quantity: 60, unit: '张', unitCost: 281.42, amount: 16885.2, operator: '徐建国', sourceNo: 'MO-2026-0451', remark: '生产工单领料', status: 'DONE' },
    { id: 'mv_006', no: 'MV-20261215-009', type: 'ADJUST', date: '2026-12-15', warehouseId: 'wh_003', materialId: 'mat_008', quantity: -12, unit: '张', unitCost: 12.18, amount: -146.16, operator: '徐建国', sourceNo: 'ST-2026-007', remark: '盘点差异调减（破损）', status: 'DONE' },
    { id: 'mv_007', no: 'MV-20261215-002', type: 'OUTBOUND', date: '2026-12-15', warehouseId: 'wh_002', materialId: 'mat_003', quantity: 10, unit: '台', unitCost: 1662.4, amount: 16624, operator: '顾晓芸', sourceNo: 'MO-2026-0448', remark: '装配线领用', status: 'DONE' },
    { id: 'mv_008', no: 'MV-20261214-005', type: 'INBOUND', date: '2026-12-14', warehouseId: 'wh_001', materialId: 'mat_001', quantity: 200, unit: '张', unitCost: 279.8, amount: 55960, operator: '徐建国', sourceNo: 'PO-2026-0085', remark: '冷轧板到货入库', status: 'DONE' },
    { id: 'mv_009', no: 'MV-20261213-007', type: 'RETURN', date: '2026-12-13', warehouseId: 'wh_001', materialId: 'mat_002', quantity: -8, unit: '张', unitCost: 638.75, amount: -5110, operator: '徐建国', sourceNo: 'RT-2026-0012', remark: '不锈钢板表面划伤退货', status: 'DONE' },
    { id: 'mv_010', no: 'MV-20261212-001', type: 'TRANSFER', date: '2026-12-12', warehouseId: 'wh_002', targetWarehouseId: 'wh_003', materialId: 'mat_004', quantity: 40, unit: '只', unitCost: 84.6, amount: 3384, operator: '顾晓芸', sourceNo: 'TR-2026-0030', remark: '成品仓备件移库', status: 'DONE' }
  ]

  const requisitions = [
    {
      id: 'pr_001',
      no: 'PR-2026-0121',
      department: '制造中心 / 装配一部',
      requester: '顾伟',
      priority: 'HIGH',
      status: 'PENDING_APPROVAL',
      needByDate: '2026-12-28',
      createdAt: '2026-12-16T02:30:00',
      submittedAt: '2026-12-16T03:00:00',
      purpose: 'Q1 机器人产线扩产备料',
      budget: 320000,
      currency: 'CNY',
      approver: '',
      approvedAt: '',
      comment: '伺服电机与传感器库存低于安全库存，需在月底前到货。',
      lines: [
        { id: 'prl_0011', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', spec: '750W · 3000rpm · 带制动', unit: '台', quantity: 40, estimatedPrice: 1680, amount: 67200 },
        { id: 'prl_0012', materialId: 'mat_004', materialCode: 'PT-SENSOR-021', materialName: '光电传感器', spec: 'PNP 常开 · 检测距离 300mm', unit: '只', quantity: 300, estimatedPrice: 86, amount: 25800 }
      ]
    },
    {
      id: 'pr_002',
      no: 'PR-2026-0120',
      department: '制造中心 / 钣金车间',
      requester: '钱海',
      priority: 'MEDIUM',
      status: 'APPROVED',
      needByDate: '2027-01-08',
      createdAt: '2026-12-15T06:20:00',
      submittedAt: '2026-12-15T06:40:00',
      purpose: '冷轧板安全库存补货',
      budget: 180000,
      currency: 'CNY',
      approver: '林清',
      approvedAt: '2026-12-15T09:10:00',
      comment: '按季度框架协议执行，价格随行就市。',
      lines: [
        { id: 'prl_0021', materialId: 'mat_001', materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', spec: 'SPCC 1.5mm × 1250mm × 2500mm', unit: '张', quantity: 200, estimatedPrice: 286, amount: 57200 },
        { id: 'prl_0022', materialId: 'mat_002', materialCode: 'RM-STEEL-002', materialName: '不锈钢板', spec: 'SUS304 2.0mm × 1219mm × 2438mm', unit: '张', quantity: 100, estimatedPrice: 642, amount: 64200 }
      ]
    },
    {
      id: 'pr_003',
      no: 'PR-2026-0119',
      department: '综合管理部',
      requester: '李婧',
      priority: 'LOW',
      status: 'DRAFT',
      needByDate: '2027-01-15',
      createdAt: '2026-12-14T08:00:00',
      submittedAt: '',
      purpose: '办公区低值易耗补充',
      budget: 32000,
      currency: 'CNY',
      approver: '',
      approvedAt: '',
      comment: '待补充明细后提交。',
      lines: [
        { id: 'prl_0031', materialId: 'mat_009', materialCode: 'CS-GLOVE-091', materialName: '防割手套', spec: '5 级防割 · 均码', unit: '双', quantity: 800, estimatedPrice: 9.8, amount: 7840 }
      ]
    },
    {
      id: 'pr_004',
      no: 'PR-2026-0118',
      department: '制造中心 / 装配二部',
      requester: '孙浩',
      priority: 'HIGH',
      status: 'CONVERTED',
      needByDate: '2026-12-22',
      createdAt: '2026-12-11T03:20:00',
      submittedAt: '2026-12-11T03:40:00',
      purpose: '紧固件二供导入验证批量',
      budget: 56000,
      currency: 'CNY',
      approver: '林清',
      approvedAt: '2026-12-11T07:20:00',
      comment: '已转采购订单 PO-2026-0088。',
      lines: [
        { id: 'prl_0041', materialId: 'mat_006', materialCode: 'PT-FASTENER-045', materialName: '内六角螺栓', spec: 'M8 × 30 · 12.9 级 · 发黑', unit: '盒', quantity: 100, estimatedPrice: 58, amount: 5800 }
      ]
    },
    {
      id: 'pr_005',
      no: 'PR-2026-0117',
      department: '制造中心 / 设备部',
      requester: '吴磊',
      priority: 'MEDIUM',
      status: 'APPROVED',
      needByDate: '2027-02-10',
      createdAt: '2026-12-10T01:30:00',
      submittedAt: '2026-12-10T02:00:00',
      purpose: '协作机器人产线扩容',
      budget: 400000,
      currency: 'CNY',
      approver: '林清',
      approvedAt: '2026-12-10T06:30:00',
      comment: '资本性支出，需按技改预算执行。',
      lines: [
        { id: 'prl_0051', materialId: 'mat_010', materialCode: 'FG-ROBOT-100', materialName: '六轴协作机器人', spec: '负载 12kg · 臂展 1300mm', unit: '台', quantity: 3, estimatedPrice: 128000, amount: 384000 }
      ]
    },
    {
      id: 'pr_006',
      no: 'PR-2026-0116',
      department: '供应链中心 / 仓储组',
      requester: '徐建国',
      priority: 'LOW',
      status: 'REJECTED',
      needByDate: '2026-12-30',
      createdAt: '2026-12-09T05:00:00',
      submittedAt: '2026-12-09T05:20:00',
      purpose: '包装耗材一次性备货',
      budget: 90000,
      currency: 'CNY',
      approver: '林清',
      approvedAt: '2026-12-09T08:00:00',
      comment: '库存仍可覆盖两个月需求，暂缓采购。',
      lines: [
        { id: 'prl_0061', materialId: 'mat_007', materialCode: 'PK-CARTON-070', materialName: '五层瓦楞纸箱', spec: '600 × 400 × 350mm · 双瓦', unit: '个', quantity: 5000, estimatedPrice: 8.6, amount: 43000 }
      ]
    }
  ]

  const rfqs = [
    {
      id: 'rfq_001',
      no: 'RFQ-2026-0042',
      title: '伺服电机 40 台年度框架询价',
      materialSummary: '伺服电机 750W · 40 台',
      buyer: '周明',
      status: 'COMPARING',
      deadline: '2026-12-22',
      createdAt: '2026-12-15T02:00:00',
      remark: '要求提供 12 个月质保与 15 天交付承诺。',
      awardSupplierId: '',
      awardReason: '',
      quotes: [
        { id: 'rq_0011', supplierId: 'sup_002', supplierName: '苏州华芯电子科技有限公司', unitPrice: 1650, totalPrice: 66000, leadTimeDays: 18, paymentTerm: 'NET_30', taxRate: 0.13, validUntil: '2027-01-15', score: 91, remark: '含 12 个月质保，支持 VMI 寄售', selected: false },
        { id: 'rq_0012', supplierId: 'sup_001', supplierName: '宁波精工机械有限公司', unitPrice: 1688, totalPrice: 67520, leadTimeDays: 12, paymentTerm: 'NET_60', taxRate: 0.13, validUntil: '2027-01-10', score: 89, remark: '交付最快，价格略高', selected: false },
        { id: 'rq_0013', supplierId: 'sup_006', supplierName: '杭州云帆信息技术有限公司', unitPrice: 1720, totalPrice: 68800, leadTimeDays: 25, paymentTerm: 'NET_30', taxRate: 0.13, validUntil: '2026-12-31', score: 78, remark: '仅提供代理品牌，交付周期长', selected: false }
      ]
    },
    {
      id: 'rfq_002',
      no: 'RFQ-2026-0041',
      title: '冷轧钢板与不锈钢板季度询价',
      materialSummary: '冷轧板 200 张 / 不锈钢板 100 张',
      buyer: '赵倩',
      status: 'OPEN',
      deadline: '2026-12-20',
      createdAt: '2026-12-14T06:00:00',
      remark: '按季度锁价，允许分批交付。',
      awardSupplierId: '',
      awardReason: '',
      quotes: [
        { id: 'rq_0021', supplierId: 'sup_003', supplierName: '上海恒远金属材料有限公司', unitPrice: 281, totalPrice: 120400, leadTimeDays: 7, paymentTerm: 'NET_60', taxRate: 0.13, validUntil: '2027-03-31', score: 87, remark: '季度锁价，含运费', selected: false },
        { id: 'rq_0022', supplierId: 'sup_008', supplierName: '天津北方工业材料有限公司', unitPrice: 276, totalPrice: 119600, leadTimeDays: 11, paymentTerm: 'NET_90', taxRate: 0.13, validUntil: '2026-12-31', score: 62, remark: '价格最低但处于冻结状态', selected: false }
      ]
    },
    {
      id: 'rfq_003',
      no: 'RFQ-2026-0040',
      title: '包装耗材年度询价',
      materialSummary: '瓦楞纸箱 12000 个 / EPE 缓冲棉 2000 张',
      buyer: '赵倩',
      status: 'AWARDED',
      deadline: '2026-12-05',
      createdAt: '2026-11-28T03:00:00',
      remark: '已定标蓝海包装，2027 年执行。',
      awardSupplierId: 'sup_004',
      awardReason: '综合评分最高，FSC 认证齐全，支持 JIT 分批送货。',
      quotes: [
        { id: 'rq_0031', supplierId: 'sup_004', supplierName: '深圳蓝海包装制品有限公司', unitPrice: 8.4, totalPrice: 125600, leadTimeDays: 5, paymentTerm: 'NET_30', taxRate: 0.13, validUntil: '2027-12-31', score: 88, remark: '含版费减免与 JIT 配送', selected: true },
        { id: 'rq_0032', supplierId: 'sup_010', supplierName: '南京新元办公用品有限公司', unitPrice: 9.1, totalPrice: 134800, leadTimeDays: 3, paymentTerm: 'COD', taxRate: 0.13, validUntil: '2026-12-31', score: 74, remark: '交付快但无 FSC 认证', selected: false }
      ]
    },
    {
      id: 'rfq_004',
      no: 'RFQ-2026-0039',
      title: '深沟球轴承补充询价',
      materialSummary: '深沟球轴承 6205-2RS · 600 套',
      buyer: '周明',
      status: 'DRAFT',
      deadline: '2026-12-28',
      createdAt: '2026-12-17T01:00:00',
      remark: '待补充供应商邀请名单。',
      awardSupplierId: '',
      awardReason: '',
      quotes: []
    }
  ]

  const purchaseOrders = [
    {
      id: 'po_001',
      no: 'PO-2026-0088',
      supplierId: 'sup_007',
      supplierName: '常州瑞达紧固件有限公司',
      status: 'APPROVED',
      orderDate: '2026-12-16',
      expectedDate: '2026-12-24',
      buyer: '赵倩',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_001',
      warehouseName: '上海原料仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_60',
      sourceRequisitionNo: 'PR-2026-0118',
      totalAmount: 5800,
      taxAmount: 754,
      amountWithTax: 6554,
      receivedQuantity: 0,
      remark: '紧固件二供首批订单，到货全检。',
      createdAt: '2026-12-16T07:00:00',
      lines: [
        { id: 'pol_0011', materialId: 'mat_006', materialCode: 'PT-FASTENER-045', materialName: '内六角螺栓', spec: 'M8 × 30 · 12.9 级 · 发黑', unit: '盒', quantity: 100, receivedQty: 0, returnedQty: 0, unitPrice: 58, amount: 5800, priceSource: 'RFQ-2026-0040' }
      ],
      approvals: [
        { node: '采购经理审批', approver: '林清', status: 'PENDING', at: '', comment: '' }
      ],
      receipts: []
    },
    {
      id: 'po_002',
      no: 'PO-2026-0087',
      supplierId: 'sup_003',
      supplierName: '上海恒远金属材料有限公司',
      status: 'PARTIAL_RECEIVED',
      orderDate: '2026-12-12',
      expectedDate: '2026-12-19',
      buyer: '赵倩',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_001',
      warehouseName: '上海原料仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_60',
      sourceRequisitionNo: 'PR-2026-0120',
      totalAmount: 121400,
      taxAmount: 15782,
      amountWithTax: 137182,
      receivedQuantity: 200,
      remark: '季度框架协议分批交付，首批 200 张已入库。',
      createdAt: '2026-12-12T03:00:00',
      lines: [
        { id: 'pol_0021', materialId: 'mat_001', materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', spec: 'SPCC 1.5mm × 1250mm × 2500mm', unit: '张', quantity: 200, receivedQty: 200, returnedQty: 0, unitPrice: 281, amount: 56200, priceSource: '框架协议 2026-Q4' },
        { id: 'pol_0022', materialId: 'mat_002', materialCode: 'RM-STEEL-002', materialName: '不锈钢板', spec: 'SUS304 2.0mm × 1219mm × 2438mm', unit: '张', quantity: 100, receivedQty: 0, returnedQty: 0, unitPrice: 652, amount: 65200, priceSource: '框架协议 2026-Q4' }
      ],
      approvals: [
        { node: '采购经理审批', approver: '林清', status: 'APPROVED', at: '2026-12-12T06:20:00', comment: '框架协议内执行，同意下单。' }
      ],
      receipts: [
        { id: 'rc_001', no: 'RC-2026-0142', type: 'RECEIPT', date: '2026-12-14', warehouseName: '上海原料仓', operator: '徐建国', remark: '首批冷轧板到货，质检合格。', lines: [{ materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', quantity: 200, unit: '张' }] }
      ]
    },
    {
      id: 'po_003',
      no: 'PO-2026-0086',
      supplierId: 'sup_002',
      supplierName: '苏州华芯电子科技有限公司',
      status: 'RECEIVED',
      orderDate: '2026-12-08',
      expectedDate: '2026-12-16',
      buyer: '周明',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_002',
      warehouseName: '苏州电子仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_30',
      sourceRequisitionNo: 'PR-2026-0119',
      totalAmount: 27120,
      taxAmount: 3525.6,
      amountWithTax: 30645.6,
      receivedQuantity: 300,
      remark: '传感器与电机备件，已全部收货。',
      createdAt: '2026-12-08T02:30:00',
      lines: [
        { id: 'pol_0031', materialId: 'mat_004', materialCode: 'PT-SENSOR-021', materialName: '光电传感器', spec: 'PNP 常开 · 检测距离 300mm', unit: '只', quantity: 300, receivedQty: 300, returnedQty: 0, unitPrice: 86, amount: 25800, priceSource: '价格库 2026-12' },
        { id: 'pol_0032', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', spec: '750W · 3000rpm · 带制动', unit: '台', quantity: 2, receivedQty: 2, returnedQty: 1, unitPrice: 660, amount: 1320, priceSource: '价格库 2026-12' }
      ],
      approvals: [
        { node: '采购经理审批', approver: '林清', status: 'APPROVED', at: '2026-12-08T05:00:00', comment: '框架内补货，同意。' }
      ],
      receipts: [
        { id: 'rc_002', no: 'RC-2026-0138', type: 'RECEIPT', date: '2026-12-16', warehouseName: '苏州电子仓', operator: '顾晓芸', remark: '全部到货，抽检合格。', lines: [{ materialCode: 'PT-SENSOR-021', materialName: '光电传感器', quantity: 300, unit: '只' }, { materialCode: 'PT-MOTOR-010', materialName: '伺服电机', quantity: 2, unit: '台' }] },
        { id: 'rc_003', no: 'RC-2026-0139', type: 'RETURN', date: '2026-12-16', warehouseName: '苏州电子仓', operator: '顾晓芸', remark: '1 台电机外观磕碰退货。', lines: [{ materialCode: 'PT-MOTOR-010', materialName: '伺服电机', quantity: 1, unit: '台' }] }
      ]
    },
    {
      id: 'po_004',
      no: 'PO-2026-0085',
      supplierId: 'sup_001',
      supplierName: '宁波精工机械有限公司',
      status: 'PENDING_APPROVAL',
      orderDate: '2026-12-17',
      expectedDate: '2027-01-06',
      buyer: '周明',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_003',
      warehouseName: '上海成品仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_60',
      sourceRequisitionNo: 'PR-2026-0117',
      totalAmount: 384000,
      taxAmount: 49920,
      amountWithTax: 433920,
      receivedQuantity: 0,
      remark: '协作机器人技改项目，需按资本性支出审批。',
      createdAt: '2026-12-17T02:00:00',
      lines: [
        { id: 'pol_0041', materialId: 'mat_010', materialCode: 'FG-ROBOT-100', materialName: '六轴协作机器人', spec: '负载 12kg · 臂展 1300mm', unit: '台', quantity: 3, receivedQty: 0, returnedQty: 0, unitPrice: 128000, amount: 384000, priceSource: 'RFQ-2026-0042' }
      ],
      approvals: [
        { node: '采购经理审批', approver: '林清', status: 'PENDING', at: '', comment: '' },
        { node: '财务总监审批', approver: '陈涛', status: 'WAITING', at: '', comment: '' }
      ],
      receipts: []
    },
    {
      id: 'po_005',
      no: 'PO-2026-0084',
      supplierId: 'sup_004',
      supplierName: '深圳蓝海包装制品有限公司',
      status: 'DRAFT',
      orderDate: '2026-12-18',
      expectedDate: '2026-12-26',
      buyer: '赵倩',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_003',
      warehouseName: '上海成品仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_30',
      sourceRequisitionNo: '',
      totalAmount: 16800,
      taxAmount: 2184,
      amountWithTax: 18984,
      receivedQuantity: 0,
      remark: '2027 年包装耗材首单，待提交。',
      createdAt: '2026-12-18T01:20:00',
      lines: [
        { id: 'pol_0051', materialId: 'mat_007', materialCode: 'PK-CARTON-070', materialName: '五层瓦楞纸箱', spec: '600 × 400 × 350mm · 双瓦', unit: '个', quantity: 2000, receivedQty: 0, returnedQty: 0, unitPrice: 8.4, amount: 16800, priceSource: 'RFQ-2026-0040' }
      ],
      approvals: [],
      receipts: []
    },
    {
      id: 'po_006',
      no: 'PO-2026-0083',
      supplierId: 'sup_008',
      supplierName: '天津北方工业材料有限公司',
      status: 'REJECTED',
      orderDate: '2026-12-05',
      expectedDate: '2026-12-15',
      buyer: '赵倩',
      department: '供应链中心 / 采购组',
      warehouseId: 'wh_001',
      warehouseName: '上海原料仓',
      currency: 'CNY',
      taxRate: 0.13,
      paymentTerm: 'NET_90',
      sourceRequisitionNo: '',
      totalAmount: 55200,
      taxAmount: 7176,
      amountWithTax: 62376,
      receivedQuantity: 0,
      remark: '供应商处于冻结状态，审批驳回。',
      createdAt: '2026-12-05T02:00:00',
      lines: [
        { id: 'pol_0061', materialId: 'mat_002', materialCode: 'RM-STEEL-002', materialName: '不锈钢板', spec: 'SUS304 2.0mm × 1219mm × 2438mm', unit: '张', quantity: 100, receivedQty: 0, returnedQty: 0, unitPrice: 552, amount: 55200, priceSource: '历史价 2026-11' }
      ],
      approvals: [
        { node: '采购经理审批', approver: '林清', status: 'REJECTED', at: '2026-12-05T07:40:00', comment: '供应商已冻结，且来料质量未完成整改。' }
      ],
      receipts: []
    }
  ]

  const priceLibrary = [
    { id: 'pl_001', materialId: 'mat_001', materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', spec: 'SPCC 1.5mm × 1250mm × 2500mm', unit: '张', supplierId: 'sup_003', supplierName: '上海恒远金属材料有限公司', price: 281, currency: 'CNY', taxRate: 0.13, source: '框架协议 2026-Q4', effectiveFrom: '2026-10-01', effectiveTo: '2026-12-31', updatedAt: '2026-12-12' },
    { id: 'pl_002', materialId: 'mat_002', materialCode: 'RM-STEEL-002', materialName: '不锈钢板', spec: 'SUS304 2.0mm × 1219mm × 2438mm', unit: '张', supplierId: 'sup_003', supplierName: '上海恒远金属材料有限公司', price: 652, currency: 'CNY', taxRate: 0.13, source: '框架协议 2026-Q4', effectiveFrom: '2026-10-01', effectiveTo: '2026-12-31', updatedAt: '2026-12-12' },
    { id: 'pl_003', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', spec: '750W · 3000rpm · 带制动', unit: '台', supplierId: 'sup_002', supplierName: '苏州华芯电子科技有限公司', price: 1650, currency: 'CNY', taxRate: 0.13, source: 'RFQ-2026-0042 报价', effectiveFrom: '2026-12-15', effectiveTo: '2027-03-14', updatedAt: '2026-12-15' },
    { id: 'pl_004', materialId: 'mat_004', materialCode: 'PT-SENSOR-021', materialName: '光电传感器', spec: 'PNP 常开 · 检测距离 300mm', unit: '只', supplierId: 'sup_002', supplierName: '苏州华芯电子科技有限公司', price: 86, currency: 'CNY', taxRate: 0.13, source: 'PO-2026-0086', effectiveFrom: '2026-12-08', effectiveTo: '2027-03-07', updatedAt: '2026-12-08' },
    { id: 'pl_005', materialId: 'mat_005', materialCode: 'PT-BEARING-032', materialName: '深沟球轴承', spec: '6205-2RS · 内径 25mm', unit: '套', supplierId: 'sup_001', supplierName: '宁波精工机械有限公司', price: 31.5, currency: 'CNY', taxRate: 0.13, source: '价格库 2026-11', effectiveFrom: '2026-11-01', effectiveTo: '2027-01-31', updatedAt: '2026-11-05' },
    { id: 'pl_006', materialId: 'mat_006', materialCode: 'PT-FASTENER-045', materialName: '内六角螺栓', spec: 'M8 × 30 · 12.9 级 · 发黑', unit: '盒', supplierId: 'sup_007', supplierName: '常州瑞达紧固件有限公司', price: 58, currency: 'CNY', taxRate: 0.13, source: 'PO-2026-0088', effectiveFrom: '2026-12-16', effectiveTo: '2027-06-15', updatedAt: '2026-12-16' },
    { id: 'pl_007', materialId: 'mat_007', materialCode: 'PK-CARTON-070', materialName: '五层瓦楞纸箱', spec: '600 × 400 × 350mm · 双瓦', unit: '个', supplierId: 'sup_004', supplierName: '深圳蓝海包装制品有限公司', price: 8.4, currency: 'CNY', taxRate: 0.13, source: 'RFQ-2026-0040 定标价', effectiveFrom: '2027-01-01', effectiveTo: '2027-12-31', updatedAt: '2026-12-05' },
    { id: 'pl_008', materialId: 'mat_008', materialCode: 'PK-FOAM-081', materialName: 'EPE 缓冲棉', spec: '30mm × 1000mm × 2000mm', unit: '张', supplierId: 'sup_004', supplierName: '深圳蓝海包装制品有限公司', price: 12.4, currency: 'CNY', taxRate: 0.13, source: 'PO-2026-0079', effectiveFrom: '2026-09-01', effectiveTo: '2027-02-28', updatedAt: '2026-09-01' },
    { id: 'pl_009', materialId: 'mat_009', materialCode: 'CS-GLOVE-091', materialName: '防割手套', spec: '5 级防割 · 均码', unit: '双', supplierId: 'sup_010', supplierName: '南京新元办公用品有限公司', price: 9.8, currency: 'CNY', taxRate: 0.13, source: '询价 2026-12', effectiveFrom: '2026-12-01', effectiveTo: '2027-05-31', updatedAt: '2026-12-01' },
    { id: 'pl_010', materialId: 'mat_010', materialCode: 'FG-ROBOT-100', materialName: '六轴协作机器人', spec: '负载 12kg · 臂展 1300mm', unit: '台', supplierId: 'sup_001', supplierName: '宁波精工机械有限公司', price: 128000, currency: 'CNY', taxRate: 0.13, source: '技改项目报价', effectiveFrom: '2026-12-17', effectiveTo: '2027-06-30', updatedAt: '2026-12-17' }
  ]

  const priceHistory = {
    mat_001: [
      { date: '2026-12-12', price: 281, supplierName: '上海恒远金属材料有限公司', source: '框架协议' },
      { date: '2026-10-01', price: 288, supplierName: '上海恒远金属材料有限公司', source: '框架协议' },
      { date: '2026-07-01', price: 296, supplierName: '上海恒远金属材料有限公司', source: '框架协议' },
      { date: '2026-04-01', price: 305, supplierName: '天津北方工业材料有限公司', source: '询价' }
    ],
    mat_003: [
      { date: '2026-12-15', price: 1650, supplierName: '苏州华芯电子科技有限公司', source: 'RFQ 报价' },
      { date: '2026-09-01', price: 1680, supplierName: '苏州华芯电子科技有限公司', source: '采购订单' },
      { date: '2026-04-01', price: 1720, supplierName: '苏州华芯电子科技有限公司', source: '采购订单' }
    ],
    mat_004: [
      { date: '2026-12-08', price: 86, supplierName: '苏州华芯电子科技有限公司', source: '采购订单' },
      { date: '2026-06-15', price: 88, supplierName: '苏州华芯电子科技有限公司', source: '采购订单' }
    ],
    mat_006: [
      { date: '2026-12-16', price: 58, supplierName: '常州瑞达紧固件有限公司', source: 'RFQ 定标' },
      { date: '2026-08-10', price: 66, supplierName: '宁波精工机械有限公司', source: '采购订单' }
    ],
    mat_007: [
      { date: '2026-12-05', price: 8.4, supplierName: '深圳蓝海包装制品有限公司', source: 'RFQ 定标' },
      { date: '2026-07-01', price: 8.6, supplierName: '深圳蓝海包装制品有限公司', source: '采购订单' }
    ]
  }

  const stocktakes = [
    {
      id: 'stk_001',
      no: 'ST-2026-008',
      warehouseId: 'wh_001',
      warehouseName: '上海原料仓',
      status: 'COUNTING',
      plannedAt: '2026-12-18',
      countedAt: '',
      owner: '徐建国',
      remark: '季度循环盘点 A 区与 B 区。',
      lines: [
        { id: 'stl_0011', materialId: 'mat_001', materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', unit: '张', bookQty: 426, countedQty: 424, cost: 281.42 },
        { id: 'stl_0012', materialId: 'mat_002', materialCode: 'RM-STEEL-002', materialName: '不锈钢板', unit: '张', bookQty: 214, countedQty: 214, cost: 638.75 },
        { id: 'stl_0013', materialId: 'mat_005', materialCode: 'PT-BEARING-032', materialName: '深沟球轴承', unit: '套', bookQty: 512, countedQty: 516, cost: 31.28 },
        { id: 'stl_0014', materialId: 'mat_009', materialCode: 'CS-GLOVE-091', materialName: '防割手套', unit: '双', bookQty: 620, countedQty: 610, cost: 9.65 }
      ]
    },
    {
      id: 'stk_002',
      no: 'ST-2026-007',
      warehouseId: 'wh_003',
      warehouseName: '上海成品仓',
      status: 'CLOSED',
      plannedAt: '2026-12-14',
      countedAt: '2026-12-15',
      owner: '徐建国',
      remark: '包装材料月度盘点，差异已调整入账。',
      lines: [
        { id: 'stl_0021', materialId: 'mat_007', materialCode: 'PK-CARTON-070', materialName: '五层瓦楞纸箱', unit: '个', bookQty: 1692, countedQty: 1680, cost: 8.42 },
        { id: 'stl_0022', materialId: 'mat_008', materialCode: 'PK-FOAM-081', materialName: 'EPE 缓冲棉', unit: '张', bookQty: 280, countedQty: 268, cost: 12.18 }
      ]
    },
    {
      id: 'stk_003',
      no: 'ST-2026-006',
      warehouseId: 'wh_002',
      warehouseName: '苏州电子仓',
      status: 'DRAFT',
      plannedAt: '2026-12-22',
      countedAt: '',
      owner: '顾晓芸',
      remark: '电子元件年度盘点，待开始。',
      lines: [
        { id: 'stl_0031', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', unit: '台', bookQty: 38, countedQty: 0, cost: 1662.4 },
        { id: 'stl_0032', materialId: 'mat_004', materialCode: 'PT-SENSOR-021', materialName: '光电传感器', unit: '只', bookQty: 186, countedQty: 0, cost: 84.6 }
      ]
    }
  ]

  const reservations = [
    { id: 'rs_001', no: 'RS-2026-0051', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', warehouseId: 'wh_002', warehouseName: '苏州电子仓', quantity: 12, sourceType: '生产工单', sourceNo: 'MO-2026-0451', status: 'ACTIVE', requester: '顾伟', createdAt: '2026-12-16T02:00:00', requiredAt: '2026-12-25' },
    { id: 'rs_002', no: 'RS-2026-0050', materialId: 'mat_004', materialCode: 'PT-SENSOR-021', materialName: '光电传感器', warehouseId: 'wh_002', warehouseName: '苏州电子仓', quantity: 40, sourceType: '生产工单', sourceNo: 'MO-2026-0451', status: 'ACTIVE', requester: '顾伟', createdAt: '2026-12-16T02:02:00', requiredAt: '2026-12-25' },
    { id: 'rs_003', no: 'RS-2026-0049', materialId: 'mat_007', materialCode: 'PK-CARTON-070', materialName: '五层瓦楞纸箱', warehouseId: 'wh_003', warehouseName: '上海成品仓', quantity: 320, sourceType: '销售订单', sourceNo: 'SO-2026-1024', status: 'ACTIVE', requester: '周琳', createdAt: '2026-12-15T06:00:00', requiredAt: '2026-12-22' },
    { id: 'rs_004', no: 'RS-2026-0048', materialId: 'mat_001', materialCode: 'RM-STEEL-001', materialName: '冷轧钢板', warehouseId: 'wh_001', warehouseName: '上海原料仓', quantity: 86, sourceType: '生产工单', sourceNo: 'MO-2026-0448', status: 'ACTIVE', requester: '钱海', createdAt: '2026-12-14T03:00:00', requiredAt: '2026-12-20' },
    { id: 'rs_005', no: 'RS-2026-0047', materialId: 'mat_009', materialCode: 'CS-GLOVE-091', materialName: '防割手套', warehouseId: 'wh_001', warehouseName: '上海原料仓', quantity: 120, sourceType: '部门领用', sourceNo: 'DR-2026-0121', status: 'ACTIVE', requester: '李婧', createdAt: '2026-12-13T02:30:00', requiredAt: '2026-12-19' },
    { id: 'rs_006', no: 'RS-2026-0046', materialId: 'mat_003', materialCode: 'PT-MOTOR-010', materialName: '伺服电机', warehouseId: 'wh_002', warehouseName: '苏州电子仓', quantity: 6, sourceType: '生产工单', sourceNo: 'MO-2026-0448', status: 'FULFILLED', requester: '顾伟', createdAt: '2026-12-10T02:00:00', requiredAt: '2026-12-15' }
  ]

  const meta = {
    departments: ['供应链中心 / 采购组', '制造中心 / 装配一部', '制造中心 / 钣金车间', '综合管理部', '财务中心'],
    buyers: ['周明', '赵倩', '孙悦'],
    taxRates: [0.13, 0.09, 0.06, 0.03],
    units: ['张', '台', '只', '套', '盒', '个', '双', '千克', '米'],
    sources: ['生产工单', '销售订单', '部门领用', '补货计划']
  }

  return {
    suppliers,
    evaluations,
    warehouses,
    materials,
    stock,
    movements,
    requisitions,
    rfqs,
    purchaseOrders,
    priceLibrary,
    priceHistory,
    stocktakes,
    reservations,
    meta
  }
}
