# 10 · P4 发布候选收口报告（p4-release）

> 生成时间：2026-12-19 22:05 +08:00  
> 分支：`p4-release`（本地，未 push）  
> 验证时 HEAD：`2e8968b`（`fix(http): 请求头上限统一调至 32KB`）  
> 报告/结果/证据提交在其之上（仅文档与证据，无代码变更）  
> 基线：`df826e1`（`p3-evidence`）  
> 环境：5 vCPU / 10 GB 单机，PostgreSQL 17.12、JDK 21.0.13、Spring Boot 3.3.5、k6 0.54.0，压测机与 SUT 同机

## 0. 结论先行（必读）

1. **`p4-gaps` 已合入**：`df826e1` → `f15aa8f` 四个提交，`--no-ff` 合并为 `b75d379`，历史保留。
2. **`p4-perf`（`1589800`）未能合入**：任务指定的交付路径
   `/trae/shared/agv2_d5fc9423341d675207be12fe8bd2d0e90920fc2a/p52-perf/`
   自 10:23 起一直不存在（该 agent 共享目录下只有 `p47-perf/`），`origin` 也没有 `p4-perf` 引用，
   本机无法解析 `1589800`、无法校验其 SHA/祖先关系，也无法取得 bundle/patch。
   **因此 `p4-release` 当前 = `p3-evidence` + `p4-gaps` + 请求头配置修复，不含 p4-perf 的 BI/MRP/报销写优化、连接池/中继参数与网关压缩。**
3. 标签 `p4-release` 已按任务要求打在 `2e8968b`，但**标注了“p4-perf 未合入、禁止发布”**；取得 perf 交付后必须重做合并、全量验证与复压，再移动标签。
4. 在**当前树**上：`mvn -B clean test` 635 用例全绿、前端 15 个工作区构建通过、H2/PG 冒烟各 391 项通过、
   三员 PG 实录 40 项通过、证据包 17 项全 PASS；性能未因安全改动回退（读侧多数优于 P3，写侧持平）。
5. 三个遗留项均已复测并给出可执行结论（§5）：Outbox 单库中继纯排空上限约 **200 事件/s**；
   8,194 字节请求头在 Tomcat/Netty 分别触发 **400/431**，配置修复已验证；工作台/财务 50 VU 超线主因是
   **SQL 全表聚合 + 连接池 10**，序列化次之。

---

## 1. 合并处理

### 1.1 SHA 与祖先关系校验

| 引用 | 期望 | 实际 | 结论 |
| --- | --- | --- | --- |
| `df826e1`（基线 `p3-evidence`） | `df826e1` | `df826e1393dc53abd78a3e6a62ed25ae560c8a4a` | ✅ 与 P51 交付一致 |
| `p4-gaps` HEAD | `f15aa8f` | `f15aa8f3456a980fc662c46fb65551ecae44aafe` | ✅ |
| `p4-perf` | `1589800` | 无法解析（bundle/分支均不存在） | ❌ 缺失 |
| 祖先关系 | `df826e1` ⊂ `f15aa8f` | `git merge-base --is-ancestor` 通过 | ✅ |
| P51 bundle SHA256 | 清单 | `sha256sum -c` 两项 OK | ✅ |
| P52-gaps bundle SHA256 | 清单 | `sha256sum -c` 四项 OK | ✅ |

`p4-gaps` 提交链：

```
df826e1  chore(compliance): 补齐等保三级制度与证据链，产出可重复取证包
  └─ cf51058 feat(p4): 补齐等保三级 P0 技术缺口（三员/生命周期/服务间认证/国密与KMS/审计锚定/审计覆盖/迁移治理）
     └─ 31a8e75 chore(compliance): 证据采集增加服务间认证/KMS/锚定/三员实录与测试空报告检测
        └─ 3ad3140 chore(compliance): 证据包密钥清单仅列版本 ID
           └─ f15aa8f chore(evidence): P4 PostgreSQL 证据包 17 项全 PASS
```

