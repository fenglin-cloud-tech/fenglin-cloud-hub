# 08 · 送测证据包

本目录存放**可重复采集、可追溯**的技术证据。每次运行 `scripts/compliance/collect-evidence.sh` 生成一个独立子目录：

```
08-送测证据包/
├─ README.md                      ← 本文件（采集口径与边界说明）
└─ <UTC时间戳>-<提交SHA7>/         ← 每次运行的证据目录
   ├─ 00-证据包摘要.md             运行环境、版本、各项 PASS/FAIL/SKIP、复现命令
   ├─ 01-环境与版本.txt            主机/OS/JDK/Maven/Node/psql/DB 版本、分支与 SHA、未提交改动
   ├─ 02-全量测试摘要.md           267 个测试类、635 用例的模块级汇总
   ├─ 02-测试明细.csv              逐测试类明细
   ├─ 03-冒烟结果.txt              H2 或 PostgreSQL 的 391 项冒烟输出
   ├─ 04-RLS策略清单.csv           模块/迁移文件/表/策略名/命令/谓词
   ├─ 04-RLS统计.txt               含 tenant_id 表数、启用 RLS 数、覆盖率、缺口表
   ├─ 04-RLS运行时校验.txt         各库 pg_policies 数量与启用/强制 RLS 表数（PG 环境）
   ├─ 05-审计链校验.txt            /api/audit/chain/verify 输出（按作用域的条数与结论）
   ├─ 05-审计条数与不可篡改.txt    审计条数、链序号连续性、触发器、UPDATE/DELETE/TRUNCATE 被拒、归档边界
   ├─ 06-密钥扫描.txt              check-hardcoded-secrets.sh --strict 结果
   ├─ 07-TLS与安全头配置校验.md    16 项配置静态校验（TLS1.2/1.3、AEAD、HSTS、CSP、管理端证书等）
   ├─ 08-迁移版本清单.csv          190 个迁移的模块/目录/版本/描述
   ├─ 08-迁移版本汇总.txt          各模块版本序列与重复号检查
   ├─ 08-Flyway应用记录.txt        各库 flyway_schema_history（PG 环境）
   ├─ 09-MFA绑定与挑战实录.txt     登录→绑定→激活→挑战→重放的接口实录（种子掩码）
   ├─ 10-三权分离与租户隔离断点.md 受信头伪造、跨租户隔离、财务三权分离断点
   ├─ 11-三员与职责分离实录.txt    三员 PG+RLS 端到端（首次改密→MFA→分离入口→越权 403→锚定校验）
   ├─ 12-服务间认证实测.txt        无令牌/重放 401、有效服务令牌 200 的接口实测
   ├─ 13-密钥与国密.txt            KmsProvider 实现、密钥库权限、BouncyCastle 许可、SM 配置
   ├─ 14-审计WORM与锚定.txt        锚定表只追加实测、篡改被拒、哈希算法分布、JSONL 归档
   └─ 99-SHA256SUMS.txt            本目录全部文件的校验和
```

## 1. 如何采集

```bash
# H2 环境（先启动服务并跑冒烟）
scripts/start-local.sh --no-build
python3 scripts/smoke-test.py > /tmp/smoke-h2.log 2>&1
./scripts/compliance/collect-evidence.sh --env-label H2 --smoke-log /tmp/smoke-h2.log --skip-smoke

# PostgreSQL 环境（17 个库，需 FL_DB_* 与 FL_RLS_ENABLED=true）
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER=fenglin PGPASSWORD='***'
export FL_SERVICE_AUTH_SECRET='***' FL_KMS_KEY_FILE=/path/to/kms.properties FL_AUDIT_ANCHOR_DIR=/path/to/anchor
SPRING_PROFILES_ACTIVE=postgres FL_RLS_ENABLED=true scripts/start-local.sh --no-build
FL_HCM_HEALTH_URL=http://127.0.0.1:18087 python3 scripts/smoke-test.py > /tmp/smoke-pg.log 2>&1
python3 scripts/compliance/verify-three-admins.py > /tmp/three-admins.log 2>&1
./scripts/compliance/collect-evidence.sh --env-label PostgreSQL17 --smoke-log /tmp/smoke-pg.log --skip-smoke --mfa --three-admin-log /tmp/three-admins.log

# 只采静态证据（无服务/无库，可在 CI 跑）
./scripts/compliance/collect-evidence.sh --no-live
```

