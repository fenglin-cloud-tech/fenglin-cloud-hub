// 制造域演示数据：BOM / 工艺路线 / ECN / MPS / MRP / 产能 / APS / 工单
// 数据形态与 /api/mom/** 的 REST 约定保持一致，真实模式仅需后端按同名字段返回

function line(seq, materialCode, materialName, spec, unit, qty, scrapRate, extra = {}) {
  return {
    id: `bl_${seq.replace(/\./g, '_')}_${materialCode}`,
    seq,
    materialCode,
    materialName,
    spec,
    unit,
    qty,
    scrapRate,
    substitutes: extra.substitutes || [],
    children: extra.children || []
  }
}

function bom(entry) {
  return {
    expiryDate: '',
    description: '',
    lines: [],
    versions: [],
    ...entry
  }
}

function ecn(entry) {
  return {
    type: 'BOM',
    status: 'DRAFT',
    approver: '',
    decidedAt: '',
    comment: '',
    impactLines: 0,
    ...entry
  }
}

function operation(seq, name, workCenter, workCenterName, setupMinutes, runMinutes, queueMinutes, parameters, description = '') {
  return {
    id: `op_${seq}`,
    seq,
    name,
    workCenter,
    workCenterName,
    setupMinutes,
    runMinutes,
    queueMinutes,
    parameters,
    description
  }
}