### 1.2 分支与合并

```bash
git branch p4-baseline df826e1
git branch p4-gaps     f15aa8f
git checkout -b p4-release df826e1
git merge --no-ff --no-edit p4-gaps        # b75d379，无冲突
git commit -m "fix(http): 请求头上限统一调至 32KB"   # 2e8968b
```

当前历史：

```
* 2e8968b fix(http): 请求头上限统一调至 32KB
*   b75d379 Merge branch 'p4-gaps' into p4-release
|\
| * f15aa8f chore(evidence): P4 PostgreSQL 证据包 17 项全 PASS
| * 3ad3140 / 31a8e75 / cf51058
* | df826e1 (p3-evidence)
```

- 合并无冲突；`p4-gaps` 的 144 文件（+8,574/−213）全部进入合并树。
- **缺失的 `p4-perf` 合并位**：取得 bundle 后应在 `b75d379` 之上再执行
  `git merge --no-ff p4-perf`，并重跑 §2、§3 全部验证；当前历史里没有第二个合并父提交。

### 1.3 重点交叉面检查

| 区域 | gaps 侧改动 | 与 perf 侧关系 | 当前结论 |
| --- | --- | --- | --- |
| `platform/eventbus` | `FlEventBusAutoConfiguration`、`HttpEventTransport`（服务令牌拦截器）、`KafkaSecurityConfig`（新增）、`KafkaEventTransport` | perf 侧预期改中继参数/连接池；**无法比对** | 当前树仅 gaps 版本，单测通过；perf 合入后需复核 `FlEventBusProperties` 与 relay 参数是否被覆盖 |
| `platform/audit` | `AuditAnchorScheduler/Service`、`AuditDigest`、`Kms*Signer`、`Sm2AuditSigner`、`V104/V105` | perf 侧预期不动审计；**无法比对** | 无冲突证据；证据包 17 项 PASS |
| 网关配置 | `platform/gateway/src/main/resources/application.yml` 增 `token-status`、`service-auth`、管理端审计/IAM 路由；本次再增 `max-http-request-header-size` | perf 侧预期增压缩配置，**同文件高风险** | 当前树无压缩配置；perf 合入时该文件必冲突，需人工合并 `server.*`、`fl.*`、`spring.cloud.gateway.*` 三段 |
| `docs/perf` | **未改动**（已核对 `git diff --stat df826e1 f15aa8f -- docs/perf` 为空） | perf 侧通常只加结果文件 | 无交叉 |
| `docs/compliance` | 大量新增/修改（控制项、整改、证据包） | perf 侧不应改 | 无交叉 |

### 1.4 迁移号段复核（逐库扫描）

扫描口径：每个服务一个库，`db/migration` 与 `db/postgresql` 合并成一条版本序列；同一库内版本号必须唯一。
合并树共 **17 个模块 / 190 个迁移脚本 / 撞号 0**。

