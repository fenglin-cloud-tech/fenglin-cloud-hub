import { describe, expect, it } from 'vitest'
import {
  accountActionStates,
  contractActionStates,
  createPermissionSet,
  leadActionStates,
  missingPermissionNotes,
  opportunityActionStates,
  quoteActionStates,
  resolveViewMode
} from './permissions'
import { CRM_PERMISSIONS } from './constants'

const ALL = Object.values(CRM_PERMISSIONS)

describe('客户域权限视图', () => {
  it('没有任何 crm:* 权限时返回 denied', () => {
    expect(resolveViewMode([])).toBe('denied')
    expect(resolveViewMode(['scm:supplier:read'])).toBe('denied')
  })

  it('仅读权限为 readonly，含写权限为 operator，全量为 full', () => {
    expect(resolveViewMode([
      CRM_PERMISSIONS.ACCOUNT_READ,
      CRM_PERMISSIONS.LEAD_READ,
      CRM_PERMISSIONS.OPPORTUNITY_READ,
      CRM_PERMISSIONS.QUOTE_READ,
      CRM_PERMISSIONS.CONTRACT_READ
    ])).toBe('readonly')
    expect(resolveViewMode([CRM_PERMISSIONS.ACCOUNT_READ, CRM_PERMISSIONS.ACCOUNT_WRITE]))
      .toBe('operator')
    expect(resolveViewMode(ALL)).toBe('full')
  })

  it('支持域通配 crm:quote:* 与全局通配 crm:*', () => {
    const quoteWildcard = createPermissionSet(['crm:quote:*'])
    expect(quoteWildcard.has(CRM_PERMISSIONS.QUOTE_READ)).toBe(true)
    expect(quoteWildcard.has(CRM_PERMISSIONS.QUOTE_APPROVE)).toBe(true)
    expect(quoteWildcard.has(CRM_PERMISSIONS.ACCOUNT_READ)).toBe(false)

    const allWildcard = createPermissionSet(['crm:*'])
    expect(allWildcard.has(CRM_PERMISSIONS.CONTRACT_SIGN)).toBe(true)
    expect(allWildcard.has('crm:account:read')).toBe(true)
  })

  it('客户写动作缺少权限时隐藏并给出权限点原因', () => {
    const permissionSet = createPermissionSet([CRM_PERMISSIONS.ACCOUNT_READ])
    const states = accountActionStates({ status: 'ACTIVE' }, { permissionSet })
    expect(states.create.visible).toBe(false)
    expect(states.create.reason).toContain('crm:account:write')
    expect(states.edit.visible).toBe(false)
  })

  it('线索转客户按状态与权限双重判定', () => {
    const reader = createPermissionSet([CRM_PERMISSIONS.LEAD_READ])
    const hidden = leadActionStates({ status: 'NEW' }, { permissionSet: reader })
    expect(hidden.convert.visible).toBe(false)
    expect(hidden.edit.visible).toBe(false)

    // 契约仅提供 crm:lead:write，转客户与编辑共用同一权限点
    const permissionSet = createPermissionSet([
      CRM_PERMISSIONS.LEAD_READ,
      CRM_PERMISSIONS.LEAD_CONVERT
    ])
    const newLead = leadActionStates({ status: 'NEW' }, { permissionSet })
    expect(newLead.convert.visible).toBe(true)
    expect(newLead.convert.allowed).toBe(true)
    expect(newLead.edit.visible).toBe(true)

    const converted = leadActionStates({ status: 'CONVERTED' }, { permissionSet })
    expect(converted.convert.visible).toBe(true)
    expect(converted.convert.allowed).toBe(false)
    expect(converted.convert.reason).toContain('仅新线索')
  })

  it('商机赢输判定仅对进行中商机且需 crm:opportunity:write', () => {
    const reader = createPermissionSet([CRM_PERMISSIONS.OPPORTUNITY_READ])
    const hidden = opportunityActionStates({ stage: 'PROPOSAL' }, { permissionSet: reader })
    expect(hidden.close.visible).toBe(false)
    expect(hidden.advance.visible).toBe(false)

    // 契约仅提供 crm:opportunity:write，阶段推进与赢输判定共用同一权限点
    const permissionSet = createPermissionSet([
      CRM_PERMISSIONS.OPPORTUNITY_READ,
      CRM_PERMISSIONS.OPPORTUNITY_WRITE
    ])
    const open = opportunityActionStates({ stage: 'PROPOSAL' }, { permissionSet })
    expect(open.advance.allowed).toBe(true)
    expect(open.close.visible).toBe(true)
    expect(open.close.allowed).toBe(true)

    const won = opportunityActionStates({ stage: 'WON' }, { permissionSet })
    expect(won.close.visible).toBe(true)
    expect(won.close.allowed).toBe(false)
  })

  it('报价仅已批准可转合同，审批需 crm:quote:approve', () => {
    const permissionSet = createPermissionSet([
      CRM_PERMISSIONS.QUOTE_READ,
      CRM_PERMISSIONS.QUOTE_WRITE
    ])
    const draft = quoteActionStates({ status: 'DRAFT' }, { permissionSet })
    expect(draft.submit.allowed).toBe(true)
    expect(draft.convert.allowed).toBe(false)
    expect(draft.approve.visible).toBe(false)

    const approved = quoteActionStates({ status: 'APPROVED' }, { permissionSet })
    expect(approved.convert.allowed).toBe(true)

    const pending = quoteActionStates({ status: 'PENDING_APPROVAL' }, { permissionSet })
    expect(pending.newVersion.allowed).toBe(false)
  })

  it('合同签署需 crm:contract:write 且仅待签署状态可用', () => {
    const reader = createPermissionSet([CRM_PERMISSIONS.CONTRACT_READ])
    const hidden = contractActionStates({ status: 'PENDING_SIGN' }, { permissionSet: reader })
    expect(hidden.sign.visible).toBe(false)
    expect(hidden.submit.visible).toBe(false)

    // 契约仅提供 crm:contract:write，签署与提交共用同一权限点
    const signer = createPermissionSet([
      CRM_PERMISSIONS.CONTRACT_READ,
      CRM_PERMISSIONS.CONTRACT_SIGN
    ])
    const signable = contractActionStates({ status: 'PENDING_SIGN' }, { permissionSet: signer })
    expect(signable.sign.visible).toBe(true)
    expect(signable.sign.allowed).toBe(true)
    expect(signable.submit.allowed).toBe(false)
  })

  it('权限说明条列出缺失的可写权限及中文说明', () => {
    const permissionSet = createPermissionSet([CRM_PERMISSIONS.ACCOUNT_READ])
    const notes = missingPermissionNotes(permissionSet, [
      CRM_PERMISSIONS.ACCOUNT_WRITE,
      CRM_PERMISSIONS.LEAD_CONVERT
    ])
    expect(notes).toHaveLength(2)
    expect(notes[0].label).toBe('维护客户、联系人与标签')
  })
})
