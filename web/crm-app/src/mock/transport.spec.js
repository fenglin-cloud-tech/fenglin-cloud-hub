import { describe, expect, it } from 'vitest'
import { createMockTransport } from './transport'
import { createSeed } from './data'

function setup() {
  return createMockTransport(createSeed(), { delay: 0 })
}

describe('客户域 mock 传输层', () => {
  it('客户列表返回统计摘要并支持关键词过滤', async () => {
    const transport = setup()
    const page = await transport.handle('/api/crm/accounts?page=1&size=10', { method: 'GET' })
    expect(page.total).toBeGreaterThanOrEqual(9)
    expect(page.summary.total).toBe(page.total)
    expect(page.summary.pipelineAmount).toBeGreaterThan(0)

    const filtered = await transport.handle('/api/crm/accounts?keyword=华东智造', { method: 'GET' })
    expect(filtered.total).toBe(1)
    expect(filtered.items[0].name).toContain('华东智造')
    expect(filtered.items[0].openOpportunityCount).toBeGreaterThan(0)
  })

  it('客户 360 聚合商机、报价、合同与发票快照', async () => {
    const transport = setup()
    const data = await transport.handle('/api/crm/accounts/acc_1001/360', { method: 'GET' })
    expect(data.accountId).toBe('acc_1001')
    expect(data.summary.openOpportunityCount).toBeGreaterThan(0)
    expect(data.summary.contractAmount).toBeGreaterThan(0)
    expect(data.summary.unpaidAmount).toBeGreaterThan(0)
    expect(data.opportunities.length).toBeGreaterThan(0)
    expect(data.quotes.length).toBeGreaterThan(0)
    expect(data.contracts.length).toBeGreaterThan(0)
    expect(data.invoices.length).toBeGreaterThan(0)
  })

  it('新建客户校验必填与重名', async () => {
    const transport = setup()
    await expect(transport.handle('/api/crm/accounts', {
      method: 'POST',
      body: { name: '' }
    })).rejects.toThrow('请填写客户名称')

    await expect(transport.handle('/api/crm/accounts', {
      method: 'POST',
      body: { name: '华东智造集团有限公司' }
    })).rejects.toThrow('同名客户已存在')

    const created = await transport.handle('/api/crm/accounts', {
      method: 'POST',
      body: { name: '测试新客户有限公司', industry: 'IT', level: 'C', tags: ['测试'] }
    })
    expect(created.no).toMatch(/^CUS-/)
    expect(created.status).toBe('POTENTIAL')
  })

  it('线索转客户后状态变更且不可重复转换', async () => {
    const transport = setup()
    const result = await transport.handle('/api/crm/leads/lead_2003/convert', {
      method: 'POST',
      body: { name: '青禾食品集团有限公司', level: 'B' }
    })
    expect(result.lead.status).toBe('CONVERTED')
    expect(result.account.name).toBe('青禾食品集团有限公司')
    expect(result.account.contacts[0].name).toBe('白露')

    await expect(transport.handle('/api/crm/leads/lead_2003/convert', {
      method: 'POST',
      body: { name: '青禾食品集团有限公司' }
    })).rejects.toThrow('已转为客户')
  })

  it('商机阶段推进与赢输判定校验原因', async () => {
    const transport = setup()
    const advanced = await transport.handle('/api/crm/opportunities/opp_3003/advance', {
      method: 'POST',
      body: { stage: 'PROPOSAL' }
    })
    expect(advanced.stage).toBe('PROPOSAL')
    expect(advanced.probability).toBeCloseTo(0.45)
    expect(advanced.weightedAmount).toBeCloseTo(advanced.amount * 0.45, 2)

    await expect(transport.handle('/api/crm/opportunities/opp_3003/close', {
      method: 'POST',
      body: { result: 'LOST' }
    })).rejects.toThrow('输单原因')

    const won = await transport.handle('/api/crm/opportunities/opp_3003/close', {
      method: 'POST',
      body: { result: 'WON', reason: 'SOLUTION' }
    })
    expect(won.stage).toBe('WON')
    expect(won.probability).toBe(1)
  })

  it('报价版本、审批与转销售合同链路可用', async () => {
    const transport = setup()
    const quote = await transport.handle('/api/crm/quotes/quo_4002', { method: 'GET' })
    expect(quote.status).toBe('DRAFT')
    expect(quote.amount).toBeGreaterThan(0)

    const versioned = await transport.handle('/api/crm/quotes/quo_4002/versions', {
      method: 'POST',
      body: { note: '调整折扣' }
    })
    expect(versioned.version).toBe(2)
    expect(versioned.versionCount).toBe(2)

    const submitted = await transport.handle('/api/crm/quotes/quo_4002/submit', {
      method: 'POST',
      body: {}
    })
    expect(submitted.status).toBe('PENDING_APPROVAL')

    await expect(transport.handle('/api/crm/quotes/quo_4002/convert', {
      method: 'POST',
      body: {}
    })).rejects.toThrow('仅已批准')

    const approved = await transport.handle('/api/crm/quotes/quo_4002/approve', {
      method: 'POST',
      body: { decision: 'APPROVE', comment: '同意' }
    })
    expect(approved.status).toBe('APPROVED')
    expect(approved.approval.approver).toBeTruthy()

    const contract = await transport.handle('/api/crm/quotes/quo_4002/convert', {
      method: 'POST',
      body: { paymentTerms: 'NET_60' }
    })
    expect(contract.status).toBe('PENDING_SIGN')
    expect(contract.amount).toBeCloseTo(approved.amount, 2)

    const signed = await transport.handle(`/api/crm/contracts/${contract.id}/sign`, {
      method: 'POST',
      body: { clientSigner: '林双' }
    })
    expect(signed.status).toBe('SIGNED')
    expect(signed.clientSigner).toBe('林双')

    await expect(transport.handle(`/api/crm/contracts/${contract.id}/sign`, {
      method: 'POST',
      body: {}
    })).rejects.toThrow('仅待签署')
  })

  it('未知接口返回 404 错误码', async () => {
    const transport = setup()
    await expect(transport.handle('/api/crm/unknown', { method: 'GET' }))
      .rejects.toMatchObject({ status: 404, code: 'FL400404' })
  })
})
