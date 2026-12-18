# P40 商旅与差旅 / 资金与银企 / 集团合并（前端）交付报告

## 一、基线与提交

| 项目 | 内容 |
| --- | --- |
| 基线提交 | `4814a60`（P2 批次一制造闭环） |
| 分支 | `p2-batch1-manufacturing`（本地，未 push） |
| 功能提交 | `c36b7d9b37c1f77622b5003799f7b83749f03ac4` |
| 变更规模 | 57 个文件，+9293 / −23 |
| 交付物 | `fenglin-cloud-hub-p40-fin-travel-treasury-consolidation.bundle`、`p40-fin-travel-treasury-consolidation.patch`（均位于共享目录） |

取基线步骤与要求一致：先取 `mom-plan-complete` bundle，再取 `p2-batch1-manufacturing` bundle，随后从 `4814a60` 建立/切回本地分支 `p2-batch1-manufacturing` 后实施。

## 二、交付内容

### 1. 商旅与差旅（`web/fin-app/src/travel`）

- 差旅看板：待审批、在途、本月支出、标准内节约、超标与待回写 KPI；6 个月支出/预算趋势；待审批申请与近期预订。
- 出差申请与审批：状态/关键词筛选、新建申请（草稿/提交）、提交、审批、驳回；审批分离（申请人不可审批本人申请）。
- 差旅标准对照：职级 × 城市类别（A/B/C）住宿、伙食、市内交通、舱位标准表；标准速查（住宿单价/舱位超标测算）。
- 预订与变更：机票/酒店/用车筛选，改签（日期、手续费、原因）、取消（原因）；已出行/已取消/已对账预订禁用并说明原因。
- 月度对账与回写：期间筛选、申请/预订笔数、对账金额、差异、发票数；确认态对账单回写费用报销单号，重复回写被拒绝。

### 2. 资金与银企（`web/fin-app/src/treasury`）

- 资金看板：总余额、可用/冻结、今日流入流出、待执行指令、在库票据；7 日头寸柱状预测；资金预警（账户冻结、大额待执行、计划待审批、票据到期）；重点账户与币种头寸。
- 银行账户：账户/开户行/主体搜索、账户类型、余额与可用/冻结、状态、最近同步；开户销户说明为财务共享办理。
- 资金计划：按期间/状态筛选，法人主体 × 活动类别的计划与实际流入流出、净额差异、提交审批；偏差超 20% 禁止提交。
- 收付款指令：类型/状态筛选，新建指令（付款/收款、账户、方式、计划日期）、保存草稿/提交、银企直连执行（回单号回写）；草稿不可直接执行。
- 头寸与余额：币种头寸（账面/可用/冻结/汇率/折人民币）、法人主体余额占比、7 日头寸预测表。
- 票据管理：银行承兑/商业承兑/信用证筛选，票面、出票/到期、在库/贴现/背书/到期状态，背书登记被背书人。
- 归集视图：归集关系分组（主账户、规则、留存阈值、子账户余额与已归集）、上划/下拨流水与失败流水。

### 3. 集团合并（`web/fin-app/src/consolidation`）

- 合并架构与持股：集团信息、合并层级、报告币种、审计机构；主体层级缩进、直接持股/最终受益、全资/权益法/成本法、少数股东、注册资本。
- 内部交易对账：期间/状态筛选，出让方→受让方、交易金额、已对账、差异；登记对方确认金额，差异保留为「存在差异」。
- 抵消分录：期间/状态筛选，抵消类型（内部往来、收入成本、投资权益、未实现损益）、借贷科目、金额、范围；新增草稿、过账；编制人不可过账本人分录。
- 合并三表：合并资产负债表/利润表/现金流量表切换，合并前金额 − 抵消金额 = 合并数，勾稽平衡校验。
- 多口径披露：CAS / IFRS / 管理口径并列对照与差异说明、当前口径高亮、分部报告（收入、利润、资产、占比）。

### 4. 权限

新增权限点：`fin:travel:read|write|approve`、`fin:treasury:read|write|execute`、`fin:consolidation:read|write|approve`。

- 无 read：页签不可见；直接进入时展示无权限说明卡。
- 无 write：新建/提交/改签/回写/对账/编制入口隐藏或禁用，并提示缺失权限点。
- 无 approve / execute：审批、过账、指令执行入口隐藏或按状态禁用并给出原因。
- 三权分离：出差申请与抵消分录均校验「编制人/申请人 ≠ 审批人」。
- 演示视角新增「资金主管」（travel 只读、treasury 读写执行、consolidation 只读），`readonly` 视角三个页签均锁定，用于验证权限裁剪。

