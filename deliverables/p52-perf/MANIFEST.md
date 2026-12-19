# P4 第二轮性能补强 · 交付清单

- 基线：`df826e1`（`p3-evidence`；取自 `/trae/shared/agv2_003e05552da3788640396c98938a84fee4cd8f3b/p51-evidence/fenglin-cloud-hub-p3-evidence-full.bundle`）
- 本轮分支：**`p4-perf`** = `158980061e525ec41f7ca8377ad2b788488fb3e0`（本地提交，未 push）
- 交付路径：`/trae/shared/agv2_d5fc9423341d675207be12fe8bd2d0e90920fc2a/p52-perf/`

## 文件（字节数为 `stat -c %s` 实测）

| 文件 | 字节 | SHA256 | 说明 |
|------|------|--------|------|
| `p4-perf.bundle` | 415,145 | `b710a81aae7947199324c2482c7c4e6d55d835f6b3fc924fa2f7dcf77a4daf46` | 含 `refs/heads/p4-perf`（HEAD=`1589800`），基于 `df826e1` 的增量 |
| `p4-perf.patch` | 14,282,857 | `76692349e6bf8e989d6f71a07c31a41bcc324eef3e639a09530f36665952f504` | `git diff --binary df826e1 p4-perf` |
| `p52-evidence.tar.gz` | 570,923 | `142cd331bc093620f6cd048a11db2c5f8dee50fd39e9d49adb6b5e98a8c56f1a` | 09/05 文档、k6 场景（含 prod/）、取证脚本、`results/p52-*` 聚合结果（不含 1GB+ 的 `*-requests.csv`） |
| `docs/09-第二轮性能补强报告.md` | 32,463 | `3c85ac9fa2c3b5461c3777ee2d61a3e120798b58b222e363c4dbf3d0e324ac5e` | 便于直接阅读 |
| `docs/05-容量模型与生产压测方案.md` | 15,434 | `7cdcbe235f7f7af8078f8ee4ad5a914bd52218cd003f8483ac8e3fe0936ce1e4` | 便于直接阅读 |
| `SHA256SUMS.txt` | — | — | `sha256sum -c SHA256SUMS.txt` 可直接校验 |

## 合并方式

```bash
# 方式一：bundle（推荐，保留提交与作者）
git fetch /trae/shared/agv2_d5fc9423341d675207be12fe8bd2d0e90920fc2a/p52-perf/p4-perf.bundle \
    refs/heads/p4-perf:refs/heads/p4-perf
git log --oneline -1 p4-perf      # 期望 1589800 perf(p4): 第二轮性能补强…

# 方式二：patch
git checkout -b p4-perf df826e1
git apply --binary /trae/shared/agv2_d5fc9423341d675207be12fe8bd2d0e90920fc2a/p52-perf/p4-perf.patch
```

## 已验证（在本沙箱内）

- `git bundle verify`：通过，包含引用 `158980061e525ec41f7ca8377ad2b788488fb3e0 refs/heads/p4-perf`，prerequisite 为 `df826e1393dc53abd78a3e6a62ed25ae560c8a4a`。
- `git apply --check --binary`：在 `df826e1` 干净 worktree 上通过（0 失败）。
- 实际应用补丁后 `git write-tree` = `eea2b283d861247dbfa5125469bdba6f1a2e81c5`，与 `p4-perf^{tree}` **完全一致**。
- `git rev-parse p4-perf`：`158980061e525ec41f7ca8377ad2b788488fb3e0`。

## 结果摘要（同机同数据，P95）

| 场景 | 改前 | 改后 | 目标 |
|------|------|------|------|
| BI 驾驶舱 50 并发 | 1,545 ms（合并树）/ 2,556 ms（同环境复现） | **68.2 ms**（缓存）/ 347.7 ms（关缓存） | ≤900 ms |
| BI 驾驶舱 10 并发 | 384 / 586 ms | **18.8 ms** | 不回退 |
| MRP 6 并发 | 4,239 / 2,728 ms | **501.9 ms**（单次运行 ≈300 ms） | 单次 ≤500 ms |
| 报销提交 200 VU | ≈1.09 s / 1,517 ms | **227.9 ms** | ≤500 ms |
| 网关自身开销 P99 | — | **4.22 ms** | ≤10 ms |

全场景回归：AI/SCM/HCM/工作台/混读持平或更好；FIN 50 VU P95 +10~18% 列为待观察。
详见 `docs/09-第二轮性能补强报告.md` §6。

## 已知边界（未隐藏）

1. **Outbox 排空 ≈443 事件/s**，100 VU 报销写入 ≈2,329 事件/s、200 VU ≈2,900 事件/s → 积压无界增长
   （测试环境涨到 103 万 PENDING）。审计不丢，但可见延迟随负载增长，生产需 Kafka/分片消费。
2. **工作台/财务 50 VU 仍超读 SLO**（563 / 637 ms），是 20,000 QPS 前的前置优化项。
3. **MRP 同租户串行**语义未改（业务正确性），生产按租户哈希分片。
4. 沙箱为 5 vCPU 单机，05 文档中「实测 / 推算」已逐行标注。
