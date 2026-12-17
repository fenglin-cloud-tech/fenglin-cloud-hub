# 丰麟云枢（Fenglin Cloud Hub）P0 工程骨架 + P1 统一工作台

> 企业综合管理操作系统 / 企业数字化中枢
> 架构基线：微服务中台 + 业务域产品矩阵 + 开放 API 生态
> 本仓库为 P0 可运行骨架（v0.1），并在此基础上交付 P1 统一工作台前端（v0.2）。
> P0 用于验证架构分层、多租户上下文、统一认证、RBAC、审计与「单一工作入口」主链；
> P1 在 `web/workbench` 内补齐统一待办、消息中心、应用中心与工作台首页，接口契约见 `ecosystem/contracts/openapi/workbench.yaml`。

---

## 1. 本版本交付了什么

| 能力 | 实现 |
| --- | --- |
| Monorepo | `platform/`（中台）+ `domains/`（业务域）+ `web/`（前端）+ `ecosystem/`（契约）+ `deploy/`（编排） |
| API 网关 | 用户端网关 8080、管理端网关 8090，同一制品不同 profile；JWT 校验、受信头注入、客户端伪造头剥离 |
| 身份 IAM | 账密登录、租户选择换取租户令牌、`/me`、用户列表；BCrypt 口令、JWT HS256 |
| 租户中心 | 租户模型（L0/L1）、管理端租户清单、当前租户信息 |
| 权限 AuthZ | RBAC 权限点进令牌、`@RequirePermission` 域内二次校验、权限判定接口 |
| 审计中心 | 登录/切租户/提交报销/管理端查询审计，管理端可检索 |
| 示例业务域 | 丰麟云财务·费用报销：列表、提交、汇总（mock 数据，按租户隔离） |
| 统一工作台 | 登录 → 选租户 → 工作台（首页聚合/统一待办/消息中心/应用中心）→ 打开独立微应用，全程免二次登录 |
| 统一待办（P1） | 聚合费用审批与系统待办，类型/状态/优先级/关键词筛选、详情抽屉、通过/驳回、头部未读角标 |
| 消息中心（P1） | 四类消息分类、已读/未读、展开即已读、全部已读、空态与加载/错误态 |
| 应用中心（P1） | 已订阅应用宫格（费用 + 人力/财务/供应链/客户/项目/协同/合同/数据占位）、搜索、最近使用、启动、未开通订阅 CTA（mock） |
| 管理端 | 独立前端、独立网关、独立客户端 `fl-admin`，仅平台管理员可登录 |
| 契约 | `ecosystem/contracts/openapi/*.yaml`（OpenAPI 3.1 基线） |
| 工程化 | Maven 多模块、npm workspaces、Docker Compose、GitHub Actions、一键启动/停止/冒烟脚本、种子数据 |

**不在 P0 范围**：Kafka/Outbox、Redis、Service Mesh、RLS、MFA、计费、限流配额、L1/L2 真实隔离、私有化安装器。差异与待办见第 9 节。

---

## 2. 快速开始（本地一键启动）

### 2.1 前置条件

| 组件 | 版本 | 说明 |
| --- | --- | --- |
| JDK | 21 | `JAVA_HOME` 指向 JDK 21 |
| Maven | 3.9+ | 首次构建需联网下载依赖 |
| Node.js | 20+（建议 22） | 前端构建 |
| Python | 3.8+ | 冒烟测试脚本（标准库） |
| Docker | 可选 | 仅在需要容器编排时使用 |

### 2.2 启动

```bash
cd fenglin-cloud-hub

export JAVA_HOME=/path/to/jdk-21
export PATH="$JAVA_HOME/bin:$PATH"

# 构建并启动全部服务（首次约 3~5 分钟，取决于依赖下载）
scripts/start-local.sh

# 已构建过，只启动
scripts/start-local.sh --no-build

# 启动并自动执行冒烟测试
scripts/start-local.sh --verify

# 停止
scripts/stop-local.sh
```

启动成功后访问：

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 用户端统一工作台 | http://localhost:5173 | 单一工作入口 |
| 管理端 | http://localhost:5174 | 独立部署单元 |
| 费用微应用（独立） | http://localhost:5175 | 独立构建的 ESM 模块 |
| 用户端网关 | http://localhost:8080 | `/api/**` |
| 管理端网关 | http://localhost:8090 | `/api/admin/**`、`/api/audit/**` |

