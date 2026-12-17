import { describe, expect, it } from 'vitest'
import { createMockTransport } from '../transport'
import { createSeed } from '../data'
import { addDays } from '../../format'

function setup() {
  return createMockTransport(createSeed(), { delay: 0 })
}

describe('合同 mock 传输层', () => {
  it('看板汇总合同总数、执行中、待审批、即将到期与在管金额', async () => {
    const transport = setup()
    const overview = await transport.handle('/api/grc/overview')
    expect(overview.totals.count).toBe(transport.state.contracts.length)
    expect(overview.totals.activeCount).toBeGreaterThan(0)
    expect(overview.totals.pendingApprovalCount).toBe(2)
    expect(overview.totals.expiringCount).toBeGreaterThan(0)
    expect(overview.totals.amount).toBeGreaterThan(0)
    expect(overview.expiringContracts[0].contractId).toBeTruthy()
    expect(overview.recentActivities.length).toBeGreaterThan(0)
  })

  it('列表支持关键词、类型与分页筛选', async () => {
    const transport = setup()
    const byKeyword = await transport.handle('/api/grc/contracts?keyword=云平台')
    expect(byKeyword.items).toHaveLength(1)
    expect(byKeyword.items[0].name).toContain('云平台')

    const byType = await transport.handle('/api/grc/contracts?type=SERVICE&page=1&size=2')
    expect(byType.page).toBe(1)
    expect(byType.size).toBe(2)
    expect(byType.items.every(item => item.type === 'SERVICE')).toBe(true)
    expect(byType.items.length).toBeLessThanOrEqual(2)
  })

  it('审批通过后合同进入待签署且审批节点全部完成', async () => {
    const transport = setup()
    const pending = transport.state.contracts.find(item => item.status === 'PENDING_APPROVAL')
    const result = await transport.handle(`/api/grc/contracts/${pending.id}/approve`, {
      method: 'POST',
      body: { decision: 'APPROVE', comment: '条款与金额符合要求' }
    })
    expect(result.status).toBe('APPROVED')
    expect(result.approvals.every(item => item.status === 'APPROVED')).toBe(true)
    expect(result.timeline[0].type).toBe('APPROVE')
  })

  it('续签延长到期日并写入续签记录', async () => {
    const transport = setup()
    const active = transport.state.contracts.find(item => item.status === 'ACTIVE')
    const nextExpire = addDays(active.expireDate, 365)
    const result = await transport.handle(`/api/grc/contracts/${active.id}/renew`, {
      method: 'POST',
      body: { expireDate: nextExpire, amount: active.amount, remark: '续签一年' }
    })
    expect(result.status).toBe('ACTIVE')
    expect(result.expireDate).toBe(nextExpire)
    expect(result.changes[0].type).toBe('RENEW')
    expect(result.timeline[0].type).toBe('RENEW')
  })

  it('终止后可归档，归档后状态为已归档', async () => {
    const transport = setup()
    const terminated = transport.state.contracts.find(item => item.status === 'TERMINATED')
    const result = await transport.handle(`/api/grc/contracts/${terminated.id}/archive`, {
      method: 'POST',
      body: { remark: '档案编号 AR-2026-01' }
    })
    expect(result.status).toBe('ARCHIVED')
    expect(result.archivedAt).toBeTruthy()
  })

  it('新建合同生成草稿并自动带出相对方与模板', async () => {
    const transport = setup()
    const created = await transport.handle('/api/grc/contracts', {
      method: 'POST',
      body: {
        name: '年度数据服务合同',
        type: 'SERVICE',
        counterpartyId: 'cp_002',
        amount: 880000,
        owner: '李思',
        department: '信息技术中心',
        effectiveDate: '2027-01-01',
        expireDate: '2027-12-31',
        templateId: 'tpl_002',
        clauseIds: ['cl_002', 'cl_005']
      }
    })
    expect(created.status).toBe('DRAFT')
    expect(created.contractNo).toMatch(/^CR-2027-/)
    expect(created.counterpartyName).toContain('云启数科')
    expect(created.templateName).toContain('服务采购合同')
    expect(created.clauses).toHaveLength(2)
  })

  it('到期提醒按窗口返回按剩余天数升序的合同', async () => {
    const transport = setup()
    const result = await transport.handle('/api/grc/reminders?days=30')
    expect(result.total).toBe(result.items.length)
    expect(result.items.length).toBeGreaterThan(0)
    expect(result.items.every(item => item.daysRemaining <= 30)).toBe(true)
    const days = result.items.map(item => item.daysRemaining)
    expect([...days].sort((a, b) => a - b)).toEqual(days)
  })
})
