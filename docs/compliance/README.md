# 丰麟云枢 等保三级合规交付包

本目录为等保 2.0 第三级**测评前差距评估与整改准备**的完整交付物，可直接提交测评机构、也可作为研发整改与运维落地的依据。

- 评估基线：`p2-complete` / `fd29ab3`（2026-12-19）
- 交付分支：`p3-compliance`（本地分支，未 push）
- 评估依据：GB/T 22239-2019、GB/T 28448-2019、GB/T 25070-2019

## 1. 文件导航

| 文件 | 内容 | 主要读者 |
| --- | --- | --- |
| [`01-等保三级差距评估报告.md`](01-等保三级差距评估报告.md) | 范围与方法、十类逐项评估、12 项重点能力核实、文档偏差、送测可行性、取证方法 | 管理层、安全、测评机构 |
| [`02-控制项对照表.md`](02-控制项对照表.md) | 101 个控制点逐条：要求要点、状态、证据、差距、优先级 | 安全、研发、测评机构 |
| [`02-控制项对照表.csv`](02-控制项对照表.csv) | 同上，UTF-8 BOM，可直接导入 Excel | 项目管理、整改跟踪 |
| [`03-整改清单.md`](03-整改清单.md) | P0 18 项 / P1 15 项 / P2 6 项：动作、模块、人日、验收；24 项缺失证据清单 | 研发、运维、管理层 |
| [`04-测评前T-30-T-14-T-7行动清单.md`](04-测评前T-30-T-14-T-7行动清单.md) | 倒排 30 天行动、Go/No-Go 门槛、现场支持、RACI、风险应对 | 项目经理、安全 |
| [`05-技术加固/`](05-技术加固/README.md) | Nginx TLS/安全头、PostgreSQL 审计与留存、备份恢复、密钥清单、日志脱敏 | 运维、研发 |
| [`06-制度模板/`](06-制度模板/README.md) | 安全管理制度、人员安全、建设与运维、应急预案、演练记录模板（标注签署/盖章） | 安全、HR、法务、管理层 |
| [`07-管理层一页结论.md`](07-管理层一页结论.md) | 能否送测、差距数量与工作量、三大风险、决策事项 | 管理层 |

## 2. 按角色的阅读顺序

- **管理层**：`07` → `01` 第 2/6 章 → `03` 第 1 章。
- **安全/合规**：`01` → `02` → `03` → `04` → `06`。
- **研发**：`02`（筛选“部分实现/未实现”）→ `03` 的 P0-01/02/03/04/05/09/10/12 → `05-技术加固/日志脱敏清单.md`。
- **运维**：`05-技术加固/README.md` → `05-技术加固/nginx/README.md` → `05-技术加固/postgres/` → `05-技术加固/备份与恢复演练手册.md` → `04`。
- **测评机构**：`01` 第 1/2/6/7 章 → `02` → 证据包目录（报告第 7 章）。

## 3. 核心结论

| 指标 | 结果 |
| --- | --- |
| 控制点 | 101 |
| 已实现 / 部分实现 / 未实现 / 依赖客户侧 | 4 / 33 / 52 / 12 |
| P0 / P1 / P2 | 32 / 40 / 26 项控制点 |
| 工作量 | P0 ≈150 人日，P1 ≈130，P2 ≈40 |
| 送测结论 | **当前不可直接送测**；P0 完成后可进入 Go/No-Go |

**最扎实的能力**：多租户 RLS（业务域 397 张租户表中 383 张启用，96.5%）、网关受信头防伪造、财务三权分离、MFA 后端与集成测试、审计 Outbox 可靠投递。

**最大缺口**：审计不可篡改与 6 个月留存、传输/存储加密与密钥管理、边界与网络分区、备份恢复、漏洞与补丁、制度与证据链。

## 4. 本次新增的可执行资产