### 2.3 演示账号

| 账号 | 密码 | 角色 | 入口 |
| --- | --- | --- | --- |
| `zhangsan` | `User@12345` | 员工（tnt_demo） | 用户端 |
| `tenantadmin` | `Tenant@12345` | 租户管理员（tnt_demo） | 用户端 |
| `lisi` | `User@12345` | 员工（tnt_second） | 用户端，用于验证租户隔离 |
| `platformadmin` | `Admin@12345` | 平台管理员 | 管理端 |

### 2.4 主动验证主链

1. 打开 http://localhost:5173 → 使用 `zhangsan / User@12345` 登录。
2. 选择「丰麟云创示范集团」→ 进入工作台（应用聚合、待办、消息、角色）。
3. 点击「丰麟云财务·费用报销」→ 微应用加载 4 条 mock 报销单 → 提交一笔报销。
4. 打开 http://localhost:5174 → 使用 `platformadmin / Admin@12345` 登录 → 查看租户清单与审计事件（应包含 `EXPENSE_REPORT_SUBMIT`、`AUTH_LOGIN`）。
5. 用 `lisi` 登录并进入「丰麟云创制造示范」→ 报销单只有 2 条，验证租户隔离。

也可直接运行：

```bash
python3 scripts/smoke-test.py
```

覆盖：7 个服务健康、登录、租户切换、权限点、费用列表/提交/汇总、跨租户隔离、用户端拒绝管理接口、管理端租户与审计查询、未认证 401。

### 2.5 统一工作台（P1）与 mock 预览

P1 工作台默认仍走真实网关接口（`/api/workbench/**`），后端未实现聚合接口时首页会展示降级提示，但登录、选租户、快捷入口与费用微应用主链不受影响。

无后端时可用本地 mock 层预览完整交互（数据与契约同形，不会发真实请求）：

```bash
# 方式一：dev 启动时打开 mock
VITE_USE_MOCK=1 npm run dev -w @fl/workbench

# 方式二：任意入口追加 ?mock=1，或浏览器执行 localStorage.setItem('fl.workbench.mock', '1')
open http://localhost:5173/login?mock=1
```

演示账号任意，密码不少于 6 位；进入后顶部显示「演示数据」标识。mock 覆盖登录、切租户、费用列表/提交与全部工作台接口。

| 路由 | 页面 | 关键能力 |
| --- | --- | --- |
| `/workbench` | 工作台首页 | 待办/消息/应用三块统计卡、快捷入口、跨应用最近动态 |
| `/workbench/todos` | 统一待办中心 | 类型/状态/优先级/关键词筛选、未读标记、详情抽屉、通过/驳回、头部未读角标 |
| `/workbench/messages` | 消息中心 | 分类页签、未读/全部、展开即已读、全部已读、空态 |
| `/workbench/apps` | 应用中心 | 已订阅宫格、搜索、最近使用、启动应用、未开通订阅 CTA |
| `/apps/expense` | 费用微应用 | 保持不变：ESM 动态装载 + 同一登录态 |

组件拆分：`AppShell`（壳与导航角标）、`StatusState`（加载/空/错误）、`TodoRow`、`TodoDrawer`、`AppTile`、`MessageRow`；共享统计在 `workbench-store.js`，接口层在 `api.js`，mock 在 `src/mock/`。

---

## 3. 测试与构建

```bash
# 后端：单元 + 集成测试（11 个用例）
mvn -B test

# 后端打包
mvn -B -DskipTests package

# 前端安装与构建（三个应用）
npm ci
npm run build

# 工作台组件与 mock 接口测试（Vitest + Testing Library）
npm test -w @fl/workbench

# 全链路冒烟（需服务已启动）
python3 scripts/smoke-test.py
```

| 测试 | 覆盖 |
| --- | --- |
| `JwtServiceTest` | JWT 签发/解析、弱密钥拒绝、篡改拒绝 |
| `AuthFlowIntegrationTest` | 登录返回租户、错误口令 401、切换租户、未认证 401、非管理员登录管理端 403 |
| `ExpenseIsolationTest` | 租户 A/B 数据隔离、缺权限 403、缺身份 401 |
| `mock-server.spec.js` | 待办筛选/通过/驳回校验与统计同步、消息已读与全部已读、应用搜索/订阅/启动校验 |
| `TodoDrawer.spec.js` | 详情渲染、通过二次确认与意见回传、驳回必填校验、已处理态 |
| `AppTile.spec.js` | 可启动/即将上线/未开通订阅 CTA 三种状态 |
| `MessageCenterView.spec.js` | 分类渲染、展开标记已读、全部已读后空态 |