export const MOM_BOMS = [
  bom({
    id: 'bom_1001',
    bomNo: 'BOM-2026-0001',
    name: '智能计量终端 FLM-200 总成',
    materialCode: 'FG-FLM-200',
    materialName: '智能计量终端 FLM-200',
    spec: '4G / 三相 / 导轨式',
    unit: '台',
    version: 'V3.2',
    status: 'RELEASED',
    effectDate: '2026-11-01',
    plant: '苏州工厂',
    owner: '沈砚',
    scrapRate: 1.5,
    yieldRate: 98.5,
    description: '面向工商业场景的三相智能计量终端，含主控板、计量传感器、外壳与铭牌总成。',
    routeId: 'rt_1001',
    lines: [
      line('10', 'FL-PCBA-200', '主控板 PCBA', '4 层 / 无铅工艺', 'PCS', 1, 0.8, {
        children: [
          line('10.1', 'IC-MCU-32F', '主控 MCU', 'STM32F407 / LQFP100', 'PCS', 2, 0.5, {
            substitutes: [
              { materialCode: 'IC-MCU-32G', materialName: '主控 MCU（国产替代）', priority: 1, ratio: 100, remark: '双源认证中，ECN-2026-0032 待审批' }
            ]
          }),
          line('10.2', 'CAP-100U', '钽电容', '100μF / 16V', 'PCS', 12, 1.2),
          line('10.3', 'PCB-4L-200', '四层板', 'FR-4 / 1.6mm', 'PCS', 1, 0.3),
          line('10.4', 'CRY-8M', '无源晶振', '8MHz / ±20ppm', 'PCS', 2, 0.5)
        ]
      }),
      line('20', 'FL-SENSOR-05', '计量传感器组件', '0.5S 级', 'SET', 3, 1.0, {
        children: [
          line('20.1', 'SEN-CORE-05', '传感芯体', '0.5S / 罗氏线圈', 'PCS', 3, 1.5, {
            substitutes: [
              { materialCode: 'SEN-CORE-05A', materialName: '传感芯体（二供）', priority: 1, ratio: 100, remark: '已通过双源认证' }
            ]
          }),
          line('20.2', 'SEAL-RING', '密封圈', '硅胶 / 耐温 125℃', 'PCS', 3, 2.0)
        ]
      }),
      line('30', 'HSG-ABS-200', '外壳组件', 'ABS 阻燃 V0', 'SET', 1, 0.5, {
        children: [
          line('30.1', 'HSG-TOP', '上盖', 'ABS V0 / 喷砂', 'PCS', 1, 0.5),
          line('30.2', 'HSG-BOT', '下盖', 'ABS V0 / 喷砂', 'PCS', 1, 0.5),
          line('30.3', 'SCR-M3', '螺钉', 'M3×8 / 不锈钢', 'PCS', 8, 3.0)
        ]
      }),
      line('40', 'CBL-PWR', '电源线', '3×1.5mm² / 1.5m', 'PCS', 1, 0.2),
      line('50', 'LBL-NAME', '铭牌', 'PET / 激光打标', 'PCS', 1, 1.0, {
        substitutes: [
          { materialCode: 'LBL-NAME-B', materialName: '铭牌（备用供应商）', priority: 2, ratio: 100, remark: '价格上浮 3%，仅缺料时启用' }
        ]
      })
    ],
    versions: [
      { version: 'V3.2', status: 'RELEASED', effectDate: '2026-11-01', releasedBy: '赵工', changeNo: 'ECN-2026-0031', note: '主控芯片双源与密封圈加厚' },
      { version: 'V3.1', status: 'RELEASED', effectDate: '2026-08-15', releasedBy: '赵工', changeNo: 'ECN-2026-0024', note: '传感器组件结构优化' },
      { version: 'V3.0', status: 'INACTIVE', effectDate: '2026-05-06', releasedBy: '赵工', changeNo: 'ECN-2026-0011', note: '新增 4G 模组' },
      { version: 'V2.4', status: 'INACTIVE', effectDate: '2025-12-20', releasedBy: '周岚', changeNo: 'ECN-2025-0097', note: '历史量产版本' }
    ]
  }),
  bom({
    id: 'bom_1002',
    bomNo: 'BOM-2026-0002',
    name: '智能水表基表 FLM-100',
    materialCode: 'FG-FLM-100',
    materialName: '智能水表基表 FLM-100',
    spec: 'DN15 / 无线远传',
    unit: '台',
    version: 'V2.0',
    status: 'RELEASED',
    effectDate: '2026-09-12',
    plant: '苏州工厂',
    owner: '周岚',
    scrapRate: 1.2,
    yieldRate: 98.8,
    description: '户用智能水表基表，含计量腔体、无磁采样板与无线远传模块。',
    routeId: 'rt_1002',
    lines: [
      line('10', 'FL-WBODY-15', '水表基表腔体', 'DN15 / 黄铜', 'PCS', 1, 0.8),
      line('20', 'FL-WPCB-01', '无磁采样板', '干簧管方案', 'PCS', 1, 0.6),
      line('30', 'FL-WMOD-4G', '无线远传模块', 'NB-IoT', 'PCS', 1, 0.4),
      line('40', 'FL-WSEAL-15', '密封件套件', 'EPDM', 'SET', 1, 2.0)
    ],
    versions: [
      { version: 'V2.0', status: 'RELEASED', effectDate: '2026-09-12', releasedBy: '赵工', changeNo: 'ECN-2026-0026', note: '远传模块升级 NB-IoT' },
      { version: 'V1.8', status: 'INACTIVE', effectDate: '2025-11-03', releasedBy: '赵工', changeNo: 'ECN-2025-0081', note: '历史版本' }
    ]
  }),
  bom({
    id: 'bom_1003',
    bomNo: 'BOM-2026-0003',
    name: '边缘网关 FLM-GW500 总成',
    materialCode: 'FG-GW-500',
    materialName: '边缘网关 FLM-GW500',
    spec: '8 路 RS485 / 4G 上行',
    unit: '台',
    version: 'V1.4',
    status: 'DRAFT',
    effectDate: '2026-12-25',
    plant: '苏州工厂',
    owner: '沈砚',
    scrapRate: 1.8,
    yieldRate: 98.2,
    description: '产线边缘网关，新增 4G 备用模块处于 ECN 草稿阶段，尚未生效。',
    routeId: 'rt_1003',
    lines: [
      line('10', 'GW-MAIN-500', '网关主板', '6 层 / 工业级', 'PCS', 1, 0.6, {
        children: [
          line('10.1', 'IC-CPU-A53', '四核处理器', 'A53 / 1.2GHz', 'PCS', 1, 0.4),
          line('10.2', 'MEM-DDR3-1G', '内存颗粒', 'DDR3 1GB', 'PCS', 2, 0.5)
        ]
      }),
      line('20', 'GW-4G-MOD', '4G 通信模块', 'Cat.4 / 全网通', 'PCS', 1, 0.8),
      line('30', 'GW-PWR-24', '工业电源', '24V / 30W', 'PCS', 1, 0.5),
      line('40', 'GW-CASE-DIN', '导轨外壳', 'DIN35 / 铝合金', 'SET', 1, 0.6)
    ],
    versions: [
      { version: 'V1.4', status: 'DRAFT', effectDate: '2026-12-25', releasedBy: '', changeNo: 'ECN-2026-0033', note: '新增 4G 备用模块，待发布' },
      { version: 'V1.3', status: 'RELEASED', effectDate: '2026-07-18', releasedBy: '赵工', changeNo: 'ECN-2026-0019', note: '电源防雷等级提升' }
    ]
  }),
  bom({
    id: 'bom_1004',
    bomNo: 'BOM-2025-0118',
    name: '无线数传终端 FLM-DTU30',
    materialCode: 'FG-DTU-30',
    materialName: '无线数传终端 FLM-DTU30',
    spec: 'RS485 / 4G Cat.1',
    unit: '台',
    version: 'V1.1',
    status: 'INACTIVE',
    effectDate: '2025-10-08',
    expiryDate: '2026-06-30',
    plant: '苏州工厂',
    owner: '周岚',
    scrapRate: 2.2,
    yieldRate: 97.8,
    description: '上一代数传终端，已由 FLM-GW500 替代，禁止新工单引用。',
    routeId: 'rt_1004',
    lines: [
      line('10', 'DTU-MAIN-30', '数传主板', '4 层', 'PCS', 1, 0.8),
      line('20', 'DTU-4G-CAT1', 'Cat.1 模组', 'EC20', 'PCS', 1, 0.6),
      line('30', 'DTU-CASE', '塑胶外壳', 'ABS', 'SET', 1, 1.0)
    ],
    versions: [
      { version: 'V1.1', status: 'INACTIVE', effectDate: '2025-10-08', releasedBy: '赵工', changeNo: 'ECN-2025-0076', note: '停产切换至 GW500' }
    ]
  }),
  bom({
    id: 'bom_1005',
    bomNo: 'BOM-2026-0005',
    name: '4G 天线组件 SA-ANT4G',
    materialCode: 'SA-ANT-4G',
    materialName: '4G 天线组件',
    spec: 'SMA / 3dBi',
    unit: 'PCS',
    version: 'V1.0',
    status: 'RELEASED',
    effectDate: '2026-03-16',
    plant: '东莞外协',
    owner: '陈嘉禾',
    scrapRate: 0.9,
    yieldRate: 99.1,
    description: '标准 4G 吸盘天线组件，外协组装后直送总装线。',
    routeId: 'rt_1005',
    lines: [
      line('10', 'ANT-ROD-4G', '天线振子', '3dBi', 'PCS', 1, 0.5),
      line('20', 'ANT-BASE-SMA', 'SMA 底座', '镀金', 'PCS', 1, 0.3),
      line('30', 'ANT-CABLE-1M', '馈线', '1m / RG174', 'PCS', 1, 0.4)
    ],
    versions: [
      { version: 'V1.0', status: 'RELEASED', effectDate: '2026-03-16', releasedBy: '赵工', changeNo: 'ECN-2026-0004', note: '初始量产版本' }
    ]
  }),
  bom({
    id: 'bom_1006',
    bomNo: 'BOM-2026-0006',
    name: '国网定制版终端 FLM-200-CN',
    materialCode: 'FG-FLM200-CN',
    materialName: '国网定制版终端',
    spec: '国网 2026 规范 / 加密模组',
    unit: '台',
    version: 'V3.2-P1',
    status: 'DRAFT',
    effectDate: '2027-01-05',
    plant: '苏州工厂',
    owner: '沈砚',
    scrapRate: 1.6,
    yieldRate: 98.4,
    description: '在 FLM-200 平台上升级国网加密与安全芯片，处于打样验证阶段。',
    routeId: 'rt_1006',
    lines: [
      line('10', 'FL-PCBA-200', '主控板 PCBA', '4 层 / 无铅工艺', 'PCS', 1, 0.8, {
        children: [
          line('10.1', 'IC-SEC-CN', '国网安全芯片', 'ESAM / 国密', 'PCS', 1, 0.4),
          line('10.2', 'IC-MCU-32F', '主控 MCU', 'STM32F407', 'PCS', 2, 0.5)
        ]
      }),
      line('20', 'FL-SENSOR-05', '计量传感器组件', '0.5S 级', 'SET', 3, 1.0),
      line('30', 'HSG-ABS-200', '外壳组件', 'ABS 阻燃 V0', 'SET', 1, 0.5),
      line('40', 'CBL-PWR', '电源线', '3×1.5mm²', 'PCS', 1, 0.2)
    ],
    versions: [
      { version: 'V3.2-P1', status: 'DRAFT', effectDate: '2027-01-05', releasedBy: '', changeNo: 'ECN-2026-0035', note: '国网加密模组打样' }
    ]
  }),
  bom({
    id: 'bom_1007',
    bomNo: 'BOM-2026-0007',
    name: '12V 电源模块 SA-PWR12',
    materialCode: 'SA-PWR-12V',
    materialName: '12V 电源模块',
    spec: '12V / 2A / 隔离',
    unit: 'PCS',
    version: 'V2.3',
    status: 'RELEASED',
    effectDate: '2026-10-09',
    plant: '东莞外协',
    owner: '陈嘉禾',
    scrapRate: 1.1,
    yieldRate: 98.9,
    description: '隔离型 12V 电源模块，供网关与集中器共用。',
    routeId: 'rt_1007',
    lines: [
      line('10', 'PWR-TRANS-12', '变压器', 'EE25 / 12V', 'PCS', 1, 0.4),
      line('20', 'PWR-IC-PWM', 'PWM 控制芯片', 'UC3842', 'PCS', 1, 0.5),
      line('30', 'PWR-CAP-470', '电解电容', '470μF / 25V', 'PCS', 3, 1.0),
      line('40', 'PWR-PCB-12', '电源板', '2 层 / 2oz', 'PCS', 1, 0.4)
    ],
    versions: [
      { version: 'V2.3', status: 'RELEASED', effectDate: '2026-10-09', releasedBy: '赵工', changeNo: 'ECN-2026-0029', note: '老化时间调整为 12h' },
      { version: 'V2.2', status: 'INACTIVE', effectDate: '2026-02-11', releasedBy: '赵工', changeNo: 'ECN-2026-0006', note: '历史版本' }
    ]
  }),
  bom({
    id: 'bom_1008',
    bomNo: 'BOM-2026-0008',
    name: '采集集中器 FLM-HUB8',
    materialCode: 'FG-HUB-8',
    materialName: '采集集中器 FLM-HUB8',
    spec: '8 路 / 以太网 / 4G',
    unit: '台',
    version: 'V1.2',
    status: 'RELEASED',
    effectDate: '2026-06-20',
    plant: '苏州工厂',
    owner: '周岚',
    scrapRate: 1.4,
    yieldRate: 98.6,
    description: '台区采集集中器，支持以太网与 4G 双上行。',
    routeId: 'rt_1008',
    lines: [
      line('10', 'HUB-MAIN-8', '集中器主板', '6 层', 'PCS', 1, 0.6),
      line('20', 'HUB-4G-MOD', '4G 模块', 'Cat.4', 'PCS', 1, 0.5),
      line('30', 'HUB-CASE', '金属外壳', '钣金 / 喷粉', 'SET', 1, 0.7),
      line('40', 'HUB-PWR', '电源板', '12V / 3A', 'PCS', 1, 0.4)
    ],
    versions: [
      { version: 'V1.2', status: 'RELEASED', effectDate: '2026-06-20', releasedBy: '赵工', changeNo: 'ECN-2026-0015', note: '双上行切换逻辑优化' },
      { version: 'V1.0', status: 'INACTIVE', effectDate: '2025-08-01', releasedBy: '赵工', changeNo: 'ECN-2025-0061', note: '初始版本' }
    ]
  })
]

