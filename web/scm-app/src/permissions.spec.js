import { describe, expect, it } from 'vitest'
import {
  actionState,
  createPermissionSet,
  missingPermissionNotes,
  purchaseActionStates,
  resolveViewMode,
  supplierActionStates
} from './permissions'
import { SCM_PERMISSIONS } from './constants'

const ALL = Object.values(SCM_PERMISSIONS)

describe('供应链权限视图', () => {
  it('没有任何 scm:* 权限时返回 denied', () => {
    expect(resolveViewMode([])).toBe('denied')
    expect(resolveViewMode(['fin:read'])).toBe('denied')
  })

  it('仅读权限返回 readonly，含写权限返回 operator，全量返回 full', () => {
    expect(resolveViewMode([
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.PURCHASE_READ,
      SCM_PERMISSIONS.INVENTORY_READ
    ])).toBe('readonly')
    expect(resolveViewMode([
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.SUPPLIER_WRITE
    ])).toBe('operator')
    expect(resolveViewMode(ALL)).toBe('full')
  })

  it('缺少权限点时动作隐藏并给出权限点原因', () => {
    const can = createPermissionSet([SCM_PERMISSIONS.SUPPLIER_READ])
    const state = actionState({
      can: permission => can.has(permission),
      permission: SCM_PERMISSIONS.SUPPLIER_WRITE,
      allowed: true,
      missingReason: '缺少供应商维护权限 scm:supplier:write'
    })
    expect(state.visible).toBe(false)
    expect(state.allowed).toBe(false)
    expect(state.reason).toContain('scm:supplier:write')
  })

  it('状态不满足时动作保留但禁用并说明原因', () => {
    const permissionSet = createPermissionSet([SCM_PERMISSIONS.SUPPLIER_REVIEW])
    const states = supplierActionStates({ status: 'ACTIVE' }, { permissionSet })
    expect(states.review.visible).toBe(true)
    expect(states.review.allowed).toBe(false)
    expect(states.review.reason).toContain('仅待准入审核')
    const pending = supplierActionStates({ status: 'PENDING_REVIEW' }, { permissionSet })
    expect(pending.review.allowed).toBe(true)
  })

  it('冻结、解冻、黑名单按供应商状态与权限联动', () => {
    const blockSet = createPermissionSet([SCM_PERMISSIONS.SUPPLIER_BLOCK])
    expect(supplierActionStates({ status: 'FROZEN' }, { permissionSet: blockSet }).unfreeze.allowed).toBe(true)
    expect(supplierActionStates({ status: 'BLACKLIST' }, { permissionSet: blockSet }).blacklist.allowed).toBe(false)
    const viewerSet = createPermissionSet([SCM_PERMISSIONS.SUPPLIER_READ])
    expect(supplierActionStates({ status: 'ACTIVE' }, { permissionSet: viewerSet }).freeze.visible).toBe(false)
  })

  it('采购收货与退货动作受状态和已收数量约束', () => {
    const permissionSet = createPermissionSet(ALL)
    const approved = purchaseActionStates({ status: 'APPROVED', receivedQuantity: 0 }, { permissionSet, kind: 'order' })
    expect(approved.receive.allowed).toBe(true)
    expect(approved.returnGoods.allowed).toBe(false)
    expect(approved.returnGoods.reason).toContain('已收货数量')
    const received = purchaseActionStates({ status: 'RECEIVED', receivedQuantity: 12 }, { permissionSet, kind: 'order' })
    expect(received.returnGoods.allowed).toBe(true)
    expect(purchaseActionStates({ status: 'APPROVED' }, {
      permissionSet: createPermissionSet([SCM_PERMISSIONS.PURCHASE_READ])
    }).receive.visible).toBe(false)
  })

  it('缺失权限说明条只列出缺少的权限点', () => {
    const permissionSet = createPermissionSet([SCM_PERMISSIONS.SUPPLIER_READ])
    const notes = missingPermissionNotes(permissionSet, [
      SCM_PERMISSIONS.SUPPLIER_READ,
      SCM_PERMISSIONS.SUPPLIER_WRITE,
      SCM_PERMISSIONS.PURCHASE_WRITE
    ])
    expect(notes).toHaveLength(2)
    expect(notes.map(item => item.permission)).toContain('scm:supplier:write')
  })
})
