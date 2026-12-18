// 权限与控制视图：按 mom:bom:* / mom:plan:* 收缩入口与动作
// 支持三种授权写法：精确权限点、域通配（mom:bom:*）、全局通配（mom:* / *）
import { MODULES, MOM_PERMISSIONS, PERMISSION_LABELS } from './constants'

export { MOM_PERMISSIONS }

/** 真实登录态反查最接近的演示视角，仅用于展示说明，不参与鉴权 */
export function personaByPermissions(permissions = []) {
  const values = new Set(permissions)
  const score = required => required.filter(item => values.has(item)).length
  if (score(Object.values(MOM_PERMISSIONS)) === 6) {
    return 'manager'
  }
  if (values.has(MOM_PERMISSIONS.BOM_RELEASE) && values.has(MOM_PERMISSIONS.PLAN_RUN)) {
    return 'manager'
  }
  if (values.has(MOM_PERMISSIONS.BOM_RELEASE)) {
    return 'engineer'
  }
  if (values.has(MOM_PERMISSIONS.PLAN_RUN)) {
    return 'planner'
  }
  if (values.has(MOM_PERMISSIONS.BOM_READ) || values.has(MOM_PERMISSIONS.PLAN_READ)) {
    return 'viewer'
  }
  return 'denied'
}

/**
 * 权限集合：
 * - has(permission)：精确命中，或命中域通配 mom:<domain>:*，或命中 mom:* / *
 * - readCount：已授权的顶层页签数量
 */
export function createPermissionSet(permissions = []) {
  const values = Array.isArray(permissions) ? permissions.filter(Boolean) : []
  const set = new Set(values)
  const wildcards = new Set(
    values
      .filter(item => item === '*' || String(item).endsWith(':*'))
      .map(item => String(item).replace(/\*$/, ''))
  )

  function granted(permission) {
    if (!permission) {
      return false
    }
    if (set.has(permission)) {
      return true
    }
    const parts = String(permission).split(':')
    // mom:plan:run → 依次回退 mom:plan: / mom: / 全量通配
    for (let index = parts.length - 1; index > 0; index -= 1) {
      if (wildcards.has(`${parts.slice(0, index).join(':')}:`)) {
        return true
      }
    }
    return wildcards.has('')
  }

  return {
    values: [...set],
    has: granted,
    any: () => values.some(item => String(item).startsWith('mom:') || item === '*'),
    readCount: () => MODULES.filter(module => granted(module.permission)).length
  }
}

/** denied：无任何 mom:* 权限；其余按读写组合派生 */
export function resolveViewMode(permissions = []) {
  const can = createPermissionSet(permissions)
  if (!can.any()) {
    return 'denied'
  }
  const writes = can.values.some(item => /:(write|release|run)$/.test(item) || item.endsWith(':*') || item === '*')
  if (can.readCount() === MODULES.length && writes) {
    return 'full'
  }
  if (writes) {
    return 'operator'
  }
  return 'readonly'
}

/**
 * 通用动作可用性：
 * - 缺少权限点：visible=false（入口不渲染，配合权限说明条告知原因）
 * - 状态不满足：visible=true, allowed=false（按钮禁用并展示原因）
 */
export function actionState({
  can,
  permission,
  allowed = true,
  missingReason = '',
  denyReason = ''
} = {}) {
  const granted = typeof can === 'function' ? can(permission) : true
  if (!granted) {
    return { visible: false, allowed: false, reason: missingReason || `缺少权限 ${permission}` }
  }
  if (!allowed) {
    return { visible: true, allowed: false, reason: denyReason }
  }
  return { visible: true, allowed: true, reason: '' }
}

function hasOf(permissionSet, can) {
  return permission => (permissionSet ? permissionSet.has(permission) : Boolean(can?.(permission)))
}

/** BOM 动作：发布版本、发起 ECN */
export function bomActionStates(bom, { permissionSet } = {}) {
  const has = hasOf(permissionSet)
  const status = bom?.status || 'DRAFT'
  return {
    release: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_RELEASE,
      allowed: status === 'DRAFT',
      missingReason: '缺少版本发布权限 mom:bom:release',
      denyReason: status === 'RELEASED' ? '当前版本已发布生效' : '已停用 BOM 不可发布'
    }),
    ecn: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_WRITE,
      allowed: status !== 'INACTIVE',
      missingReason: '缺少 BOM 维护权限 mom:bom:write',
      denyReason: '已停用 BOM 不可发起变更'
    })
  }
}

