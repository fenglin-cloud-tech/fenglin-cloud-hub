# 丰麟云枢 · P3 性能压测（可复现）

基线 `p2-complete`（`fd29ab3`）｜单机沙箱：5 vCPU / 10 GB / PostgreSQL 16.16 / JDK 21 · Spring Boot 3.3.5

| 文档 | 内容 |
| --- | --- |
| [01-压测方案.md](01-压测方案.md) | 环境拓扑、数据规模、场景矩阵、加压模型、判定口径、沙箱限制 |
| [03-结果与SLO对照.md](03-结果与SLO对照.md) | 逐场景实测值 vs 阈值（读 200ms / 写 500ms / 登录 300ms） |
| [04-瓶颈定位与优化.md](04-瓶颈定位与优化.md) | 5 个有证据的热点、最小改动、改前/改后对比、压测发现的 3 个并发缺陷 |
| [05-容量模型与生产压测方案.md](05-容量模型与生产压测方案.md) | 单实例吞吐、线性外推模型、生产压测步骤与门禁、未覆盖项 |
| [06-P3缺陷修复报告.md](06-P3缺陷修复报告.md) | D1~D5 根因、修复、契约变更与改前改后对比 |
| [07-P3-hardening收口报告.md](07-P3-hardening收口报告.md) | P3 合并收口：合并/迁移处理、全量验证计数、复压（`results/p50-recheck/`）、合规复核与剩余缺口 |
| [report.html](report.html) | 自包含 HTML 报告（分位、曲线、优化对比） |

## 一条命令重跑

```bash
FL_HCM_PORT=8187 FL_FIN_PORT=8188 bash scripts/perf/up.sh          # 12 个服务 + 网关 8080
python3 scripts/perf/seed.py --reset                               # 造数（固定随机种子）
docs/perf/run-scenarios.sh baseline --reseed                       # 场景执行（每场景前重置数据）
python3 docs/perf/report.py --baseline docs/perf/results/baseline \
    --after docs/perf/results/after --out docs/perf/report.html    # 生成报告
```

## 目录

```
scripts/perf/          环境启停（up.sh/down.sh）与造数（seed.py）
docs/perf/k6/          k6 场景脚本（读/写分离，FL_STAGES 控制台阶）
docs/perf/*.py         采样（collect-metrics）、分析（analyze/analyze-stages/compare）、报告（report）
docs/perf/results/     原始结果（summary.json / requests.csv / metrics.csv / stages.json ...）
```

## 读结果前请先看这 4 条

1. **压测机与 SUT 同机**：k6 与 13 个 JVM 抢 5 个 vCPU，单服务实际算力约 0.3~0.4 核，绝对值不能当生产容量。
2. **读侧在 10 VU 即饱和**：混读吞吐约 38 rps，瓶颈是 CPU 与高成本聚合查询（不是连接数）。
3. **写侧有两个并发缺陷**（AI 批次号撞号、幂等插入导致事务 aborted），混写错误率 30%+ 由缺陷而非容量造成，写侧 SLO 以 `expense:submit` 为准。
4. **未覆盖**：Kafka/Redis/ClickHouse、跨 AZ 网络、浏览器首屏、K8s 弹性、5 万 QPS 的真实达成。

## P3 缺陷修复（p3-fix-defects）

5 个稳定性缺陷的根因、修复方式、契约/事件/错误码变更与改前改后对比见
[06-P3缺陷修复报告.md](06-P3缺陷修复报告.md)。复压脚本：`docs/perf/recheck-affected.py`。

## P3 收口复压（p3-hardening）

安全底座与缺陷修复合并后的复压结果见 [07-P3-hardening收口报告.md](07-P3-hardening收口报告.md)，
原始样本在 `results/p50-recheck/`（`ai-c200` / `scm-c50` / `bi-c10` / `bi-c50` / `mrp-c6` + `summary.json`），
造数摘要为 `results/p50-seed-summary.json`。复压脚本新增 `--out-dir`，默认仍写入 `results/p49-recheck/`，避免覆盖上一轮证据。

## P4 发布候选收口（p4-release，未 push）

P4 两条并行分支的合并、全量验证、复压与三个性能遗留项结论见
[10-P4-release收口报告.md](10-P4-release收口报告.md)。

- **合并现状**：`p4-gaps`（`f15aa8f`）已 `--no-ff` 合入基线 `df826e1`，合并提交 `b75d379`；
  另加配置提交 `2e8968b`（请求头上限 8 KB → 32 KB）。
- **阻塞**：`p4-perf`（`1589800`）的 bundle/patch 在约定共享目录中不存在，未能合并；
  因此本轮的 BI/MRP/报销写优化、连接池/中继参数、网关压缩均**未进入**发布树，写侧数字不代表最终候选。
- **验证**：635 个后端用例、15 个前端工作区、H2/PG 冒烟各 391 项、三员 PG 实录 40 项、证据包 17 项全 PASS。
- **复压**：`results/p53-gaps/`（`summary.csv` / `stages.csv` / `*-summary.json` / `*-stages.json`），
  原始 `*-requests.csv` 单轮约 560 MB，未入库；`outbox-*` 为 Outbox 100/200 VU 专项。
- **三个遗留项**：单库 Outbox 纯排空约 200 事件/s（生产需 Kafka/分片）；8,194 B 请求头在 Tomcat/Netty
  分别 400/431，32 KB 配置修复已验证；工作台/财务 50 VU 超 200 ms 主因是未合并的聚合 SQL + Hikari 10。
- **下一步**：先补 `p4-perf` 并重做合并/全量验证/复压，再 push 分支与标签、试点部署、约测；
  当前标签 `p4-release` 仅为内部候选基线，**不得对外发布**。