| 模块（库） | `db/migration` 最大号 | 文件数 | `db/postgresql` 最大号 | 文件数 | 合并最大号 | 下一可用 |
| --- | --- | --- | --- | --- | --- | --- |
| `domains/ai`（fl_ai） | V103 | 4 | V104 | 2 | V104 | **V105** |
| `domains/bi`（fl_bi） | V3 | 3 | V100 | 1 | V100 | **V101** |
| `domains/crm`（fl_crm） | V7 | 7 | V102 | 3 | V102 | **V103** |
| `domains/eam`（fl_eam） | V5 | 5 | V101 | 2 | V101 | **V102** |
| `domains/expense`（fl_expense） | V4 | 4 | V100 | 1 | V100 | **V101** |
| `domains/fin`（fl_fin） | V10 | 10 | V104 | 5 | V104 | **V105** |
| `domains/grc`（fl_grc） | V5 | 5 | V101 | 2 | V101 | **V102** |
| `domains/hcm`（fl_hcm） | V11 | 11 | V104 | 5 | V104 | **V105** |
| `domains/mom`（fl_mom） | V103 | 6 | V104 | 3 | V104 | **V105** |
| `domains/oac`（fl_oac） | V7 | 7 | V102 | 3 | V102 | **V103** |
| `domains/pay`（fl_pay） | V3 | 3 | V100 | 1 | V100 | **V101** |
| `domains/pm`（fl_pm） | V3 | 3 | V100 | 1 | V100 | **V101** |
| `domains/scm`（fl_scm） | V6 | 6 | V101 | 2 | V101 | **V102** |
| `domains/workbench`（fl_workbench） | V30 | 30 | V101 | 2 | V101 | **V102** |
| `platform/audit`（fl_audit） | V104 | 4 | V105 | 4 | V105 | **V106** |
| `platform/iam`（fl_iam） | V104 | 38 | V105 | 3 | V105 | **V106** |
| `platform/tenant`（fl_tenant） | V3 | 3 | V100 | 1 | V100 | **V101** |

gaps 侧重编号结果与 `docs/architecture/07-数据库迁移版本规范.md` 一致：

| 服务 | 原版本 | 新版本 | 说明 |
| --- | --- | --- | --- |
| IAM | V36 | V102 | MFA 种子密文列 |
| AI | V4 | V103 | 运行序列建表 |
| MOM | V6 | V103 | MRP 运行锁 |
| AI | V102 | V104 | RLS 依赖建表，必须后置 |
| MOM | V102 | V104 | 同上 |

> 结论：**本轮没有再次撞号**。`repair-flyway-history.sh` 已覆盖存量库 36→102、4→103、6→103、102→104；
> 取得 `p4-perf` 后必须重跑本扫描（perf 侧若新增迁移，只能在各库“下一可用”号之上续号）。

---

## 2. 全量验证（验证时 HEAD `2e8968b`；报告提交仅加文档与证据）

| 项 | 命令/脚本 | 结果 | 证据 |
| --- | --- | --- | --- |
| 后端全量测试 | `mvn -B clean test` | **635 用例，失败 0，错误 0，跳过 1**，267 个测试类，`BUILD SUCCESS` | `/tmp/mvn-test-final.log`、`*/surefire-reports/*.xml` |
| 前端构建 | `npm install --no-audit --no-fund` + `npm run build` | 15 个工作区全部构建成功（workbench/admin/expense/hcm/fin/eam/grc/pay/oac/scm/crm/pm/bi/mom/ai） | `/tmp/npm-build-final.log` |
| H2 全量冒烟 | `python3 scripts/smoke-test.py`（H2 默认 profile） | **391 项通过，0 失败** | `/tmp/smoke-h2-final.log` |
| PostgreSQL 全量冒烟 | `SPRING_PROFILES_ACTIVE=postgres` + `scripts/smoke-test.py` | **391 项通过，0 失败**（含缺令牌 401、工作台缺令牌 401） | `/tmp/smoke-pg-final.log` |
| 三员 PG+RLS 实录 | `scripts/compliance/verify-three-admins.py` | **40 项通过，0 失败**（首次改密、MFA 绑定/挑战、三入口分离、越权 403、授权+审计同账号 403、KMS 轮换、日终锚定与区间校验） | `/tmp/three-admins-pg-final.log` |
| 证据包 | `scripts/compliance/collect-evidence.sh --env pg --mfa ...` | **PASS 17 / FAIL 0 / SKIP 0**，RLS 386 表/385 启用/390 策略，迁移 190/17/dup 0 | `docs/compliance/08-送测证据包/20261219T135929Z-2e8968b/` |
| 请求头修复验证 | 直连 8086 / 网关 8080 发送 8,194B `X-FL-Perms` | 修复前 **400（Tomcat）/431（Netty）**；修复后均 **401**（进入鉴权而非被容器拒绝） | §5.2 |

