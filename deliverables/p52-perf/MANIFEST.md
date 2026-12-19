# P4 第二轮性能补强 · 交付清单

- 基线：`df826e1`（分支 `p3-evidence`，P3 证据包）
- 本轮分支：**`p4-perf` @ `1589800`**（本地提交，未 push）
- 环境：单机沙箱 5 vCPU / 10 GB，13 个 Spring Boot JVM + PostgreSQL 17 同机；业务账号 `flperf`（非超级用户，RLS 生效）

## 文件

| 文件 | 大小 | 说明 | SHA256 |
|------|------|------|--------|
| `p4-perf.patch` | 14 MB | 基于 `df826e1` 的完整补丁（`git diff --binary df826e1 p4-perf`） | `76692349e6bf8e989d6f71a07c31a41bcc324eef3e639a09530f36665952f504` |
| `p4-perf.bundle` | 404 KB | git bundle（`git bundle create ... df826e1..p4-perf`），可在基线仓库 `git fetch` | `daf0996e2ca8b271f49037dc109e57c4da37ff2877b1d1ddfdac406dd2838b5e` |
| `p52-evidence.tar.gz` | 560 KB | 证据包：09/05 文档、k6 场景（含 prod/）、取证脚本、全部 `results/p52-*` 聚合结果（**不含**逐请求 `*-requests.csv`，原文件 1 GB+，已在 `.gitignore`） | `142cd331bc093620f6cd048a11db2c5f8dee50fd39e9d49adb6b5e98a8c56f1a` |

## 使用方式

```bash
# 方式一：补丁
git checkout -b p4-perf df826e1
git apply --binary /path/p4-perf.patch

# 方式二：bundle
git fetch /path/p4-perf.bundle p4-perf:p4-perf
git checkout p4-perf

# 证据
tar xzf p52-evidence.tar.gz -C /path/to/repo
```

## 结果摘要（同机同数据，P95）

| 场景 | 改前 | 改后 | 目标 |
|------|------|------|------|
| BI 驾驶舱 50 并发 | 1,545 ms（合并树）/ 2,556 ms（同环境复现） | **68.2 ms**（缓存）/ 347.7 ms（关缓存） | ≤900 ms |
| BI 驾驶舱 10 并发 | 384 / 586 ms | **18.8 ms** | 不回退 |
| MRP 6 并发 | 4,239 / 2,728 ms | **501.9 ms**（单次运行 ≈300 ms） | 单次 ≤500 ms |
| 报销提交 200 VU | ≈1.09 s / 1,517 ms | **227.9 ms** | ≤500 ms |
| 网关自身开销 P99 | — | **4.22 ms** | ≤10 ms |

全场景回归：AI/SCM/HCM/工作台/混读持平或更好；FIN 50 VU P95 +10~18% 列为待观察。
详见 `docs/perf/09-第二轮性能补强报告.md` §6。

## 已知边界（未隐藏）

1. **Outbox 排空 ≈443 事件/s**，100 VU 报销写入 ≈2,329 事件/s、200 VU ≈2,900 事件/s → 积压无界增长
   （测试环境涨到 103 万 PENDING）。审计不丢，但可见延迟随负载增长，生产需 Kafka/分片消费。
2. **工作台/财务 50 VU 仍超读 SLO**（563 / 637 ms），是 20,000 QPS 前的前置优化项。
3. **MRP 同租户串行**语义未改（业务正确性），生产按租户哈希分片。
4. 沙箱为 5 vCPU 单机，05 文档中「实测 / 推算」已逐行标注。

## 校验

```bash
sha256sum -c <<'EOF'
76692349e6bf8e989d6f71a07c31a41bcc324eef3e639a09530f36665952f504  p4-perf.patch
daf0996e2ca8b271f49037dc109e57c4da37ff2877b1d1ddfdac406dd2838b5e  p4-perf.bundle
142cd331bc093620f6cd048a11db2c5f8dee50fd39e9d49adb6b5e98a8c56f1a  p52-evidence.tar.gz
EOF
```