### 5. 工作台接入

- 应用清单展开新增 `fl-fin-travel`、`fl-fin-treasury`、`fl-fin-consolidation`，入口分别为 `/apps/fin?tab=travel|treasury|consolidation`。
- 占位/未订阅清单项同样接管为可启动入口（`READY`），`FinAppView` 增加三个页签的标题与副标题。
- mock 与真实模式均可启动：mock 默认开启；真实模式请求 `/api/fin/travel/**`、`/api/fin/treasury/**`、`/api/fin/consolidation/**`。

### 6. 架构与适配层

- 沿用 fin-app 脚手架：`constants / actions / mock / backend / 视图组件 / __tests__` 分层。
- 真实模式字段差异集中在 `travel/backend.js`、`treasury/backend.js`、`consolidation/backend.js`，状态码、金额、日期、命名差异统一归一化；后端契约未就绪部分按 `/api/fin/**` REST 资源约定实现，联调时仅收敛适配层。
- 响应式：沿用 `fin-*` 栅格与断点，筛选区、KPI、表格、模态框在窄屏单列展示；统一加载、空、错误态与重试。

## 三、构建与测试

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| 全量构建 | `npm run build` | 通过（含 fin-app / workbench / 其他工作区） |
| fin-app 测试 | `npm test -w @fl/fin-app` | 27 个测试文件、139 个用例全部通过 |
| workbench 测试 | `npm test -w @fl/workbench` | 5 个测试文件、43 个用例全部通过 |

新增测试覆盖：

- `travel/__tests__/mock.spec.js`：看板、申请提交/审批分离、新建、改签取消、对账回写与权限/状态判定。
- `travel/__tests__/TravelRequests.spec.js`：无编制权限禁用新建、无审批权限隐藏入口、审批调用、创建调用。
- `treasury/__tests__/mock.spec.js`：看板、计划提交、指令新建/执行、草稿与失败指令、票据背书、头寸与归集。
- `treasury/__tests__/TreasuryInstructions.spec.js`：执行权限隐藏、编制权限禁用、待执行指令执行调用、草稿执行禁用说明。
- `consolidation/__tests__/mock.spec.js`：架构汇总、内部交易差异对账、抵消编制与审批分离、三表勾稽、多口径披露。
- `consolidation/__tests__/EliminationView.spec.js`：无权限隐藏/禁用、编制人不可过账本人分录、新增分录调用。
- `workbench/src/__tests__/app-manifest.spec.js`：三个新入口展开与占位接管断言。

## 四、截图（10 张，`docs/screenshots/`）

1. `p40-01-travel-dashboard.png` 商旅看板
2. `p40-02-travel-requests.png` 出差申请与审批
3. `p40-03-travel-standards.png` 差旅标准对照与速查
4. `p40-04-travel-bookings.png` 预订与改签取消
5. `p40-05-travel-reconciliation.png` 月度对账与回写
6. `p40-06-treasury-dashboard.png` 资金看板
7. `p40-07-treasury-instructions.png` 收付款指令与执行
8. `p40-08-treasury-sweep.png` 资金归集视图
9. `p40-09-consolidation-statements.png` 合并三表
10. `p40-10-consolidation-disclosure.png` 多口径披露

截图以 fin-app 独立入口 mock 模式、1440×1100 视口生成。

## 五、约束遵守

未修改 `platform/`、`domains/`、`deploy/`、`scripts/`、`README.md`、`ecosystem/contracts/openapi/fin.yaml`；未 push；提交位于本地 `p2-batch1-manufacturing` 分支。

## 六、未完成项与集成注意事项

1. `ecosystem/contracts/openapi/fin.yaml` 尚未收录三域端点，真实模式按 `/api/fin/{travel|treasury|consolidation}/**` REST 约定实现；后端契约落地后需在三个 `backend.js` 收敛字段与状态枚举，并补充契约测试。
2. 真实模式依赖网关、租户上下文与权限点下发；`fin:travel:*`、`fin:treasury:*`、`fin:consolidation:*` 需在平台角色中配置后方可在工作台可见。
3. 银企直连、商旅平台、合并工作底稿的真实回单/对账文件未接入，当前 mock 覆盖交互与状态流转；对接后需补充幂等、失败重试与审计留痕。
4. 合并三表与披露为演示口径数据，尚未与总账/合并引擎实时联调；多币种折算与少数股东权益分摊需后端提供计算结果。
5. 未编写端到端（E2E）测试与截图脚本；截图通过 Chrome headless 对 mock 独立入口生成，后续可纳入 CI。
6. 出差申请附件、审批流配置、票据影像、抵消模板等扩展能力未在本次范围实现。