> 环境注：本机 PostgreSQL 默认 `max_connections=100`，17 个服务 × Hikari 默认 10 会在启动时打满；
> 本次验证将 `max_connections` 调至 500（`ALTER SYSTEM`），**属于压测环境适配，不是代码改动**。

---

## 3. 性能总表（当前树，p4-gaps + 头修复）

> 原始 `*-requests.csv` 单轮 560 MB，未纳入仓库，仅保留 summary/stages/metrics（`docs/perf/results/p53-gaps/`）。
> 单机同机压测，绝对值不能外推生产容量。

### 3.1 逐档稳态（P95，ms）

| 场景 | 10 VU | 50 VU | 100 VU | 200 VU | 阈值 | 判定 |
| --- | --- | --- | --- | --- | --- | --- |
| 混读 read-mix | 140 | 694 | 1,592 | 864（P99 60s，错误 1.63%） | ≤200 | 10 VU ✅；≥50 VU ❌ |
| 工作台 summary/todos | 117 | **579** | 1,153 | — | ≤200 | 10 VU ✅；50 VU ❌ |
| HCM | 90 | **353** | — | — | ≤200 | 10 VU ✅；50 VU ❌ |
| 财务（报表/凭证） | 157 | **607** | — | — | ≤200（报表 900） | 10 VU ✅；50 VU ❌ |
| SCM 库存 | 55 | **253** | — | — | ≤200 | 50 VU 接近，❌ |
| BI 10/50 | 378 | **1,912** | — | — | ≤900 | 10 VU ✅；50 VU ❌（未 OOM） |
| AI 预测 | — | — | — | **1,217** | ≤900（预测） | ❌（0 错误） |
| MRP | 2 VU：1,283 | 5 VU：3,666 | — | — | ≤500 | ❌ |
| 报销写（submit-only，100/200 合并） | — | — | — | **1,118**（193 rps） | ≤500 | ❌ |
| 混写 write-mix | — | — | 745 | **1,472** | ≤500 | ❌（错误 0%） |

### 3.2 与 P3（`p3-hardening` 收口）对比

| 场景 | P3 改后 P95 | 本次 P95 | 变化 | 说明 |
| --- | --- | --- | --- | --- |
| read-mix 10 VU | 185 | **140** | −24% | 安全改动未回退，读侧更快 |
| read-mix 50 VU | 1,038 | **694** | −33% | 同上 |
| 工作台 10 / 50 VU | 142 / 654 | **117 / 579** | −18% / −11% | 轻微优于 P3 |
| HCM 10 / 50 VU | 84 / 333 | **90 / 353** | +7% / +6% | 噪声级，未回退 |
| FIN 10 / 50 VU | 153 / 580 | **157 / 607** | +3% / +5% | 噪声级 |
| SCM 10 / 50 VU | 117 / 639 | **55 / 253** | −53% / −60% | 本轮数据规模/索引差异，需以同 seed 复测为准 |
| BI 10 / 50 VU | 843 / OOM | **378 / 1,912** | 50 VU 不再 OOM | 50 VU 仍超 900ms |
| 审批（50 VU） | 68 | 混写 P95 745（100 VU） | 不同口径 | 0 错误 |

> **回归判定**：`p4-gaps` 的实时令牌状态校验、服务令牌、审计锚定等安全改动**没有造成读侧回退**；
> 写侧与 P3 持平（本轮 100/200 VU 的 absolute 值受单机 CPU 限制）。真正的写/BI/MRP 优化仍未进入，
> 因为 `p4-perf` 缺失。

### 3.3 资源与错误