| 类型 | 文件 | 说明 |
| --- | --- | --- |
| 数据库迁移 | `platform/audit/src/main/resources/db/postgresql/V101__audit_immutable.sql` | 审计表只追加（禁 UPDATE/DELETE/TRUNCATE），仅 PostgreSQL profile |
| 测试 | `platform/audit/src/test/java/com/fenglin/cloud/audit/AuditImmutabilityMigrationTest.java` | 迁移契约测试，H2 环境可运行 |
| 脚本 | `scripts/backup/pg-backup.sh` / `pg-restore.sh` | 备份校验/加密/保留/异地；恢复预检/护栏/计时 |
| 脚本 | `scripts/compliance/check-hardcoded-secrets.sh` | 已知密钥/默认口令模式扫描，支持 `--strict` 门禁 |
| 配置 | `docs/compliance/05-技术加固/nginx/*` | HTTPS、TLS、HSTS、CSP、安全头、登录限速 |
| 配置 | `docs/compliance/05-技术加固/postgres/*` | 数据库审计日志、180 天轮转、不可篡改核查 SQL |

### 4.1 `p3-security` 安全底座增量（2026-12-19）

| 类型 | 文件 | 说明 |
| --- | --- | --- |
| 迁移 | `platform/audit/.../db/migration/V102__audit_hash_chain.sql`、`db/postgresql/V103__audit_retention.sql` | 审计哈希链与 180 天受控归档 |
| 代码 | `AuditIngestService` / `AuditChainVerifier` / `AuditQueryService` | 按租户串行写链、链校验、检索与导出 |
| 代码 | `SecretPolicy` / `JwtService`（kid 轮换）/ `TotpSecretCipher` | 默认密钥清理、强度校验、双密钥轮换、MFA 种子加密 |
| 代码 | `domains/oac/.../OacAudit.java` + 13 个写服务 | OAC 全域变更类操作审计埋点 |
| 配置 | `deploy/nginx/fenglin-tls.conf.template`、`deploy/k8s/` | TLS 入口与私有化清单（网关/Secret/NetworkPolicy/PostgreSQL） |
| 脚本 | `scripts/compliance/audit-archive.sh`、`audit-verify.sh` | 归档与全链校验运维入口 |
| 文档 | `05-技术加固/安全配置基线.md`、`05-技术加固/审计留存与归档手册.md` | 配置基线与运维手册 |

> **业务语义不变**：未修改任何接口契约、状态机、业务 SQL；`V101` 仅增加触发器与注释，不影响既有读写（应用只 INSERT 审计）。H2 本地测试不加载 `db/postgresql`，不受影响。

## 5. 复算与验证

报告中所有计数均可复算，命令见 `01` 第 8 章。常用：

```bash
# RLS 覆盖率
python3 - <<'PY'
import re,glob
tables=set(); rls=set()
for f in glob.glob('domains/*/src/main/resources/db/migration/*.sql'):
    s=open(f).read()
    for m in re.finditer(r'CREATE TABLE\s+(?:IF NOT EXISTS\s+)?([a-zA-Z0-9_]+)\s*\((.*?)\n\);',s,re.S|re.I):
        if 'tenant_id' in [c.lower() for c in re.findall(r'^\s*([a-zA-Z0-9_]+)\s+',m.group(2),re.M)]:
            tables.add(m.group(1).lower())
for f in glob.glob('domains/*/src/main/resources/db/postgresql/*.sql'):
    rls|={m.group(1).lower() for m in re.finditer(r'ALTER TABLE\s+([a-zA-Z0-9_]+)\s+ENABLE ROW LEVEL SECURITY',open(f).read(),re.I)}
print(len(tables), len(tables&rls), len(tables-rls))
PY

# 硬编码密钥
./scripts/compliance/check-hardcoded-secrets.sh

# 审计不可篡改（需已部署 V101）
psql -d fl_audit -f docs/compliance/05-技术加固/postgres/audit-immutability-check.sql
```

## 6. 维护约定

1. **状态以代码为准**：文档中的“已实现”必须在当前分支可定位；代码变更后同步更新 `02` 与 `01`。
2. **整改完成即更新**：每完成一个工作包，更新 `03` 状态、`02` 对应行、证据包编号。
3. **禁止夸大**：未实现的能力不得写入制度或对外材料；设计文档与实现不一致处，以本包第 5 章偏差清单为准。
4. **版本**：本包 V1.0（基线 `fd29ab3`）；整改完成后发布 V2.0，并保留历史版本供测评对照。
