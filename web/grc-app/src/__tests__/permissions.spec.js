import { describe, expect, it } from 'vitest'
import {
  contractActionState,
  createPermissionSet,
  editState,
  isExpiring,
  resolveViewMode
} from '../permissions'
import { GRC_PERMISSIONS } from '../constants'

const FULL = [
  GRC_PERMISSIONS.READ,
  GRC_PERMISSIONS.CONTRACT_WRITE,
  GRC_PERMISSIONS.CONTRACT_APPROVE,
  GRC_PERMISSIONS.CONTRACT_SIGN,
  GRC_PERMISSIONS.CONTRACT_ARCHIVE
]

describe('合同权限与动作可用性', () => {
  it('没有 grc:read 时整应用拒绝访问', () => {
    expect(resolveViewMode([])).toBe('denied')
    expect(createPermissionSet([]).any()).toBe(false)
    expect(resolveViewMode(FULL)).toBe('full')
    expect(resolveViewMode([GRC_PERMISSIONS.READ, GRC_PERMISSIONS.CONTRACT_WRITE])).toBe('owner')
  })

  it('待审批合同仅审批动作可用，签署动作禁用并给出原因', () => {
    const can = permission => FULL.includes(permission)
    const state = contractActionState({ status: 'PENDING_APPROVAL' }, { can })
    expect(state.approve).toEqual({ visible: true, allowed: true, reason: '' })
    expect(state.sign.visible).toBe(true)
    expect(state.sign.allowed).toBe(false)
    expect(state.sign.reason).toContain('仅待签署合同可签署')
    expect(state.change.allowed).toBe(false)
  })

  it('执行中合同可变更与续签，归档仅在到期或终止后开放', () => {
    const can = permission => FULL.includes(permission)
    const active = contractActionState({ status: 'ACTIVE' }, { can })
    expect(active.change.allowed).toBe(true)
    expect(active.renew.allowed).toBe(true)
    expect(active.archive.allowed).toBe(false)

    const terminated = contractActionState({ status: 'TERMINATED' }, { can })
    expect(terminated.archive.allowed).toBe(true)
    expect(terminated.change.allowed).toBe(false)
  })

  it('无对应权限的动作直接隐藏', () => {
    const can = permission => permission === GRC_PERMISSIONS.READ
    const state = contractActionState({ status: 'PENDING_APPROVAL' }, { can })
    expect(state.approve.visible).toBe(false)
    expect(state.approve.reason).toContain('grc:contract:approve')
    expect(state.sign.visible).toBe(false)
  })

  it('仅草稿或已驳回合同可编辑', () => {
    const can = permission => permission === GRC_PERMISSIONS.CONTRACT_WRITE
    expect(editState({ status: 'DRAFT' }, { can }).allowed).toBe(true)
    expect(editState({ status: 'ACTIVE' }, { can }).allowed).toBe(false)
    expect(editState(null, { can }).allowed).toBe(true)
    expect(editState(null, { can: () => false }).visible).toBe(false)
  })

  it('执行中且 30 天内到期属于即将到期', () => {
    const soon = new Date()
    soon.setDate(soon.getDate() + 5)
    const expireDate = soon.toISOString().slice(0, 10)
    expect(isExpiring({ status: 'ACTIVE', expireDate }, 30)).toBe(true)
    expect(isExpiring({ status: 'DRAFT', expireDate }, 30)).toBe(false)
  })
})