- 混读 200 VU：CPU 饱和（≈76% 用户态 + 系统），PG 连接 110，错误率 1.63%，max 60 s（客户端超时）。
- 混写 100/200 VU：错误率 **0%**（P3 的 AI 批次撞号、幂等 409 已修复），P95 745/1,472 ms。
- 报销 `report` 列表在数据量 5 万行时，100 VU 读写混合会**打满 10 个 Hikari 连接并超时**（见 §5.3）。

---

## 4. 交付物与校验（本目录）

| 文件 | 说明 |
| --- | --- |
| `fenglin-cloud-hub-p4-release-full.bundle` | 完整仓库（`--all`，含 `p4-release`、`p4-gaps`、`p3-evidence` 与标签） |
| `fenglin-cloud-hub-p4-release-from-df826e1.bundle` | 增量 bundle，prerequisite `df826e1`，含 `refs/heads/p4-release` 与标签 |
| `p4-release-from-df826e1.patch` | 基于 `df826e1` 的二进制安全整包 diff |
| `10-P4-release收口报告.md` | 本报告副本 |
| `SHA256SUMS.txt` | 上述文件校验和 |

```bash
sha256sum -c SHA256SUMS.txt
git clone fenglin-cloud-hub-p4-release-full.bundle hub && cd hub
git log --oneline --graph -8
```

---

## 5. 三个遗留项：核实结论

### 5.1 Outbox 排空吞吐（100/200 VU）

**方法**：在合并树上用 `submit-only`（仅报销提交，不含未分页列表）加压，2 s 采样
`fl_expense.outbox_event` 的 `PENDING/SENT/DEAD`；分别测试默认配置与调参配置。

默认配置（`batch-size=50`、`interval=1000ms`、`inline-flush=true`）：

| VU | 事件产生速率 | 排空速率 | PENDING 峰值 | DEAD | 结论 |
| --- | --- | --- | --- | --- | --- |
| 100 | ≈ 397/s | ≈ 397/s | 16 | 0 | 无积压 |
| 200 | ≈ 385/s | ≈ 385/s | 16 | 0 | 无积压 |

调参配置（`batch-size=500`、`interval=100ms`、`inline-flush=false`）：

| 阶段 | 产生速率 | 排空速率 | 积压 | 说明 |
| --- | --- | --- | --- | --- |
| 200 VU 加压中 | ≈ 682/s | ≈ 2/s | 52,048 | 请求线程占满 10 个连接，单线程 relay 抢不到连接 |
| 停止加压后 | 0 | **≈ 200/s** | 52,048 → 0（约 4.3 min） | 纯排空上限 |

**结论**：

1. 当前代码的单库中继只有 **1 个调度线程**，串行 HTTP 投递到 2 个订阅方，纯排空上限 **≈200 事件/s**；
   `batch-size` 从 50 加到 500、`interval` 从 1000 ms 降到 100 ms 只能减少“空转”，不能突破串行投递上限。
2. 默认配置之所以“看不到积压”，是因为 `inline-flush=true` 把投递放进了**请求线程**（提交后立即发 HTTP），
   等于用业务线程池并行投递；代价是写延迟与事件投递强耦合（报销 P95 因此升高，且下游抖动会拖慢写）。
3. 调参并把 inline 关掉后，relay 与写请求**争抢同一个 Hikari 池（默认 10）**，加压期间几乎饿死（≈2/s），
   说明“只调 batch/interval”无效，必须同时解决连接池隔离/扩池与消费并行度。
4. **判断依据**：单库 relay 在“写 200 VU”下产生 ≈680/s，已远超 200/s 的排空上限；生产 5 万 QPS 目标下事件量更大，
   单库单线程中继必然积压。**生产必须 Kafka（或至少按租户分片 + 多 relay 线程 + 独立连接池），不能依赖单库轮询。**