P0 交付时已执行：后端 11 个测试通过、冒烟测试全部通过、无头浏览器 UI 主链通过（截图见 `docs/screenshots/`）。
本轮 P1 实际执行：`npm run build`（三个前端）通过、`npm test -w @fl/workbench` 15 个测试通过、无头浏览器（mock 模式）覆盖首页/待办/消息/应用中心并输出 8 张截图。

---

## 4. 目录结构

```
fenglin-cloud-hub/
├── pom.xml                          # Maven 父工程（Java 21 / Spring Boot 3.3.5）
├── package.json                     # npm workspaces（三个前端应用）
├── platform/
│   ├── common/                      # 租户上下文、JWT、权限拦截、审计客户端、统一响应
│   ├── gateway/                     # Spring Cloud Gateway（用户端/管理端双实例）
│   ├── iam/                         # 登录、租户切换、用户与角色权限
│   ├── tenant/                      # 租户中心
│   ├── authz/                       # 权限判定
│   └── audit/                       # 审计写入与查询
├── domains/
│   └── expense/                     # 示例业务域：丰麟云财务·费用报销
├── web/
│   ├── workbench/                   # 用户端统一工作台（Vue 3 + Vite，含 P1 待办/消息/应用中心）
│   ├── admin/                       # 管理端（独立构建）
│   └── expense-app/                 # 费用微应用（独立 ESM 产物）
├── ecosystem/contracts/openapi/     # OpenAPI 3.1 契约基线（platform/expense/workbench）
├── deploy/                          # Dockerfile、docker-compose、PostgreSQL 初始化
├── scripts/                         # 一键启动/停止、SPA 静态服务、冒烟测试
├── docs/
│   ├── architecture/                # 既有架构规划文档（v1.1，原样收录）
│   └── screenshots/                 # UI 验证截图
└── .github/workflows/ci.yml         # 后端测试 + 前端构建
```

---

## 5. 架构落地映射

| 架构基线 | P0 实现 | 关键代码 |
| --- | --- | --- |
| 微服务中台 | IAM / 租户 / 权限 / 审计独立服务，公共能力下沉 `fl-common` | `platform/*` |
| 业务域矩阵 | 费用域独立服务、独立数据库、独立前端产物，只依赖中台 | `domains/expense`、`web/expense-app` |
| 开放 API 生态 | 管理端/用户端双网关 + OpenAPI 3.1 契约基线 | `platform/gateway`、`ecosystem/contracts` |
| SaaS 多租户 | 令牌 `tid` → 网关覆盖 `X-FL-Tenant` → 线程上下文 → SQL `tenant_id` 过滤；缺少身份 fail-closed | `TenantContext`、`TenantContextFilter`、各域 SQL |
| 管理端/用户端分离 | 两套域名/端口、两套网关实例、两个 `client_id`、不同权限域；用户端网关不暴露 `/api/admin/**` | `JwtAuthFilter`、`application.yml` admin profile |
| 统一认证 | OAuth2.1 思路的登录 + 租户切换重新签发令牌（P0 简化为账密 + JWT） | `AuthService` |
| RBAC | 角色 → 权限点写入 JWT；网关粗粒度 + 域内 `@RequirePermission` 二次校验 | `PermissionInterceptor` |
| 审计 | 统一 `AuditClient` 投递审计中心，管理端可查询；记录操作人、租户、requestId、IP、结果 | `AuditController` |
| 单一工作入口 | 工作台壳 + 导航角标 + 应用清单 + 微应用动态装载 + 同一令牌透传 | `AppShell`、`WorkbenchView`、`AppCenterView`、`ExpenseAppView` |
| 统一数据标准 | 统一响应体、6 位错误码、ULID 风格 ID、UTC 时间、金额 `DECIMAL(20,4)` | `ApiResponse`、各 `schema.sql` |

### 5.1 主链时序

```
浏览器 → 工作台(5173)
  → POST /api/auth/login（网关 8080 → IAM）→ 令牌 + 租户列表
  → POST /api/auth/switch-tenant → 含 tid 的租户令牌
  → 工作台加载应用清单（P0 内置 manifest）
  → 动态 import http://localhost:5175/expense-app.js
  → 微应用以同一令牌调用 /api/expense/**（工作台静态服务代理到 8080）
  → 网关校验 JWT → 注入 X-FL-* → 费用域权限校验 → 租户过滤 → 审计中心
```