export const MOM_ROUTES = [
  {
    id: 'rt_1001',
    bomId: 'bom_1001',
    code: 'RT-FLM200-01',
    name: 'FLM-200 总装工艺路线',
    version: 'V2.1',
    status: 'RELEASED',
    effectDate: '2026-11-01',
    owner: '沈砚',
    description: 'SMT → 波峰焊 → 总装 → 老化 → 包装，关键工序为老化测试与计量校准。',
    operations: [
      operation(10, 'SMT 贴片', 'WC-SMT-01', 'SMT 贴片一线', 45, 3.2, 15, [
        { name: '回流温度', value: '245 ℃' },
        { name: '链速', value: '0.8 m/min' },
        { name: '锡膏', value: 'SAC305' }
      ], '双面贴片，首件需 AOI 全检'),
      operation(20, '波峰焊', 'WC-WAVE-01', '波峰焊线', 30, 2.4, 10, [
        { name: '预热温度', value: '120 ℃' },
        { name: '锡炉温度', value: '260 ℃' },
        { name: '传送角度', value: '6 °' }
      ], '插件面焊接，每班次首件确认'),
      operation(30, '总装', 'WC-ASM-02', '总装二线', 20, 8.5, 5, [
        { name: '扭矩', value: '0.6 N·m' },
        { name: '工位节拍', value: '45 s' }
      ], '传感器组件与外壳装配，螺钉扭矩需点检'),
      operation(40, '老化测试', 'WC-TEST-01', '老化测试间', 60, 1440, 30, [
        { name: '老化温度', value: '55 ℃' },
        { name: '老化时长', value: '24 h' },
        { name: '电压', value: '220 V' }
      ], '满载老化 24 小时，记录误差曲线'),
      operation(50, '包装', 'WC-PACK-01', '包装线', 15, 1.8, 5, [
        { name: '装箱数量', value: '12 台/箱' },
        { name: '封箱方式', value: '自动封箱' }
      ], '附合格证与计量检定证书')
    ]
  },
  {
    id: 'rt_1002',
    bomId: 'bom_1002',
    code: 'RT-FLM100-01',
    name: 'FLM-100 水表基表工艺路线',
    version: 'V1.6',
    status: 'DRAFT',
    effectDate: '2026-12-22',
    owner: '周岚',
    description: '波峰焊预热参数优化中，ECN-2026-0034 待审批。',
    operations: [
      operation(10, '腔体清洗', 'WC-ASM-02', '总装二线', 10, 1.2, 5, [{ name: '清洗液', value: '中性清洗剂' }]),
      operation(20, '采样板装配', 'WC-ASM-02', '总装二线', 15, 3.4, 5, [{ name: '扭矩', value: '0.4 N·m' }]),
      operation(30, '波峰焊', 'WC-WAVE-01', '波峰焊线', 25, 2.0, 10, [
        { name: '预热温度', value: '105 ℃' },
        { name: '链速', value: '1.0 m/min' }
      ]),
      operation(40, '密封与试压', 'WC-TEST-01', '老化测试间', 20, 4.0, 15, [{ name: '试压', value: '1.6 MPa / 3 min' }]),
      operation(50, '包装', 'WC-PACK-01', '包装线', 10, 1.2, 5, [{ name: '装箱数量', value: '20 台/箱' }])
    ]
  },
  {
    id: 'rt_1003',
    bomId: 'bom_1003',
    code: 'RT-GW500-01',
    name: 'FLM-GW500 网关工艺路线',
    version: 'V1.4',
    status: 'DRAFT',
    effectDate: '2026-12-25',
    owner: '沈砚',
    description: '新增 4G 备用模块后的试产工艺，待随 BOM 一同发布。',
    operations: [
      operation(10, '主板贴片', 'WC-SMT-01', 'SMT 贴片一线', 50, 4.1, 15, [
        { name: '回流温度', value: '250 ℃' },
        { name: '链速', value: '0.7 m/min' }
      ]),
      operation(20, '整机装配', 'WC-ASM-02', '总装二线', 25, 12.0, 10, [{ name: '扭矩', value: '0.8 N·m' }]),
      operation(30, '功能测试', 'WC-TEST-01', '老化测试间', 30, 45, 15, [{ name: '测试项', value: '4G / RS485 / 电源' }]),
      operation(40, '包装', 'WC-PACK-01', '包装线', 10, 2.0, 5, [{ name: '装箱数量', value: '6 台/箱' }])
    ]
  },
  {
    id: 'rt_1004',
    bomId: 'bom_1004',
    code: 'RT-DTU30-01',
    name: 'FLM-DTU30 数传终端工艺路线',
    version: 'V1.1',
    status: 'INACTIVE',
    effectDate: '2025-10-08',
    owner: '周岚',
    description: '停产工艺，仅保留历史工单追溯。',
    operations: [
      operation(10, '贴片', 'WC-SMT-01', 'SMT 贴片一线', 45, 3.0, 10, [{ name: '回流温度', value: '245 ℃' }]),
      operation(20, '装配测试', 'WC-ASM-02', '总装二线', 20, 9.0, 10, [{ name: '测试项', value: '4G 驻网 / 串口' }]),
      operation(30, '包装', 'WC-PACK-01', '包装线', 10, 1.5, 5, [{ name: '装箱数量', value: '20 台/箱' }])
    ]
  },
  {
    id: 'rt_1005',
    bomId: 'bom_1005',
    code: 'RT-ANT4G-01',
    name: '4G 天线组件工艺路线',
    version: 'V1.0',
    status: 'RELEASED',
    effectDate: '2026-03-16',
    owner: '陈嘉禾',
    description: '外协组装工艺，驻波比全检。',
    operations: [
      operation(10, '振子焊接', 'WC-ASM-02', '总装二线', 10, 1.8, 5, [{ name: '焊接温度', value: '320 ℃' }]),
      operation(20, '驻波测试', 'WC-TEST-01', '老化测试间', 15, 0.8, 10, [
        { name: '驻波比', value: '≤ 2.0' },
        { name: '频段', value: '800-2700 MHz' }
      ]),
      operation(30, '包装', 'WC-PACK-01', '包装线', 5, 0.4, 5, [{ name: '装箱数量', value: '200 PCS/箱' }])
    ]
  },
  {
    id: 'rt_1006',
    bomId: 'bom_1006',
    code: 'RT-FLM200CN-01',
    name: '国网定制版试产工艺',
    version: 'V0.9',
    status: 'DRAFT',
    effectDate: '2027-01-05',
    owner: '沈砚',
    description: '国网加密模组试产工艺，等待安全芯片到料验证。',
    operations: [
      operation(10, 'SMT 贴片', 'WC-SMT-01', 'SMT 贴片一线', 55, 3.6, 15, [{ name: '回流温度', value: '245 ℃' }]),
      operation(20, '安全芯片烧录', 'WC-TEST-01', '老化测试间', 30, 1.5, 20, [{ name: '烧录工装', value: 'CN-SEC-01' }]),
      operation(30, '总装', 'WC-ASM-02', '总装二线', 20, 8.5, 5, [{ name: '扭矩', value: '0.6 N·m' }]),
      operation(40, '包装', 'WC-PACK-01', '包装线', 15, 1.8, 5, [{ name: '装箱数量', value: '12 台/箱' }])
    ]
  },
  {
    id: 'rt_1007',
    bomId: 'bom_1007',
    code: 'RT-PWR12-01',
    name: '12V 电源模块工艺路线',
    version: 'V2.3',
    status: 'RELEASED',
    effectDate: '2026-10-09',
    owner: '陈嘉禾',
    description: '外协波峰焊与老化，老化时长按 ECN-2026-0029 调整为 12 小时。',
    operations: [
      operation(10, '插件与波峰焊', 'WC-WAVE-01', '波峰焊线', 30, 2.6, 10, [
        { name: '锡炉温度', value: '260 ℃' },
        { name: '链速', value: '0.9 m/min' }
      ]),
      operation(20, '老化', 'WC-TEST-01', '老化测试间', 20, 720, 20, [
        { name: '老化时长', value: '12 h' },
        { name: '负载', value: '满载' }
      ]),
      operation(30, '包装', 'WC-PACK-01', '包装线', 10, 0.9, 5, [{ name: '装箱数量', value: '100 PCS/箱' }])
    ]
  },
  {
    id: 'rt_1008',
    bomId: 'bom_1008',
    code: 'RT-HUB8-01',
    name: 'FLM-HUB8 集中器工艺路线',
    version: 'V1.2',
    status: 'RELEASED',
    effectDate: '2026-06-20',
    owner: '周岚',
    description: '主板贴片、整机装配、双上行测试与包装。',
    operations: [
      operation(10, '主板贴片', 'WC-SMT-01', 'SMT 贴片一线', 50, 4.0, 15, [{ name: '回流温度', value: '245 ℃' }]),
      operation(20, '整机装配', 'WC-ASM-02', '总装二线', 25, 11.0, 10, [{ name: '扭矩', value: '0.8 N·m' }]),
      operation(30, '双上行测试', 'WC-TEST-01', '老化测试间', 30, 60, 15, [{ name: '测试项', value: '以太网 / 4G 切换' }]),
      operation(40, '包装', 'WC-PACK-01', '包装线', 10, 2.0, 5, [{ name: '装箱数量', value: '6 台/箱' }])
    ]
  }
]