5. **迁移步骤**（下一轮，不在本轮实施）：
   1. 保留 `outbox_event` 作为事务性发件箱；新增 Kafka producer relay（按 `tenant_id` 分区，`event_id` 为幂等键）。
   2. 消费者组按域拆分（workbench/fin/audit/BI），消费端用 `ON CONFLICT` 幂等落库（已有规范）。
   3. 灰度：`fl.events.transport=kafka` 按服务逐个切换；保留 HTTP relay 作为降级开关。
   4. 监控：`outbox_pending`、`oldest_pending_age`、relay 每秒投递数、Kafka lag；积压 > 1 万或最老 > 60 s 告警。
   5. 回滚：切回 `transport=http` + `inline-flush=true`，保留 outbox 数据可重放。
   6. 若暂不上 Kafka：至少把 relay 改为 `FOR UPDATE SKIP LOCKED` 分片 + 每分片一线程 + 独立 Hikari 池，
      目标 ≥1,000 事件/s；这仍不是 5 万 QPS 的长期方案。

### 5.2 请求头 8,194 字节

**现状**：19 个服务的 `application.yml` 原先均未配置 `server.max-http-request-header-size`，
Tomcat 与 Spring Cloud Gateway（Netty）都使用默认 **8 KB**。权限以 `X-FL-Perms` 逗号串 + JWT `perms` claim 下发，
权限点增多后单头超过 8 KB。

**复现（修复前，实测）**：

| 入口 | 8,090 B | 8,091 B | 8,135 B | 8,136 B | 8,194 B |
| --- | --- | --- | --- | --- | --- |
| 直连工作台 8086（Tomcat） | 401 | **400** | 400 | 400 | **400** |
| 网关 8080（Netty） | 401 | 401 | 401 | **431** | **431** |

- 直连服务：`X-FL-Perms` ≥8,091 B 即被 Tomcat 拒绝（`400`，请求未进入应用）。
- 经网关：≥8,136 B 被 Netty 拒绝（`431 Request Header Fields Too Large`）。
- 因此 8,194 B 的权限头在两层都会失败；网关先返回 431，绕过网关直连则 400。

**配置修复（已提交 `2e8968b`，19 个 `application.yml`）**：

```yaml
server:
  max-http-request-header-size: 32KB
```

验证（同一请求头，修复后）：8,194 B / 16,000 B 均返回 **401**（进入鉴权），32,700 B 仍 400（超过 32 KB 上限），
即上限确实生效；网关限流配置未动（`fl.rate-limit.enabled/capacity/refill` 保持原值），仍按租户/路径限流。
本轮**未改权限模型**、未改令牌内容。

**权限位图中期方案（建议下一轮）**：

1. JWT 只保留 `sub/tenant/roles/perm_version`，不携带全量权限点；服务端按 `perm_version` 查 authz 缓存（Redis/Caffeine）。
2. 权限集合用 Roaring Bitmap/前缀树编码并压缩，单头控制在 2 KB 内；或直接改为服务端会话 + 短期票据。
3. 网关增加“请求头预算”指标（`X-FL-Perms` 长度 P95/P99），超过 4 KB 告警；32 KB 只是止损，不是长期方案。

### 5.3 工作台/财务 50 VU 读超线

**实测**：工作台 50 VU P95 **579 ms**、财务 50 VU P95 **607 ms**（阈值 200 ms）。
压测期间线程栈：工作台 **80** 个请求线程阻塞在 `HikariPool.getConnection`，财务 **48** 个；
两个服务 Hikari 均为默认 `maximumPoolSize=10`。

`pg_stat_statements`（50 VU，按总耗时排序）：

