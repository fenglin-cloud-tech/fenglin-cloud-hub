// 权限与控制视图：按 hcm:* 权限点控制按钮，并派生管理员 / 经理 / 员工自助视图
import { PERSONAS } from './constants'

export const HCM_PERMISSIONS = {
  READ: 'hcm:read',
  EMPLOYEE_WRITE: 'hcm:employee:write',
  ORG_WRITE: 'hcm:org:write',
  OFFBOARD: 'hcm:employee:offboard'
}

export function createPermissionSet(permissions = []) {
  const values = Array.isArray(permissions) ? permissions : []
  const set = new Set(values.filter(Boolean))
  return {
    values: [...set],
    has: permission => set.has(permission),
    any: () => [...set].some(item => item.startsWith('hcm:'))
  }
}

/**
 * 视图模式：
 * - admin：同时具备员工与组织写权限（HR 管理员）
 * - manager：仅具备员工写权限（部门经理，简化视图）
 * - self：只读（员工自助，仅本人信息 + 通讯录）
 * - denied：无任何 hcm:* 权限
 */
export function resolveViewMode(permissions = []) {
  const can = createPermissionSet(permissions)
  if (!can.any()) {
    return 'denied'
  }
  if (can.has(HCM_PERMISSIONS.ORG_WRITE) && can.has(HCM_PERMISSIONS.EMPLOYEE_WRITE)) {
    return 'admin'
  }
  if (can.has(HCM_PERMISSIONS.EMPLOYEE_WRITE)) {
    return 'manager'
  }
  return 'self'
}

export function findPersona(key) {
  return PERSONAS.find(item => item.key === key) || PERSONAS[0]
}

export function personaByPermissions(permissions = []) {
  const mode = resolveViewMode(permissions)
  if (mode === 'admin') {
    return PERSONAS[0]
  }
  if (mode === 'manager') {
    return PERSONAS[1]
  }
  return PERSONAS[2]
}