export const MOM_ECNS = [
  ecn({
    id: 'ecn_3001',
    ecnNo: 'ECN-2026-0034',
    bomId: 'bom_1002',
    bomNo: 'BOM-2026-0002',
    bomName: '智能水表基表 FLM-100',
    type: 'ROUTING',
    title: '波峰焊预热温度与链速参数优化',
    reason: '近三批焊接虚焊率 0.8%，工艺验证将预热温度由 105℃ 提升至 120℃、链速下调至 0.9m/min。',
    applicant: '周岚',
    createdAt: '2026-12-17T09:20:00',
    effectDate: '2026-12-22',
    status: 'PENDING',
    approver: '赵工',
    impactLines: 1
  }),
  ecn({
    id: 'ecn_3002',
    ecnNo: 'ECN-2026-0033',
    bomId: 'bom_1003',
    bomNo: 'BOM-2026-0003',
    bomName: '边缘网关 FLM-GW500 总成',
    title: '边缘网关新增 4G 备用模块',
    reason: '客户要求双 4G 冗余，新增备用模块并调整结构件开孔。',
    applicant: '沈砚',
    createdAt: '2026-12-16T14:05:00',
    effectDate: '2026-12-25',
    status: 'DRAFT',
    impactLines: 3
  }),
  ecn({
    id: 'ecn_3003',
    ecnNo: 'ECN-2026-0032',
    bomId: 'bom_1001',
    bomNo: 'BOM-2026-0001',
    bomName: '智能计量终端 FLM-200 总成',
    title: '主控芯片替代料导入与用量调整',
    reason: '主控 MCU 交期由 16 周延长至 28 周，导入国产替代料 IC-MCU-32G，单机用量由 2 调整为 2（含损耗 0.5%）。',
    applicant: '沈砚',
    createdAt: '2026-12-15T10:42:00',
    effectDate: '2026-12-20',
    status: 'PENDING',
    approver: '赵工',
    impactLines: 3
  }),
  ecn({
    id: 'ecn_3004',
    ecnNo: 'ECN-2026-0031',
    bomId: 'bom_1001',
    bomNo: 'BOM-2026-0001',
    bomName: '智能计量终端 FLM-200 总成',
    title: '传感芯体双源认证与密封圈加厚',
    reason: '二供 SEN-CORE-05A 通过可靠性验证，密封圈由 1.5mm 加厚至 2.0mm 提升防护等级。',
    applicant: '沈砚',
    createdAt: '2026-10-24T09:12:00',
    effectDate: '2026-11-01',
    status: 'APPROVED',
    approver: '赵工',
    decidedAt: '2026-10-28T16:30:00',
    comment: '已完成小批验证，同意发布 V3.2。',
    impactLines: 4
  }),
  ecn({
    id: 'ecn_3005',
    ecnNo: 'ECN-2026-0030',
    bomId: 'bom_1004',
    bomNo: 'BOM-2025-0118',
    bomName: '无线数传终端 FLM-DTU30',
    title: '外壳由 ABS 改为 PC 阻燃',
    reason: '客户提出户外场景阻燃要求，评估材料切换。',
    applicant: '周岚',
    createdAt: '2026-10-11T11:26:00',
    effectDate: '2026-11-15',
    status: 'REJECTED',
    approver: '赵工',
    decidedAt: '2026-10-14T15:10:00',
    comment: '该型号已停产，单套成本上升 8%，不导入。',
    impactLines: 1
  }),
  ecn({
    id: 'ecn_3006',
    ecnNo: 'ECN-2026-0029',
    bomId: 'bom_1007',
    bomNo: 'BOM-2026-0007',
    bomName: '12V 电源模块 SA-PWR12',
    type: 'ROUTING',
    title: '电源模块老化时间由 24h 调整为 12h',
    reason: '连续 6 批老化数据稳定，缩短老化时长以释放测试产能。',
    applicant: '陈嘉禾',
    createdAt: '2026-09-28T10:00:00',
    effectDate: '2026-10-09',
    status: 'APPROVED',
    approver: '赵工',
    decidedAt: '2026-10-02T09:40:00',
    comment: '同意试运行三个月，质量跟踪。',
    impactLines: 1
  }),
  ecn({
    id: 'ecn_3007',
    ecnNo: 'ECN-2026-0028',
    bomId: 'bom_1005',
    bomNo: 'BOM-2026-0005',
    bomName: '4G 天线组件 SA-ANT4G',
    title: '天线馈线由 1.5m 调整为 1m',
    reason: '总装线束过长导致理线困难，缩短馈线长度并同步更新包装。',
    applicant: '陈嘉禾',
    createdAt: '2026-03-02T14:20:00',
    effectDate: '2026-03-16',
    status: 'APPROVED',
    approver: '赵工',
    decidedAt: '2026-03-06T11:05:00',
    comment: '同意，通知外协同步切换。',
    impactLines: 1
  })
]