| 库 | 调用 | 平均 | 总耗时 | SQL 特征 |
| --- | --- | --- | --- | --- |
| fl_workbench | 4,372 | 76.8 ms | 336 s | `wb_todo` 按 status 聚合 + unread 过滤，每次 summary 都全量扫 |
| fl_workbench | 3,295 | 74.2 ms | 244 s | `wb_message` 按 category 聚合 |
| fl_workbench | 964 | 150.6 ms | 145 s | `COUNT(*) ... LOWER(title) LIKE ?` 分页计数，无 trigram/前缀索引 |
| fl_workbench | 469 | 290.2 ms | 136 s | 同上，关键词更宽 |
| fl_fin | 7,100 | 115.0 ms | 817 s | 资产负债表：按科目 `COALESCE(opening,0)` 聚合 20,000 凭证/40,000 分录 |
| fl_fin | 11,849 | 3.6 ms | 43 s | 凭证列表（本身不慢，但调用量大） |

**瓶颈排序**：

1. **SQL（主因）**：工作台 summary 一次请求发起 6~8 条独立聚合（todo 状态/类型、message 分类、count），
   每条都按 `tenant_id` 全表聚合；待办列表的 `LOWER(title) LIKE` 计数无法走索引。
   财务资产负债表每次重算期初余额，凭证/分录表缺少覆盖索引。
2. **连接池（放大因素）**：每服务 10 连接，50 VU 即有 48~80 个线程排队；排队时间直接进入 P95。
3. **序列化（次要）**：工作台响应 P95 16.4 KB、财务 23.9 KB、SCM 98.7 KB；网关未开压缩（属 `p4-perf` 内容），
   单机 CPU 饱和时 JSON 序列化与传输会进一步推高尾延迟，但不是首要原因。

**下一轮建议（本轮不实现）**：

1. 工作台 summary 合并为 1~2 条 SQL（`FILTER` 聚合一次取回），或维护 `wb_summary` 物化表由事件增量更新；
   加复合索引 `(tenant_id, status, type, unread)`；标题检索改 `pg_trgm` GIN 或前缀索引，计数与列表共用条件。
2. 财务：新增 `fin_account_balance(tenant_id, period_no, account_id, opening, debit, credit)` 期初/发生额表，
   报表只做一次汇总；补 `fin_voucher_line(tenant_id, account_id, voucher_id)`、`fin_voucher(tenant_id, period_no, status)` 覆盖索引。
3. 连接池：按服务 20~30，PG `max_connections` 按实例数×池上限预留；读写分离或为报表单独池；
   `connection-timeout` 设 1 s 快速失败，避免 60 s 排队。
4. 网关开启 gzip/br（`p4-perf` 内容），列表接口强制分页（当前 `/api/expense/reports` 无 `LIMIT`，5 万行会打满连接），
   报表类接口改异步导出/游标流式返回。
5. 复压门槛：工作台/财务 50 VU P95 ≤200 ms；先在单机验证 SQL 改造，再做多实例。

---

## 6. 当前送测剩余缺口

### 6.1 技术缺口

| 优先级 | 缺口 | 影响 | 建议 |
| --- | --- | --- | --- |
| P0 | **`p4-perf` 未合入**（BI/MRP/报销写优化、连接池/中继参数、网关压缩） | 写侧/BI/MRP 仍超线，发布候选不完整 | 取得 `1589800` bundle 后重做合并与全量复压 |
| P0 | 报销列表 `/api/expense/reports` 无分页 | 5 万行时 100 VU 即打满连接、读写超时 | 强制分页/游标，列表只返回必要字段 |
| P0 | Outbox 单库单线程 ≈200/s | 生产事件量下必然积压 | Kafka 或分片 relay（§5.1） |
| P1 | 工作台/财务/HCM 50 VU 超 200 ms；BI 50 VU 超 900 ms；MRP 超 500 ms | 容量不达标 | §5.3 索引/聚合/池化；perf 合入后复测 |
| P1 | 权限位图随权限点增长 | 32 KB 仍可能被击穿 | JWT 去位图 + 服务端权限缓存（§5.2） |
| P1 | 服务间仍 HTTP 明文、Kafka PLAINTEXT、无 mTLS；TDE 未落地 | 等保 CN-03/CE-23 仍部分实现 | 私有化证书/KMS/磁盘加密专项 |
| P2 | 容器扁平网络、5432 映射、无 WAF/IDS | 边界控制项未闭环 | 部署架构整改 |