退出码：`0` = 无 FAIL（允许 SKIP）；`1` = 存在 FAIL，送测前必须清零。

## 2. 本目录已收录的运行

| 目录 | 环境 | 内容概要 |
| --- | --- | --- |
| `20261219T060639Z-c47cafc` | H2（本地，JDK 21 / Temurin 21.0.13） | 605 用例全绿（02）、391/391 冒烟（03）、RLS 静态清单（04）、审计链校验（05）、密钥扫描 0 命中（06）、TLS 与安全头 16 项（07）、迁移清单（08）、隔离断点（10） |
| `20261219T061645Z-c47cafc` | PostgreSQL 17.12（非超级用户 `fenglin`，`FL_RLS_ENABLED=true`） | 上述全部 + RLS 运行时（04）、审计条数与不可篡改实测（05）、Flyway 应用记录（08）、MFA 实录（09）、**备份恢复演练（11）**；13 项全部 PASS |
| `20261219T082612Z-3ad3140` | PostgreSQL 17.12（`FL_RLS_ENABLED=true`、MFA 强制、服务间认证开启、KMS 文件密钥库、审计锚定调度） | **17 项全部 PASS**：635 用例、391 项冒烟、RLS 99.7%、审计链与只追加、密钥扫描 0 命中、TLS 16 项、190 个迁移、**三员 PG+RLS 实录（40 项，11）**、**服务间认证 401/200（12）**、**密钥与国密（13）**、**WORM 锚定与篡改拒绝（14）** |

前两次运行使用同一提交 `c47cafc`；H2 目录在脚本早期版本下生成（校验和仅覆盖顶层文件），PG 目录为最终版脚本生成（`99-SHA256SUMS.txt` 递归覆盖含 `11-备份恢复演练/`）。
最新一次 `20261219T082612Z-3ad3140` 在 P4 分支的干净工作区采集，覆盖三员、服务间认证、KMS/国密与审计锚定四类新增证据。
证据目录名已包含时间与 SHA，禁止覆盖历史目录。

## 3. 完整性校验

```bash
cd docs/compliance/08-送测证据包/<run>
sha256sum -c 99-SHA256SUMS.txt
```

`00-证据包摘要.md` 中记录分支、提交、未提交改动数；若采集时工作区有未提交改动，摘要会列出文件清单，
此时证据对应“工作区内容”而非纯提交，送测前应在干净工作区重跑一次。

## 4. 边界与免责（必须向测评机构说明）

1. **本包只覆盖平台可自证的技术证据**。定级备案、机房物理环境、云商等保证明、渗透/漏扫报告、制度签发件、第三方产品证书不在本包内，见 [`../11-送测材料索引.md`](../11-送测材料索引.md)。
2. **TLS 校验为配置静态校验**，不能替代上线域名的 `testssl.sh` / `nmap --script ssl-enum-ciphers` 实测；证书与域名由客户提供。
3. **审计不可篡改**的实测范围是“数据库触发器 + 哈希链”，不含 WORM 介质与日终签名；DBA 物理删除数据文件的风险需 WORM 方案兜底。
4. **MFA 实录**使用的是受控演示账号（`platformadmin`），种子与恢复码已掩码；生产账号不得使用演示口令（P0-03 待清理）。
5. **RLS 静态统计**口径为业务域 `db/migration` 中建表语句 + `db/postgresql` 中 `ENABLE ROW LEVEL SECURITY`，与运行时 `pg_policies` 可能因模块差异略有出入，以运行时为准并同时保留两份。

## 5. 留存与更新

- 每个版本至少保留一份证据；测评前保留最近 3 次，便于体现“持续执行”。
- 任何安全相关变更（认证、审计、TLS、密钥、RLS、迁移）后必须重跑并提交新目录。
- 证据包随仓库提交，体积控制在 MB 级；大文件（备份 dump、录屏）不入库，按 `12-备份恢复演练记录.md` 的路径单独归档。