### 5.2 管理端隔离

| 维度 | 用户端 | 管理端 |
| --- | --- | --- |
| 前端 | 5173 | 5174（独立构建） |
| 网关实例 | 8080 | 8090（同制品 `admin` profile） |
| 客户端 | `fl-work` | `fl-admin`（网关强制校验） |
| 身份要求 | 任意有效账号 | `PLATFORM_ADMIN` |
| 管理接口 | 路由不存在，返回 403 | 允许 |
| 数据面 | `/api/expense/**` 等 | `/api/admin/**`、`/api/audit/**` |

---

## 6. 技术栈

| 层 | 选型 | 版本 |
| --- | --- | --- |
| 语言/运行时 | Java | 21 |
| 服务框架 | Spring Boot | 3.3.5 |
| 网关 | Spring Cloud Gateway | 2023.0.3 |
| 数据库（本地） | H2（PostgreSQL 兼容模式，内存） | 2.2.x |
| 数据库（Compose） | PostgreSQL | 16 |
| 前端 | Vue 3 + Vue Router + Vite | 3.5 / 4.4 / 5.4 |
| 认证 | JWT（HS256，P0） | jjwt 0.12.6 |
| 构建 | Maven 3.9 / npm workspaces | — |
| 容器 | Docker / Docker Compose | 可选 |

---

## 7. 配置说明

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `FL_JWT_SECRET` | 本地开发默认值 | 所有服务必须一致，生产改 KMS/HSM |
| `FL_JWT_TTL_SECONDS` | `1800` | 令牌有效期 |
| `FL_AUDIT_URI` | `http://localhost:8084` | 审计服务地址 |
| `FL_IAM_URI` / `FL_TENANT_URI` / `FL_AUTHZ_URI` / `FL_EXPENSE_URI` | 各服务本地端口 | 网关路由目标 |
| `FL_DB_HOST` / `FL_DB_USER` / `FL_DB_PASSWORD` | — | `docker` profile 使用 |
| `VITE_API_BASE` | 空 | 前端 API 前缀，空表示同源代理 |
| `VITE_USE_MOCK` | 空 | 设为 `1` 时工作台启用本地 mock 层（演示/截图/测试用） |
| `VITE_EXPENSE_APP_URL` | `http://localhost:5175/expense-app.js` | 微应用模块地址 |

样例见 [.env.example](.env.example)。

---

## 8. Docker Compose

```bash
cd deploy
docker compose up --build
```

包含：PostgreSQL 16（四个独立库 + 初始化脚本）、5 个 Java 服务、2 个网关实例、Nginx 静态站点（5173/5174/5175，内置 `/api` 反向代理）。

> 说明：本次交付环境未安装 Docker，Compose 未在本地实际拉起；Java 服务与前端均已在 H2 模式下验证。Compose 配置将在仓库接入 CI/具备 Docker 的环境后作为首个流水线任务验证。

---

## 9. ADR 与架构缺口

### 9.1 P0 决策记录

| ADR | 决策 | 原因 | 退出条件 |
| --- | --- | --- | --- |
| P0-001 | 前端采用 Vue 3 + Vite，微应用以 ESM 动态装载，暂不引入 qiankun | 降低 P0 依赖与复杂度，先验证「独立构建 + 同一登录态」 | P1 接入 qiankun/模块联邦与沙箱隔离 |
| P0-002 | 本地使用 H2（PostgreSQL 模式），Compose 使用 PostgreSQL | 一键启动不依赖外部数据库 | P1 引入 Flyway，本地也切换 PostgreSQL |
| P0-003 | JWT 使用 HS256 共享密钥 | 多服务本地联调简单 | P1 改 RS256/ES256 + KMS，短令牌 + 刷新令牌轮换 |
| P0-004 | 网关校验 JWT 后注入 `X-FL-*` 受信头，服务只信任内部头 | 避免每个服务重复解析令牌 | P1 服务间 mTLS + 内部令牌签名 |
| P0-005 | 审计同步 HTTP 投递，失败仅记日志 | 先打通审计链路 | P1 改 Outbox + Kafka，异步可靠投递 |
| P0-006 | 用户端/管理端网关为同一制品、不同 profile/端口 | 保证同源交付，降低维护成本 | 保持；后续增加独立域名与证书 |
| P0-007 | 租户隔离用应用层 SQL 过滤，未启用 PG RLS | P0 用 H2，RLS 不可用 | P1 PostgreSQL + RLS 双保险 |

