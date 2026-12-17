import { describe, expect, it } from 'vitest'
import { createSeed } from '../data'
import { createMockTransport } from '../transport'

function setup() {
  const seed = createSeed(new Date('2026-12-17T09:00:00'))
  return createMockTransport(seed, { delay: 0 })
}

describe('固定资产 mock 传输层', () => {
  it('总览口径与台账一致：在册资产不含已处置', async () => {
    const transport = setup()
    const overview = await transport.handle('/api/eam/overview?period=2026-12')
    const active = transport.state.assets.filter(item => item.status !== 'DISPOSED')

    expect(overview.totals.count).toBe(active.length)
    expect(overview.totals.originalValue).toBeCloseTo(
      active.reduce((sum, item) => sum + item.originalValue, 0),
      2
    )
    expect(overview.byCategory.length).toBeGreaterThan(0)
    const ratio = overview.byCategory.reduce((sum, item) => sum + item.ratio, 0)
    expect(ratio).toBeCloseTo(1, 5)
    expect(overview.byStatus.length).toBe(6)
  })

  it('台账支持关键词、状态筛选与分页', async () => {
    const transport = setup()
    const firstPage = await transport.handle('/api/eam/assets?page=1&size=10')
    expect(firstPage.items).toHaveLength(10)
    expect(firstPage.total).toBe(transport.state.assets.length)
    expect(firstPage.summary.count).toBe(firstPage.total)

    const keyword = await transport.handle('/api/eam/assets?keyword=MacBook')
    expect(keyword.total).toBe(1)
    expect(keyword.items[0].name).toContain('设计用笔记本电脑')

    const idle = await transport.handle('/api/eam/assets?status=IDLE')
    expect(idle.items.every(item => item.status === 'IDLE')).toBe(true)

    const category = await transport.handle('/api/eam/assets?categoryId=cat_machine')
    expect(category.items.every(item => item.categoryId === 'cat_machine')).toBe(true)
  })

  it('领用办理更新状态、使用人并写入时间线', async () => {
    const transport = setup()
    const idle = transport.state.assets.find(item => item.status === 'IDLE')
    const updated = await transport.handle(`/api/eam/assets/${idle.id}/issue`, {
      method: 'POST',
      body: {
        custodianName: '林清',
        departmentId: 'd_product',
        locationId: 'loc_sh_zj',
        date: '2026-12-17'
      }
    })

    expect(updated.status).toBe('IN_USE')
    expect(updated.userName).toBe('林清')
    expect(updated.departmentName).toBe('产品设计部')
    expect(updated.timeline[0].type).toBe('REQUISITION')

    await expect(
      transport.handle(`/api/eam/assets/${idle.id}/issue`, {
        method: 'POST',
        body: { custodianName: '林清', departmentId: 'd_product' }
      })
    ).rejects.toThrow('仅在库资产可领用')
  })

  it('折旧预览与执行保持同口径，重复执行被拒绝', async () => {
    const transport = setup()
    const preview = await transport.handle('/api/eam/depreciation/preview?period=2026-12')
    expect(preview.alreadyRun).toBe(false)
    expect(preview.assetCount).toBeGreaterThan(0)
    expect(preview.amount).toBeGreaterThan(0)
    expect(preview.items.some(item => item.status === 'NORMAL')).toBe(true)

    const run = await transport.handle('/api/eam/depreciation/runs', {
      method: 'POST',
      body: { period: '2026-12', operator: '财务共享中心' }
    })
    expect(run.assetCount).toBe(preview.assetCount)
    expect(run.amount).toBeCloseTo(preview.amount, 2)

    const after = await transport.handle('/api/eam/depreciation/preview?period=2026-12')
    expect(after.alreadyRun).toBe(true)

    await expect(
      transport.handle('/api/eam/depreciation/runs', { method: 'POST', body: { period: '2026-12' } })
    ).rejects.toThrow('本期已完成计提')
  })

  it('盘点录入结果并处理盘亏差异', async () => {
    const transport = setup()
    const planDetail = await transport.handle('/api/eam/inventory/plans/inv_202612')
    const plan = planDetail.plan
    const pending = planDetail.tasks.find(item => item.result === 'PENDING')

    const checked = await transport.handle(
      `/api/eam/inventory/tasks/${pending.id}/check`,
      { method: 'POST', body: { result: 'MISSING', remark: '实物未找到' } }
    )
    expect(checked.result).toBe('MISSING')
    expect(checked.handled).toBe(false)

    const handled = await transport.handle(
      '/api/eam/inventory/plans/inv_202612/differences',
      {
        method: 'POST',
        body: { items: [{ taskId: pending.id, action: 'CONFIRM_LOSS', remark: '确认盘亏核销' }] }
      }
    )
    expect(handled.lossCount).toBe(1)

    const asset = transport.state.assets.find(item => item.id === pending.assetId)
    expect(asset.status).toBe('LOST')
    expect(asset.timeline[0].title).toBe('盘点盘亏登记')
    expect(plan.status).toBe('IN_PROGRESS')
  })

  it('新建盘点计划按范围生成任务，分类改名同步台账', async () => {
    const transport = setup()
    const created = await transport.handle('/api/eam/inventory/plans', {
      method: 'POST',
      body: { name: '生产设备专项盘点', startDate: '2027-01-15', endDate: '2027-01-15' }
    })
    expect(created.plan.status).toBe('DRAFT')
    expect(created.tasks.length).toBeGreaterThan(0)

    await transport.handle('/api/eam/categories/cat_it', {
      method: 'PUT',
      body: {
        code: 'EAM-IT',
        name: '信息设备',
        method: 'STRAIGHT_LINE',
        usefulLifeMonths: 36,
        residualRate: 0.05
      }
    })
    const asset = transport.state.assets.find(item => item.categoryId === 'cat_it')
    expect(asset.categoryName).toBe('信息设备')
  })
})
