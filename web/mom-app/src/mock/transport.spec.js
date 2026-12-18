import { describe, expect, it } from 'vitest'
import { createMockTransport } from './transport'
import { createSeed } from './data'

function transport() {
  return createMockTransport(createSeed(), { delay: 0 })
}

describe('制造域 mock 传输层', () => {
  it('BOM 清单返回摘要，详情包含多级结构、替代料与版本', async () => {
    const api = transport()
    const page = await api.handle('/api/mom/boms?page=1&size=100', { method: 'GET' })
    expect(page.total).toBe(8)
    expect(page.summary.released).toBe(5)
    expect(page.summary.substituteCount).toBeGreaterThanOrEqual(3)

    const bom = await api.handle('/api/mom/boms/bom_1001', { method: 'GET' })
    expect(bom.lineCount).toBe(14)
    expect(bom.levelCount).toBe(2)
    expect(bom.substituteCount).toBe(3)
    expect(bom.versions).toHaveLength(4)
    expect(bom.route.operationCount).toBe(5)
    expect(bom.lines[0].children[0].materialCode).toBe('IC-MCU-32F')
  })

  it('草稿 BOM 可发布并写入版本生效信息', async () => {
    const api = transport()
    const released = await api.handle('/api/mom/boms/bom_1003/release', {
      method: 'POST',
      body: { effectDate: '2026-12-25' },
      actor: '赵工'
    })
    expect(released.status).toBe('RELEASED')
    expect(released.versions[0].status).toBe('RELEASED')
    expect(released.versions[0].releasedBy).toBe('赵工')

    await expect(api.handle('/api/mom/boms/bom_1003/release', { method: 'POST' }))
      .rejects.toThrow('仅草稿 BOM 可发布')
  })

  it('工艺路线可按工序更新参数与工时', async () => {
    const api = transport()
    const route = await api.handle('/api/mom/boms/bom_1001/routing', { method: 'GET' })
    const operation = route.operations[0]
    const updated = await api.handle(`/api/mom/boms/bom_1001/routing/operations/${operation.id}`, {
      method: 'PUT',
      body: {
        setupMinutes: 50,
        runMinutes: 3.6,
        queueMinutes: 12,
        parameters: [{ name: '回流温度', value: '250 ℃' }]
      }
    })
    expect(updated.operations[0].setupMinutes).toBe(50)
    expect(updated.operations[0].parameters[0].value).toBe('250 ℃')
  })

  it('ECN 从发起到审批形成闭环，且仅待审批可审批', async () => {
    const api = transport()
    const created = await api.handle('/api/mom/ecns', {
      method: 'POST',
      body: {
        bomId: 'bom_1001',
        type: 'BOM',
        title: '主控芯片国产替代批量导入',
        reason: '双源认证完成，导入二供并调整损耗率',
        effectDate: '2026-12-30',
        impactLines: 2
      },
      actor: '沈砚'
    })
    expect(created.status).toBe('PENDING')
    expect(created.ecnNo).toMatch(/^ECN-2026-\d{4}$/)

    const approved = await api.handle(`/api/mom/ecns/${created.id}/approve`, {
      method: 'POST',
      body: { comment: '验证通过，同意导入' },
      actor: '赵工'
    })
    expect(approved.status).toBe('APPROVED')
    expect(approved.approver).toBe('赵工')
    expect(approved.comment).toContain('同意导入')

    await expect(api.handle(`/api/mom/ecns/${created.id}/reject`, { method: 'POST' }))
      .rejects.toThrow('仅待审批 ECN 可执行审批')
  })

  it('MPS 支持新建、编辑与确认，已关闭计划不可编辑', async () => {
    const api = transport()
    const created = await api.handle('/api/mom/mps', {
      method: 'POST',
      body: {
        materialCode: 'FG-FLM-200',
        materialName: '智能计量终端 FLM-200',
        unit: '台',
        period: '2027-02',
        demandDate: '2027-02-10',
        quantity: 300,
        priority: 'HIGH',
        remark: '联调计划'
      },
      actor: '林清'
    })
    expect(created.status).toBe('DRAFT')
    expect(created.planner).toBe('林清')

    const updated = await api.handle(`/api/mom/mps/${created.id}`, {
      method: 'PUT',
      body: { quantity: 360 }
    })
    expect(updated.quantity).toBe(360)

    const confirmed = await api.handle(`/api/mom/mps/${created.id}/confirm`, { method: 'POST' })
    expect(confirmed.status).toBe('CONFIRMED')

    await expect(api.handle('/api/mom/mps/mps_4008', { method: 'PUT', body: { quantity: 1 } }))
      .rejects.toThrow('已关闭计划不可编辑')
  })

  it('MRP 运算按库存与批量策略生成净需求与计划订单', async () => {
    const api = transport()
    const latest = await api.handle('/api/mom/mrp/runs/latest', { method: 'GET' })
    expect(latest.summary.materialCount).toBe(10)
    expect(latest.results.some(item => item.netRequirement > 0)).toBe(true)

    const run = await api.handle('/api/mom/mrp/runs', {
      method: 'POST',
      body: {
        demandDate: '2026-12-22',
        horizonDays: 30,
        lotPolicy: 'FIXED',
        includeInventory: false,
        safetyStockMode: 'MATERIAL'
      }
    })
    expect(run.runNo).toContain('MRP-20261218')
    expect(run.results.every(item => item.onHand === 0)).toBe(true)
    expect(run.results.filter(item => item.plannedOrderQty > 0)
      .every(item => item.plannedOrderQty % 500 === 0)).toBe(true)
    expect(run.summary.shortageItems).toBeGreaterThan(0)
  })

  it('APS 重新排程将周末任务顺延至工作日并升级版本', async () => {
    const api = transport()
    const before = await api.handle('/api/mom/aps/schedule', { method: 'GET' })
    const weekendTaskBefore = before.rows
      .flatMap(row => row.tasks)
      .find(task => ['2026-12-20', '2026-12-26', '2026-12-27'].includes(task.start))
    expect(weekendTaskBefore).toBeTruthy()

    const after = await api.handle('/api/mom/aps/reschedule', { method: 'POST' })
    const weekendTaskAfter = after.rows
      .flatMap(row => row.tasks)
      .find(task => task.orderNo === weekendTaskBefore.orderNo)
    expect(weekendTaskAfter.start).not.toBe(weekendTaskBefore.start)
    expect(after.version.endsWith('B')).toBe(true)
  })

  it('工单仅计划状态可下达，下达后进入已下达', async () => {
    const api = transport()
    const released = await api.handle('/api/mom/work-orders/wo_6003/release', {
      method: 'POST',
      actor: '林清'
    })
    expect(released.status).toBe('RELEASED')
    expect(released.releasedBy).toBe('林清')

    await expect(api.handle('/api/mom/work-orders/wo_6001/release', { method: 'POST' }))
      .rejects.toThrow('仅计划状态工单可下达')
  })

  it('产能负荷返回周负荷、利用率与超载摘要', async () => {
    const api = transport()
    const capacity = await api.handle('/api/mom/capacity/load', { method: 'GET' })
    expect(capacity.weeks).toHaveLength(6)
    expect(capacity.rows).toHaveLength(6)
    expect(capacity.summary.overloadCount).toBeGreaterThan(0)
    expect(capacity.summary.bottleneck).toBeTruthy()
  })
})