### 9.2 架构缺口与待办（按优先级）

| # | 缺口 | 影响 | 计划 |
| --- | --- | --- | --- |
| 1 | 未启用 PostgreSQL RLS | 应用层漏加条件时存在越权风险 | P1，高 |
| 2 | 审计/领域事件未走 Outbox + Kafka | 投递失败只记日志，缺少重放 | P1，高 |
| 3 | 服务间无 mTLS / 内部鉴权 | 内网直连可伪造 `X-FL-*` | P1，高 |
| 4 | 无数据行/列权限（`@DataScope`） | 仅角色级权限，未覆盖数据范围 | P1，高 |
| 5 | 无 MFA、会话撤销、单点登出 | 管理端安全强度不足 | P1，高 |
| 6 | 无租户级限流/配额/订阅计费 | 无法防止单租户打爆平台 | P1，中 |
| 7 | 可观测仅 Actuator | 缺少 RED 指标、Trace、审计告警 | P1，中 |
| 8 | OpenAPI 未纳入 CI 校验与消费者契约测试 | 契约漂移风险 | P1，中 |
| 9 | 数据库变更未用 Flyway | 版本升级不可控 | P1，中 |
| 10 | L1 Schema / L2 独立实例与租户迁移未实现 | 大客户隔离等级无法交付 | P2 |
| 11 | 私有化 Helm/离线安装器/License 未实现 | 私有化交付形态缺失 | P2 |
| 12 | 运营端（Ops）与租户管理端未拆分 | 管理端角色粒度不足 | P2 |
| 13 | 统一待办/消息/搜索仍由前端 mock 层提供 | 工作台聚合能力未接真实中台 | P1 前端与契约已交付，待中台待办/消息服务接入；统一搜索未开始 |
| 14 | 前端应用清单未服务端化 | 应用订阅与权限驱动菜单未打通 | P1 已由 `workbench.yaml` 定义清单与订阅接口，待服务端实现 |

---

## 10. 安全说明（本地演示）

- 默认 JWT 密钥、演示口令仅用于本地；**禁止直接部署到公网**。
- 管理端已做客户端与角色双重限制，但 P0 未启用 TLS、MFA、WAF、限流。
- 审计为同步写入，失败不阻断业务但会记录错误日志。
- 生产落地需按 `docs/architecture/03-等保三级安全体系.md` 完成整改与测评。

---

## 11. 与架构规划文档的关系

`docs/architecture/` 收录了业务域命名定稿后的架构基线 v1.1（总览、三层架构、多租户与部署、等保、性能、数据与事件、路线图），本工程不修改其结论；实现中的临时偏差均在第 9 节以 ADR 与缺口形式登记。

---

## 12. 验证截图

### 12.1 P0 主链

| 登录 | 选择租户 |
| --- | --- |
| ![登录](docs/screenshots/01-login.png) | ![选择租户](docs/screenshots/02-tenant-select.png) |

| 统一工作台（P0） | 费用微应用 |
| --- | --- |
| ![工作台](docs/screenshots/03-workbench.png) | ![费用应用](docs/screenshots/04-expense-app.png) |

| 提交成功 | 管理端审计 |
| --- | --- |
| ![提交](docs/screenshots/05-expense-submitted.png) | ![管理端](docs/screenshots/07-admin-dashboard.png) |

### 12.2 P1 统一工作台（mock 数据）

| 工作台首页 | 统一待办中心 |
| --- | --- |
| ![工作台首页](docs/screenshots/08-workbench-home.png) | ![待办中心](docs/screenshots/09-todo-center.png) |

| 待办详情抽屉 | 通过待办 |
| --- | --- |
| ![待办详情](docs/screenshots/10-todo-drawer.png) | ![通过待办](docs/screenshots/11-todo-approved.png) |

| 消息中心 | 消息空态 |
| --- | --- |
| ![消息中心](docs/screenshots/12-message-center.png) | ![消息空态](docs/screenshots/13-message-empty.png) |

| 应用中心 | 移动端响应式 |
| --- | --- |
| ![应用中心](docs/screenshots/14-app-center.png) | ![移动端](docs/screenshots/15-workbench-mobile.png) |
