import { describe, expect, it } from 'vitest'
import {
  bomActionStates,
  createPermissionSet,
  ecnActionStates,
  missingPermissionNotes,
  mpsActionStates,
  resolveViewMode,
  routingActionStates,
  workOrderActionStates
} from './permissions'
import { MOM_PERMISSIONS } from './constants'

describe('制造域权限与控制视图', () => {
  it('精确权限点与域通配均可命中', () => {
    const bomOnly = createPermissionSet(['mom:bom:*'])
    expect(bomOnly.has(MOM_PERMISSIONS.BOM_READ)).toBe(true)
    expect(bomOnly.has(MOM_PERMISSIONS.BOM_WRITE)).toBe(true)
    expect(bomOnly.has(MOM_PERMISSIONS.BOM_RELEASE)).toBe(true)
    expect(bomOnly.has(MOM_PERMISSIONS.PLAN_READ)).toBe(false)

    const planOnly = createPermissionSet(['mom:plan:read'])
    expect(planOnly.has(MOM_PERMISSIONS.PLAN_READ)).toBe(true)
    expect(planOnly.has(MOM_PERMISSIONS.PLAN_WRITE)).toBe(false)

    const all = createPermissionSet(['mom:*'])
    expect(all.has(MOM_PERMISSIONS.PLAN_RUN)).toBe(true)
    expect(all.readCount()).toBe(2)
  })

  it('按读写组合派生视图模式，无 mom 权限为 denied', () => {
    expect(resolveViewMode([])).toBe('denied')
    expect(resolveViewMode(['mom:plan:read'])).toBe('readonly')
    expect(resolveViewMode(['mom:bom:read', 'mom:bom:write'])).toBe('operator')
    expect(resolveViewMode([
      'mom:bom:read',
      'mom:bom:write',
      'mom:bom:release',
      'mom:plan:read',
      'mom:plan:write',
      'mom:plan:run'
    ])).toBe('full')
  })

  it('BOM 发布仅草稿可用，已发布版本禁用并给出原因', () => {
    const permissionSet = createPermissionSet(['mom:bom:read', 'mom:bom:release'])
    const draft = bomActionStates({ status: 'DRAFT' }, { permissionSet })
    expect(draft.release.visible).toBe(true)
    expect(draft.release.allowed).toBe(true)

    const released = bomActionStates({ status: 'RELEASED' }, { permissionSet })
    expect(released.release.allowed).toBe(false)
    expect(released.release.reason).toContain('已发布')

    const readonly = bomActionStates({ status: 'DRAFT' }, { permissionSet: createPermissionSet(['mom:bom:read']) })
    expect(readonly.release.visible).toBe(false)
    expect(readonly.release.reason).toContain('mom:bom:release')
  })

  it('ECN 审批仅待审批状态可用，发起与提交需要写权限', () => {
    const permissionSet = createPermissionSet(['mom:bom:read', 'mom:bom:write', 'mom:bom:release'])
    const pending = ecnActionStates({ status: 'PENDING' }, { permissionSet })
    expect(pending.approve.allowed).toBe(true)
    expect(pending.reject.allowed).toBe(true)

    const approved = ecnActionStates({ status: 'APPROVED' }, { permissionSet })
    expect(approved.approve.allowed).toBe(false)

    const readonly = ecnActionStates({ status: 'PENDING' }, { permissionSet: createPermissionSet(['mom:bom:read']) })
    expect(readonly.approve.visible).toBe(false)
    expect(readonly.submit.visible).toBe(false)
  })

  it('工艺路线编辑与发布、MPS 编辑、工单下达按权限与状态收缩', () => {
    const permissionSet = createPermissionSet(['mom:bom:*', 'mom:plan:*'])
    const route = routingActionStates({ status: 'DRAFT' }, { permissionSet })
    expect(route.edit.allowed).toBe(true)
    expect(route.release.allowed).toBe(true)

    expect(mpsActionStates({ status: 'DRAFT' }, { permissionSet }).confirm.allowed).toBe(true)
    expect(mpsActionStates({ status: 'CLOSED' }, { permissionSet }).edit.allowed).toBe(false)

    expect(workOrderActionStates({ status: 'PLANNED' }, { permissionSet }).release.allowed).toBe(true)
    expect(workOrderActionStates({ status: 'RELEASED' }, { permissionSet }).release.allowed).toBe(false)
  })

  it('权限说明条列出缺失权限的中文说明', () => {
    const notes = missingPermissionNotes(createPermissionSet(['mom:bom:read']), [
      MOM_PERMISSIONS.BOM_WRITE,
      MOM_PERMISSIONS.PLAN_RUN
    ])
    expect(notes).toHaveLength(2)
    expect(notes[0].label).toContain('维护 BOM')
    expect(notes[1].permission).toBe('mom:plan:run')
  })
})
