import { describe, expect, it } from 'vitest'
import {
  toContract,
  toContractDetail,
  toContractPage,
  toOverview,
  toTemplate,
  toReminders,
  toActionRequest,
  toContractRequest
} from '../backend'

describe('合同接口适配层', () => {
  it('兼容 contractNo/code、相对方与到期日等字段命名', () => {
    const contract = toContract({
      id: 'c1',
      code: 'CR-2026-099',
      title: '年度服务合同',
      contractType: 'SERVICE',
      status: 'ACTIVE',
      ownerName: '李思',
      partyName: '云启数科',
      totalAmount: '1280000',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      clauses: [{ clauseId: 'cl1', name: '保密义务', riskLevel: 'HIGH', text: '保密内容' }],
      approvals: [{ step: '法务会签', approverName: '王敏', status: 'APPROVED' }]
    })

    expect(contract.contractNo).toBe('CR-2026-099')
    expect(contract.name).toBe('年度服务合同')
    expect(contract.typeLabel).toBe('服务合同')
    expect(contract.counterpartyName).toBe('云启数科')
    expect(contract.amount).toBe(1280000)
    expect(contract.effectiveDate).toBe('2026-01-01')
    expect(contract.expireDate).toBe('2026-12-31')
    expect(contract.clauses[0].title).toBe('保密义务')
    expect(contract.clauses[0].riskLabel).toBe('高风险')
    expect(contract.approvals[0].node).toBe('法务会签')
  })

  it('详情兼容 { contract, timeline } 与直接返回合同', () => {
    const detail = toContractDetail({
      contract: { id: 'c1', code: 'CR-1', title: 'A' },
      timeline: [{ eventType: 'SIGN', eventLabel: '签署完成', occurredAt: '2026-01-02T10:00:00' }]
    })
    expect(detail.id).toBe('c1')
    expect(detail.timeline[0].title).toBe('签署完成')
  })

  it('分页结构兼容 items/records 并保留金额汇总', () => {
    const page = toContractPage({
      records: [{ id: 'c1', code: 'CR-1', title: 'A', amount: 100 }],
      total: 12,
      page: 2,
      size: 10,
      summary: { count: 12, totalAmount: 3600 }
    })
    expect(page.items).toHaveLength(1)
    expect(page.total).toBe(12)
    expect(page.summary.amount).toBe(3600)
  })

  it('看板与提醒字段映射', () => {
    const overview = toOverview({
      totals: { contractCount: 8, inProgressCount: 3, pendingCount: 2, expiringCount: 1, totalAmount: 9000 },
      byType: [{ type: 'SALES', count: 4, totalAmount: 6000, ratio: 0.5 }],
      reminders: [{ id: 'c1', contractNo: 'CR-1', name: 'A', endDate: '2026-01-01', daysRemaining: 3 }]
    })
    expect(overview.totals.count).toBe(8)
    expect(overview.totals.activeCount).toBe(3)
    expect(overview.totals.amount).toBe(9000)
    expect(overview.byType[0].name).toBe('销售合同')
    expect(overview.expiringContracts[0].daysRemaining).toBe(3)

    const reminders = toReminders({ items: [{ contractId: 'c1', expireDate: '2026-01-01' }] })
    expect(reminders[0].contractId).toBe('c1')
  })

  it('模板条款字段映射', () => {
    const template = toTemplate({
      id: 't1',
      templateNo: 'TPL-1',
      title: '标准销售合同',
      contractType: 'SALES',
      usedCount: 9,
      clauses: [{ id: 'cl1', title: '价款', risk: 'LOW' }]
    })
    expect(template.code).toBe('TPL-1')
    expect(template.name).toBe('标准销售合同')
    expect(template.usageCount).toBe(9)
    expect(template.clauseCount).toBe(1)
  })

  it('动作入参按接口契约转换', () => {
    expect(toActionRequest('approve', { decision: 'REJECT', comment: '条款需修订' })).toEqual({
      decision: 'REJECT',
      comment: '条款需修订'
    })
    expect(toActionRequest('renew', { expireDate: '2027-12-31', amount: '1200' })).toMatchObject({
      newEndDate: '2027-12-31',
      amount: 1200,
      remark: null,
      expireDate: '2027-12-31'
    })
    expect(toActionRequest('sign', { signer: '周敏', method: 'PAPER', date: '2026-12-18' }))
      .toMatchObject({
        signType: 'SCAN',
        signerName: '周敏',
        fileName: '纸质合同扫描件.pdf'
      })
    expect(toActionRequest('sign', { signer: '周敏', method: 'PAPER', date: '2026-12-18' }).signedAt)
      .not.toBeNull()
    expect(toActionRequest('change', { summary: '追加金额', amount: '1200', currentAmount: 1000 }))
      .toMatchObject({ title: '追加金额', amountDelta: 200, changeType: 'CHANGE' })
    const request = toContractRequest({ name: ' 合同A ', counterpartyId: 'p1', amount: '100', clauseIds: ['cl1'] })
    expect(request.name).toBe('合同A')
    expect(request.amount).toBe(100)
    expect(request.clauseIds).toEqual(['cl1'])
  })
})
