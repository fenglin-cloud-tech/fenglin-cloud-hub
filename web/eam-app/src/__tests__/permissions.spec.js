import { describe, expect, it } from 'vitest'
import {
  assetActionState,
  createPermissionSet,
  depreciationRunState,
  inventoryWriteState,
  resolveViewMode
} from '../permissions'

const ALL = [
  'eam:read',
  'eam:asset:write',
  'eam:asset:dispose',
  'eam:depreciation:run',
  'eam:inventory:write'
]

function canWith(permissions) {
  const set = createPermissionSet(permissions)
  return permission => set.has(permission)
}

describe('固定资产权限模型', () => {
  it('按权限点组合派生视图模式', () => {
    expect(resolveViewMode([])).toBe('denied')
    expect(resolveViewMode(['workbench:read'])).toBe('denied')
    expect(resolveViewMode(ALL)).toBe('full')
    expect(resolveViewMode(['eam:read', 'eam:asset:write'])).toBe('writer')
    expect(resolveViewMode(['eam:read', 'eam:asset:dispose'])).toBe('disposer')
    expect(resolveViewMode(['eam:read', 'eam:depreciation:run'])).toBe('depreciation')
    expect(resolveViewMode(['eam:read'])).toBe('readonly')
  })

  it('缺少 eam:read 时权限集不通过', () => {
    const set = createPermissionSet(['eam:asset:write'])
    expect(set.has('eam:asset:write')).toBe(true)
    expect(set.any()).toBe(true)
    expect(createPermissionSet(['hcm:read']).any()).toBe(false)
  })

  it('闲置资产可领用、不可退库，报废需要处置权限', () => {
    const idle = { status: 'IDLE' }
    const state = assetActionState(idle, { can: canWith(ALL) })
    expect(state.requisition.allowed).toBe(true)
    expect(state.return.allowed).toBe(false)
    expect(state.return.reason).toContain('仅使用中的资产可退库')
    expect(state.scrap.allowed).toBe(true)
    expect(state['return-borrow'].allowed).toBe(false)
  })

  it('借出资产仅可归还，维修与调拨被禁用', () => {
    const borrowed = { status: 'BORROWED' }
    const state = assetActionState(borrowed, { can: canWith(ALL) })
    expect(state['return-borrow'].allowed).toBe(true)
    expect(state.transfer.allowed).toBe(false)
    expect(state.repair.allowed).toBe(false)
    expect(state.borrow.allowed).toBe(false)
  })

  it('缺少写权限时动作入口隐藏，仅处置权限可看到报废', () => {
    const readerState = assetActionState({ status: 'IN_USE' }, { can: canWith(['eam:read']) })
    expect(readerState.requisition.visible).toBe(false)
    expect(readerState.scrap.visible).toBe(false)

    const disposer = assetActionState({ status: 'IN_USE' }, { can: canWith(['eam:read', 'eam:asset:dispose']) })
    expect(disposer.requisition.visible).toBe(false)
    expect(disposer.scrap.visible).toBe(true)
    expect(disposer.scrap.allowed).toBe(true)
  })

  it('已报废资产全部动作不可用', () => {
    const state = assetActionState({ status: 'SCRAPPED' }, { can: canWith(ALL) })
    Object.values(state).forEach(item => {
      expect(item.allowed).toBe(false)
      expect(item.reason).toContain('已报废')
    })
  })

  it('折旧计提受权限与已计提状态约束', () => {
    expect(depreciationRunState({ can: canWith(['eam:read']) }).visible).toBe(false)
    expect(depreciationRunState({ can: canWith(ALL), alreadyRun: true }).allowed).toBe(false)
    expect(depreciationRunState({ can: canWith(ALL), periodStatus: 'CLOSED' }).allowed).toBe(false)
    expect(depreciationRunState({ can: canWith(ALL) }).allowed).toBe(true)
  })

  it('盘点写入受权限与计划状态约束', () => {
    expect(inventoryWriteState({ can: canWith(['eam:read']) }).visible).toBe(false)
    expect(inventoryWriteState({ can: canWith(ALL), planStatus: 'COMPLETED' }).allowed).toBe(false)
    expect(inventoryWriteState({ can: canWith(ALL), planStatus: 'IN_PROGRESS' }).allowed).toBe(true)
  })
})