export const MOM_MPS = [
  { id: 'mps_4001', mpsNo: 'MPS-2026-1201', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', unit: '台', period: '2026-12', demandDate: '2026-12-22', quantity: 1200, status: 'CONFIRMED', priority: 'HIGH', planner: '林清', remark: '国网江苏一批次' },
  { id: 'mps_4002', mpsNo: 'MPS-2026-1202', materialCode: 'FG-FLM-100', materialName: '智能水表基表 FLM-100', unit: '台', period: '2026-12', demandDate: '2026-12-23', quantity: 2400, status: 'CONFIRMED', priority: 'HIGH', planner: '林清', remark: '水务集团框架订单' },
  { id: 'mps_4003', mpsNo: 'MPS-2026-1203', materialCode: 'FG-GW-500', materialName: '边缘网关 FLM-GW500', unit: '台', period: '2026-12', demandDate: '2026-12-26', quantity: 320, status: 'DRAFT', priority: 'MEDIUM', planner: '周岚', remark: '试产订单，待 BOM 发布' },
  { id: 'mps_4004', mpsNo: 'MPS-2026-1204', materialCode: 'SA-ANT-4G', materialName: '4G 天线组件', unit: 'PCS', period: '2026-12', demandDate: '2026-12-24', quantity: 5000, status: 'CONFIRMED', priority: 'MEDIUM', planner: '周岚', remark: '外协直送总装' },
  { id: 'mps_4005', mpsNo: 'MPS-2026-1205', materialCode: 'SA-PWR-12V', materialName: '12V 电源模块', unit: 'PCS', period: '2026-12', demandDate: '2026-12-28', quantity: 3600, status: 'DRAFT', priority: 'LOW', planner: '陈嘉禾', remark: '安全库存补充' },
  { id: 'mps_4006', mpsNo: 'MPS-2027-0101', materialCode: 'FG-FLM200-CN', materialName: '国网定制版终端', unit: '台', period: '2027-01', demandDate: '2027-01-06', quantity: 800, status: 'DRAFT', priority: 'HIGH', planner: '林清', remark: '国网 2026 规范首批' },
  { id: 'mps_4007', mpsNo: 'MPS-2027-0102', materialCode: 'FG-HUB-8', materialName: '采集集中器 FLM-HUB8', unit: '台', period: '2027-01', demandDate: '2027-01-09', quantity: 260, status: 'CONFIRMED', priority: 'MEDIUM', planner: '陈嘉禾', remark: '台区改造项目' },
  { id: 'mps_4008', mpsNo: 'MPS-2026-1206', materialCode: 'FG-DTU-30', materialName: '无线数传终端 FLM-DTU30', unit: '台', period: '2026-12', demandDate: '2026-12-20', quantity: 600, status: 'CLOSED', priority: 'LOW', planner: '周岚', remark: '停产前尾单已完工' },
  { id: 'mps_4009', mpsNo: 'MPS-2027-0103', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', unit: '台', period: '2027-01', demandDate: '2027-01-12', quantity: 1500, status: 'DRAFT', priority: 'HIGH', planner: '林清', remark: '南网一批次预测' }
]

// MRP 物料基础数据：毛需求按计划订单折算，运算参数只影响库存与批量策略
export const MOM_MRP_MATERIALS = [
  { materialCode: 'IC-MCU-32F', materialName: '主控 MCU', unit: 'PCS', grossRequirement: 2600, onHand: 800, scheduledReceipts: 400, safetyStock: 600, leadTimeDays: 28, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'SEN-CORE-05', materialName: '传感芯体', unit: 'PCS', grossRequirement: 3900, onHand: 1200, scheduledReceipts: 0, safetyStock: 800, leadTimeDays: 21, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'PCB-4L-200', materialName: '四层板', unit: 'PCS', grossRequirement: 1300, onHand: 600, scheduledReceipts: 300, safetyStock: 200, leadTimeDays: 14, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'CAP-100U', materialName: '钽电容', unit: 'PCS', grossRequirement: 15600, onHand: 8200, scheduledReceipts: 3000, safetyStock: 1200, leadTimeDays: 10, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'HSG-ABS-200', materialName: '外壳组件', unit: 'SET', grossRequirement: 1300, onHand: 500, scheduledReceipts: 200, safetyStock: 150, leadTimeDays: 5, orderType: 'MAKE', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', unit: 'PCS', grossRequirement: 1300, onHand: 320, scheduledReceipts: 500, safetyStock: 100, leadTimeDays: 3, orderType: 'MAKE', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'CBL-PWR', materialName: '电源线', unit: 'PCS', grossRequirement: 1300, onHand: 900, scheduledReceipts: 0, safetyStock: 200, leadTimeDays: 7, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'LBL-NAME', materialName: '铭牌', unit: 'PCS', grossRequirement: 1300, onHand: 1500, scheduledReceipts: 0, safetyStock: 100, leadTimeDays: 5, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'SEAL-RING', materialName: '密封圈', unit: 'PCS', grossRequirement: 3900, onHand: 2100, scheduledReceipts: 0, safetyStock: 500, leadTimeDays: 12, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' },
  { materialCode: 'SCR-M3', materialName: '螺钉', unit: 'PCS', grossRequirement: 10400, onHand: 12000, scheduledReceipts: 0, safetyStock: 1000, leadTimeDays: 6, orderType: 'BUY', source: 'MPS-2026-1201 / BOM-2026-0001' }
]

export const MOM_MRP_DEFAULT_PARAMS = {
  demandDate: '2026-12-22',
  horizonDays: 30,
  lotPolicy: 'LOT_FOR_LOT',
  includeInventory: true,
  safetyStockMode: 'MATERIAL',
  planScope: 'CONFIRMED_MPS'
}

export const MOM_CAPACITY = {
  weeks: [
    { key: '2026-W51', label: 'W51', range: '12/14-12/20' },
    { key: '2026-W52', label: 'W52', range: '12/21-12/27' },
    { key: '2026-W01', label: 'W01', range: '12/28-01/03' },
    { key: '2026-W02', label: 'W02', range: '01/04-01/10' },
    { key: '2026-W03', label: 'W03', range: '01/11-01/17' },
    { key: '2026-W04', label: 'W04', range: '01/18-01/24' }
  ],
  rows: [
    { workCenterCode: 'WC-SMT-01', workCenterName: 'SMT 贴片一线', capacityHours: 160, loads: [148, 166, 158, 132, 120, 138] },
    { workCenterCode: 'WC-WAVE-01', workCenterName: '波峰焊线', capacityHours: 120, loads: [96, 112, 104, 88, 92, 76] },
    { workCenterCode: 'WC-ASM-02', workCenterName: '总装二线', capacityHours: 160, loads: [172, 186, 168, 154, 142, 150] },
    { workCenterCode: 'WC-TEST-01', workCenterName: '老化测试间', capacityHours: 240, loads: [210, 228, 196, 180, 168, 150] },
    { workCenterCode: 'WC-PACK-01', workCenterName: '包装线', capacityHours: 160, loads: [120, 136, 128, 112, 104, 96] },
    { workCenterCode: 'WC-CNC-01', workCenterName: '精密加工中心', capacityHours: 96, loads: [88, 96, 110, 102, 94, 84] }
  ]
}

export const MOM_APS = {
  from: '2026-12-14',
  to: '2026-12-27',
  version: 'APS-2026.12.18-A',
  updatedAt: '2026-12-18T07:30:00',
  rows: [
    {
      workCenterCode: 'WC-SMT-01',
      workCenterName: 'SMT 贴片一线',
      tasks: [
        { id: 'aps_01', orderNo: 'WO-2026-1181', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 600, unit: 'PCS', start: '2026-12-14', end: '2026-12-15', status: 'RELEASED', priority: 'HIGH' },
        { id: 'aps_02', orderNo: 'WO-2026-1182', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 700, unit: 'PCS', start: '2026-12-16', end: '2026-12-17', status: 'IN_PROGRESS', priority: 'HIGH' },
        { id: 'aps_03', orderNo: 'WO-2026-1185', materialCode: 'GW-MAIN-500', materialName: '网关主板', qty: 320, unit: 'PCS', start: '2026-12-18', end: '2026-12-19', status: 'PLANNED', priority: 'MEDIUM' },
        { id: 'aps_04', orderNo: 'WO-2026-1190', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 800, unit: 'PCS', start: '2026-12-21', end: '2026-12-22', status: 'PLANNED', priority: 'HIGH' },
        { id: 'aps_05', orderNo: 'WO-2026-1194', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 900, unit: 'PCS', start: '2026-12-26', end: '2026-12-27', status: 'PLANNED', priority: 'MEDIUM' }
      ]
    },
    {
      workCenterCode: 'WC-WAVE-01',
      workCenterName: '波峰焊线',
      tasks: [
        { id: 'aps_06', orderNo: 'WO-2026-1179', materialCode: 'SA-PWR-12V', materialName: '12V 电源模块', qty: 2400, unit: 'PCS', start: '2026-12-14', end: '2026-12-16', status: 'IN_PROGRESS', priority: 'MEDIUM' },
        { id: 'aps_07', orderNo: 'WO-2026-1183', materialCode: 'FL-WPCB-01', materialName: '无磁采样板', qty: 2400, unit: 'PCS', start: '2026-12-18', end: '2026-12-19', status: 'PLANNED', priority: 'HIGH' },
        { id: 'aps_08', orderNo: 'WO-2026-1187', materialCode: 'SA-PWR-12V', materialName: '12V 电源模块', qty: 3600, unit: 'PCS', start: '2026-12-20', end: '2026-12-22', status: 'PLANNED', priority: 'LOW' }
      ]
    },
    {
      workCenterCode: 'WC-ASM-02',
      workCenterName: '总装二线',
      tasks: [
        { id: 'aps_09', orderNo: 'WO-2026-1180', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', qty: 400, unit: '台', start: '2026-12-15', end: '2026-12-17', status: 'IN_PROGRESS', priority: 'HIGH' },
        { id: 'aps_10', orderNo: 'WO-2026-1186', materialCode: 'SA-ANT-4G', materialName: '4G 天线组件', qty: 5000, unit: 'PCS', start: '2026-12-19', end: '2026-12-21', status: 'PLANNED', priority: 'MEDIUM' },
        { id: 'aps_11', orderNo: 'WO-2026-1191', materialCode: 'FG-FLM-100', materialName: '智能水表基表 FLM-100', qty: 1200, unit: '台', start: '2026-12-23', end: '2026-12-25', status: 'PLANNED', priority: 'HIGH' }
      ]
    },
    {
      workCenterCode: 'WC-TEST-01',
      workCenterName: '老化测试间',
      tasks: [
        { id: 'aps_12', orderNo: 'WO-2026-1184', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', qty: 400, unit: '台', start: '2026-12-14', end: '2026-12-20', status: 'RELEASED', priority: 'HIGH' },
        { id: 'aps_13', orderNo: 'WO-2026-1188', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 700, unit: 'PCS', start: '2026-12-21', end: '2026-12-26', status: 'PLANNED', priority: 'MEDIUM' }
      ]
    },
    {
      workCenterCode: 'WC-PACK-01',
      workCenterName: '包装线',
      tasks: [
        { id: 'aps_14', orderNo: 'WO-2026-1189', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', qty: 400, unit: '台', start: '2026-12-17', end: '2026-12-18', status: 'PLANNED', priority: 'HIGH' },
        { id: 'aps_15', orderNo: 'WO-2026-1192', materialCode: 'FG-FLM-100', materialName: '智能水表基表 FLM-100', qty: 1200, unit: '台', start: '2026-12-22', end: '2026-12-23', status: 'PLANNED', priority: 'HIGH' },
        { id: 'aps_16', orderNo: 'WO-2026-1193', materialCode: 'FG-HUB-8', materialName: '采集集中器 FLM-HUB8', qty: 260, unit: '台', start: '2026-12-25', end: '2026-12-26', status: 'PLANNED', priority: 'MEDIUM' }
      ]
    }
  ]
}

export const MOM_WORK_ORDERS = [
  { id: 'wo_6001', orderNo: 'WO-2026-1181', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 600, unit: 'PCS', workCenterCode: 'WC-SMT-01', workCenterName: 'SMT 贴片一线', planStart: '2026-12-14', planEnd: '2026-12-15', status: 'RELEASED', sourceMpsNo: 'MPS-2026-1201', releasedAt: '2026-12-12T10:20:00', releasedBy: '林清' },
  { id: 'wo_6002', orderNo: 'WO-2026-1182', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 700, unit: 'PCS', workCenterCode: 'WC-SMT-01', workCenterName: 'SMT 贴片一线', planStart: '2026-12-16', planEnd: '2026-12-17', status: 'IN_PROGRESS', sourceMpsNo: 'MPS-2026-1201', releasedAt: '2026-12-12T10:22:00', releasedBy: '林清' },
  { id: 'wo_6003', orderNo: 'WO-2026-1183', materialCode: 'FL-WPCB-01', materialName: '无磁采样板', qty: 2400, unit: 'PCS', workCenterCode: 'WC-WAVE-01', workCenterName: '波峰焊线', planStart: '2026-12-18', planEnd: '2026-12-19', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1202', releasedAt: '', releasedBy: '' },
  { id: 'wo_6004', orderNo: 'WO-2026-1184', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', qty: 400, unit: '台', workCenterCode: 'WC-TEST-01', workCenterName: '老化测试间', planStart: '2026-12-14', planEnd: '2026-12-20', status: 'RELEASED', sourceMpsNo: 'MPS-2026-1201', releasedAt: '2026-12-11T16:40:00', releasedBy: '林清' },
  { id: 'wo_6005', orderNo: 'WO-2026-1185', materialCode: 'GW-MAIN-500', materialName: '网关主板', qty: 320, unit: 'PCS', workCenterCode: 'WC-SMT-01', workCenterName: 'SMT 贴片一线', planStart: '2026-12-18', planEnd: '2026-12-19', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1203', releasedAt: '', releasedBy: '' },
  { id: 'wo_6006', orderNo: 'WO-2026-1186', materialCode: 'SA-ANT-4G', materialName: '4G 天线组件', qty: 5000, unit: 'PCS', workCenterCode: 'WC-ASM-02', workCenterName: '总装二线', planStart: '2026-12-19', planEnd: '2026-12-21', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1204', releasedAt: '', releasedBy: '' },
  { id: 'wo_6007', orderNo: 'WO-2026-1187', materialCode: 'SA-PWR-12V', materialName: '12V 电源模块', qty: 3600, unit: 'PCS', workCenterCode: 'WC-WAVE-01', workCenterName: '波峰焊线', planStart: '2026-12-20', planEnd: '2026-12-22', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1205', releasedAt: '', releasedBy: '' },
  { id: 'wo_6008', orderNo: 'WO-2026-1188', materialCode: 'FL-PCBA-200', materialName: '主控板 PCBA', qty: 700, unit: 'PCS', workCenterCode: 'WC-TEST-01', workCenterName: '老化测试间', planStart: '2026-12-21', planEnd: '2026-12-26', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1201', releasedAt: '', releasedBy: '' },
  { id: 'wo_6009', orderNo: 'WO-2026-1189', materialCode: 'FG-FLM-200', materialName: '智能计量终端 FLM-200', qty: 400, unit: '台', workCenterCode: 'WC-PACK-01', workCenterName: '包装线', planStart: '2026-12-17', planEnd: '2026-12-18', status: 'PLANNED', sourceMpsNo: 'MPS-2026-1201', releasedAt: '', releasedBy: '' },
  { id: 'wo_6010', orderNo: 'WO-2026-1178', materialCode: 'FG-DTU-30', materialName: '无线数传终端 FLM-DTU30', qty: 600, unit: '台', workCenterCode: 'WC-PACK-01', workCenterName: '包装线', planStart: '2026-12-08', planEnd: '2026-12-10', status: 'DONE', sourceMpsNo: 'MPS-2026-1206', releasedAt: '2026-12-05T09:10:00', releasedBy: '周岚' }
]

export function createSeed() {
  return {
    boms: JSON.parse(JSON.stringify(MOM_BOMS)),
    routes: JSON.parse(JSON.stringify(MOM_ROUTES)),
    ecns: JSON.parse(JSON.stringify(MOM_ECNS)),
    mps: JSON.parse(JSON.stringify(MOM_MPS)),
    mrpMaterials: JSON.parse(JSON.stringify(MOM_MRP_MATERIALS)),
    mrpParams: { ...MOM_MRP_DEFAULT_PARAMS },
    mrpRuns: [],
    capacity: JSON.parse(JSON.stringify(MOM_CAPACITY)),
    aps: JSON.parse(JSON.stringify(MOM_APS)),
    workOrders: JSON.parse(JSON.stringify(MOM_WORK_ORDERS))
  }
}