/** ECN 动作：发起、审批、驳回 */
export function ecnActionStates(ecn, { permissionSet } = {}) {
  const has = hasOf(permissionSet)
  const status = ecn?.status || 'DRAFT'
  return {
    create: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_WRITE,
      missingReason: '缺少 BOM 维护权限 mom:bom:write'
    }),
    submit: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_WRITE,
      allowed: status === 'DRAFT',
      missingReason: '缺少 BOM 维护权限 mom:bom:write',
      denyReason: '仅草稿 ECN 可提交审批'
    }),
    approve: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_RELEASE,
      allowed: status === 'PENDING',
      missingReason: '缺少 ECN 审批权限 mom:bom:release',
      denyReason: '仅待审批 ECN 可执行审批'
    }),
    reject: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_RELEASE,
      allowed: status === 'PENDING',
      missingReason: '缺少 ECN 审批权限 mom:bom:release',
      denyReason: '仅待审批 ECN 可驳回'
    }),
    apply: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_RELEASE,
      allowed: status === 'APPROVED',
      missingReason: '缺少 ECN 生效权限 mom:bom:release',
      denyReason: '仅审批通过的 ECN 可生效'
    })
  }
}

/** 工艺路线动作：编辑工序参数、发布路线 */
export function routingActionStates(route, { permissionSet } = {}) {
  const has = hasOf(permissionSet)
  const status = route?.status || 'DRAFT'
  return {
    edit: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_WRITE,
      allowed: status === 'DRAFT',
      missingReason: '缺少工艺维护权限 mom:bom:write',
      denyReason: '只有草稿工艺路线可以修改（已发布版本请先新建草稿版本）'
    }),
    release: actionState({
      can: has,
      permission: MOM_PERMISSIONS.BOM_RELEASE,
      allowed: status === 'DRAFT',
      missingReason: '缺少版本发布权限 mom:bom:release',
      denyReason: '当前工艺路线已发布或已停用'
    })
  }
}

/** MPS 动作：新建、编辑、确认 */
export function mpsActionStates(row, { permissionSet } = {}) {
  const has = hasOf(permissionSet)
  const status = row?.status || 'DRAFT'
  return {
    create: actionState({
      can: has,
      permission: MOM_PERMISSIONS.PLAN_WRITE,
      missingReason: '缺少主计划维护权限 mom:plan:write'
    }),
    edit: actionState({
      can: has,
      permission: MOM_PERMISSIONS.PLAN_WRITE,
      allowed: status !== 'CLOSED',
      missingReason: '缺少主计划维护权限 mom:plan:write',
      denyReason: '已关闭计划不可编辑'
    }),
    confirm: actionState({
      can: has,
      permission: MOM_PERMISSIONS.PLAN_WRITE,
      allowed: status === 'DRAFT',
      missingReason: '缺少主计划维护权限 mom:plan:write',
      denyReason: '仅草稿计划可确认'
    })
  }
}

/** MRP / APS 动作：需要运行权限 */
export function runActionState({ permissionSet, permission, label }) {
  const has = hasOf(permissionSet)
  return actionState({
    can: has,
    permission,
    missingReason: `缺少${label}权限 ${permission}`
  })
}

/** 工单动作：下达 */
export function workOrderActionStates(order, { permissionSet } = {}) {
  const has = hasOf(permissionSet)
  const status = order?.status || 'PLANNED'
  return {
    release: actionState({
      can: has,
      permission: MOM_PERMISSIONS.PLAN_WRITE,
      allowed: status === 'PLANNED',
      missingReason: '缺少工单下达权限 mom:plan:write',
      denyReason: status === 'DONE' ? '已完工工单无需下达' : '该工单已下达'
    })
  }
}

/** 权限说明条：列出当前角色缺失的可写权限，解释入口为何隐藏/禁用 */
export function missingPermissionNotes(permissionSet, permissions = []) {
  const has = hasOf(permissionSet)
  return permissions
    .filter(item => !has(item))
    .map(item => ({
      permission: item,
      label: PERMISSION_LABELS[item] || item
    }))
}