### 6.2 证据缺口

1. **性能证据只覆盖 gaps 树**：`p4-perf` 的优化没有进入本轮任何数字；报告中的写/BI/MRP 结论不能代表最终发布候选。
2. 原始 k6 样本（`*-requests.csv`，约 560 MB/轮）未入库，仓库仅保留 summary/stages/metrics；
   若测评机构要求逐请求样本，需从压测机归档（本轮保存在 `/tmp/perf-raw/`，不随交付发布）。
3. 单机同机压测（5 vCPU，k6 与 17 个 JVM 抢 CPU），绝对值不可外推；多实例、Kafka、跨 AZ、浏览器首屏仍未覆盖。
4. 证据包为本轮 `2e8968b` 的真实运行产物，但 `p4-perf` 合入后需重新生成（SHA 会变化）。

### 6.3 客户侧事项（平台不可代办）

`PE-01`~`PE-10` 机房物理环境（云商等保三级证明、门禁/消防记录）、`AB-07` 外部网络接入审批与专线、
`MM-01` 机房环境管理流程；以及三员任命文件、制度签发、定级备案与测评预约。需在私有化 RACI 与
公有云责任共担矩阵中由客户签署确认。

---

## 7. 下一步发布动作

| 顺序 | 动作 | 责任 | 完成判据 |
| --- | --- | --- | --- |
| 1 | **补齐 `p4-perf`**：确认 `1589800` 的 bundle/patch，校验 SHA256 与 `df826e1` 祖先关系，`git merge --no-ff` 到 `p4-release` | 性能负责人 → 平台架构 | 出现第二个合并父提交；迁移扫描仍 dup=0 |
| 2 | 在二次合并树上重跑：`mvn clean test`、`npm run build`、H2/PG 冒烟、三员实录、证据包、全部压测场景 | 平台架构 | 计数不低于本报告；证据包 17 PASS |
| 3 | 复核网关配置合并（`token-status`/`service-auth`/压缩/头上限）与 eventbus 中继参数 | 平台架构 | 配置项逐条对照，无覆盖丢失 |
| 4 | 推送仓库：`git push origin p4-release` + `git push origin p4-release --tags`（当前**未 push**） | 发布经理 | 远端可见；CI 绿 |
| 5 | 试点环境部署（私有化/公有云各一套），按 `05-容量模型与生产压测方案.md` 做多实例压测 | 运维 + 架构 | 达门禁；RTO/RPO 演练记录 |
| 6 | 约测：提交证据包与整改清单，预约测评机构现场 | 安全/合规 | 测评排期确认 |

**发布门禁（当前不满足）**：`p4-perf` 未合入、写侧/BI/MRP 超线、报销列表未分页、Outbox 未 Kafka 化。
在上述 1~2 完成前，`p4-release` 标签仅作为**内部候选基线**，不得对外发布。

---

## 8. 风险与回滚

1. **回滚合并**：`git revert -m 1 b75d379` 可回到 `df826e1`；`2e8968b` 为独立配置提交，可单独 revert。
2. **迁移回滚**：gaps 的 `V102~V105` 仅加列/加表/触发器，保留无害；回滚需按 `repair-flyway-history.sh` 反向修正历史表（需审批与备份）。
3. **请求头配置回滚**：删除 19 个 yml 的 `max-http-request-header-size`，恢复 8 KB；回滚后 8,194 B 头会再次 400/431。
4. **压测环境差异**：本轮将 PG `max_connections` 调到 500、使用 `FL_KMS_KEY_FILE` 与专用 `FL_PERF` 端口（8187/8188）；生产需按容量模型重新核算连接数。
5. **未 push**：所有分支/标签仅在本地，`origin` 未更新；在完成 §7 第 1~3 步前不要推送标签。
