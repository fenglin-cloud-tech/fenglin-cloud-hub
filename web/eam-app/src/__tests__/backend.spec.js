import { describe, expect, it } from 'vitest'
import {
  toActionRequest,
  toAsset,
  toAssetDetail,
  toAssetPage,
  toDepreciationPreview,
  toInventoryPlan,
  toMeta,
  toOverview
} from '../backend'

describe('真实接口适配层', () => {
  it('兼容 originalCost / netBookValue 等契约字段命名', () => {
    const asset = toAsset({
      id: 'a1',
      code: 'FA-0001',
      assetName: '测试服务器',
      category: { id: 'cat_it', name: '电子设备' },
      department: { id: 'd_rd', name: '平台研发部' },
      location: { id: 'loc_sh', name: '上海张江', company: '上海总部' },
      status: 'IN_USE',
      originalCost: 100000,
      accumulatedDepreciation: 20000,
      netBookValue: 80000,
      monthlyAmount: 1500,
      depreciationMethod: 'STRAIGHT_LINE',
      usefulLife: 60,
      inServiceDate: '2025-01-01',
      movements: [{ occurredAt: '2026-12-01T10:00:00', title: '领用', operator: '管理员' }],
      files: [{ fileName: '发票.pdf', fileSize: '1 MB' }],
      depreciations: [{ periodNo: '2026-11', amount: 1500, accumulated: 20000, netBookValue: 80000 }]
    })

    expect(asset.assetNo).toBe('FA-0001')
    expect(asset.name).toBe('测试服务器')
    expect(asset.categoryName).toBe('电子设备')
    expect(asset.departmentName).toBe('平台研发部')
    expect(asset.locationName).toBe('上海张江')
    expect(asset.originalValue).toBe(100000)
    expect(asset.netValue).toBe(80000)
    expect(asset.monthlyDepreciation).toBe(1500)
    expect(asset.startDate).toBe('2025-01-01')
    expect(asset.timeline[0].title).toBe('领用')
    expect(asset.attachments[0].name).toBe('发票.pdf')
    expect(asset.depreciationSchedule[0].period).toBe('2026-11')
  })

  it('台账分页兼容 items 与 records', () => {
    const page = toAssetPage({
      records: [{ id: 'a1', name: '资产 A', originalValue: 100, netValue: 80 }],
      total: 21,
      page: 2,
      size: 10
    })
    expect(page.items).toHaveLength(1)
    expect(page.total).toBe(21)
    expect(page.page).toBe(2)
  })

  it('总览兼容 categories / statuses 结构', () => {
    const overview = toOverview({
      period: '2026-12',
      totals: { assetCount: 21, originalCost: 1000, netBookValue: 600, currentMonthDepreciation: 10 },
      categories: [{ id: 'cat_it', categoryName: '电子设备', count: 5, originalCost: 800, netBookValue: 500, ratio: 0.8 }],
      statuses: [{ status: 'IN_USE', label: '使用中', count: 18, ratio: 0.9 }],
      movements: [{ assetId: 'a1', assetNo: 'FA-1', name: '资产 A', at: '2026-12-01', title: '领用' }]
    })

    expect(overview.totals.count).toBe(21)
    expect(overview.totals.originalValue).toBe(1000)
    expect(overview.byCategory[0].name).toBe('电子设备')
    expect(overview.byStatus[0].name).toBe('使用中')
    expect(overview.recentMovements[0].assetName).toBe('资产 A')
  })

  it('动作入参仅提交契约字段', () => {
    expect(
      toActionRequest('transfer', {
        departmentId: 'd_rd',
        locationId: 'loc_sh',
        date: '2026-12-18',
        remark: '组织调整',
        userName: '不应提交'
      })
    ).toEqual({
      departmentId: 'd_rd',
      departmentName: null,
      custodianId: null,
      custodianName: null,
      locationId: 'loc_sh',
      date: '2026-12-18',
      reason: '组织调整'
    })

    expect(
      toActionRequest('dispose', {
        scrapReason: '老化',
        scrapDate: '2026-12-18',
        income: 800
      })
    ).toEqual({
      disposeType: 'SCRAP',
      disposeDate: '2026-12-18',
      income: 800,
      reason: '老化'
    })
  })

  it('基础数据与盘点任务兼容契约返回', () => {
    const meta = toMeta({
      currentPeriod: '2026-12',
      categories: [{ id: 'c1', code: 'EAM-IT', name: '电子设备', usefulLife: 36, salvageRate: 0.05 }],
      locations: [{ id: 'l1', code: 'LOC-1', name: '上海张江' }],
      departments: [{ id: 'd1', name: '平台研发部' }]
    })
    expect(meta.categories[0].usefulLifeMonths).toBe(36)
    expect(meta.categories[0].residualRate).toBe(0.05)
    expect(meta.departments[0].name).toBe('平台研发部')

    const plan = toInventoryPlan(
      {
        id: 'p1',
        planNo: 'INV-2026-001',
        status: 'IN_PROGRESS',
        startDate: '2026-12-20',
        gainCount: 1,
        lossCount: 2,
        tasks: [
          {
            id: 't1',
            assetNo: 'FA-1',
            assetName: '资产 A',
            result: 'MISSING',
            handled: false,
            expectedLocationName: '上海张江'
          }
        ]
      },
      { withTasks: true }
    )
    expect(plan.code).toBe('INV-2026-001')
    expect(plan.plannedDate).toBe('2026-12-20')
    expect(plan.surplusCount).toBe(1)
    expect(plan.deficitCount).toBe(2)
    expect(plan.tasks[0].result).toBe('MISSING')
    expect(plan.tasks[0].name).toBe('资产 A')
    expect(plan.tasks[0].expectedLocationName).toBe('上海张江')

    const preview = toDepreciationPreview({
      period: '2026-12',
      assetCount: 1,
      totalAmount: 100,
      items: [{ assetId: 'a1', assetNo: 'FA-1', assetName: '资产 A', amount: 100, netBefore: 1000 }]
    })
    expect(preview.amount).toBe(100)
    expect(preview.items[0].name).toBe('资产 A')
    expect(preview.items[0].accumulatedBefore).toBe(1000)
    expect(preview.items[0].status).toBe('NORMAL')
  })

  it('详情接口 { asset, timeline } 包装被展开', () => {
    const detail = toAssetDetail({
      asset: { id: 'a1', assetNo: 'FA-1', name: '资产 A', status: 'IN_USE' },
      timeline: [
        {
          id: 'e1',
          eventType: 'PURCHASE',
          eventTypeLabel: '购置入账',
          eventDate: '2026-01-01',
          operator: '资产管理员',
          remark: '验收入账'
        }
      ]
    })
    expect(detail.assetNo).toBe('FA-1')
    expect(detail.timeline[0].title).toBe('购置入账')
    expect(detail.timeline[0].at).toBe('2026-01-01')
    expect(detail.timeline[0].detail).toBe('验收入账')
  })
})
