// 权限校验与动作可用性：入口按权限点隐藏，状态不满足时禁用并给出原因
import {
  CONTRACT_ACTIONS,
  GRC_PERMISSIONS,
  PERSONAS,
  PERSONA_MAP,
  TABS
} from './constants'
import { daysUntil } from './format'

export { GRC_PERMISSIONS }

export function createPermissionSet(permissions = []) {
  const values = Array.isArray(permissions) ? permissions : []
  const set = new Set(values.filter(Boolean))
  return {
    values: [...set],
    has: permission => set.has(permission),
    any: () => [...set].some(item => item.startsWith('grc:'))
  }
}

/**
 * denied：无 grc:read，整个微应用拒绝访问
 * full：同时具备合同写、审批、签署与归档权限（合同管理员）
 * owner / legal / archive / readonly：按权限点组合派生
 */
export function resolveViewMode(permissions = []) {
  const can = createPermissionSet(permissions)
  if (!can.has(GRC_PERMISSIONS.READ)) {
    return 'denied'
  }
  if (
    can.has(GRC_PERMISSIONS.CONTRACT_WRITE) &&
    can.has(GRC_PERMISSIONS.CONTRACT_APPROVE) &&
    can.has(GRC_PERMISSIONS.CONTRACT_SIGN) &&
    can.has(GRC_PERMISSIONS.CONTRACT_ARCHIVE)
  ) {
    return 'full'
  }
  if (can.has(GRC_PERMISSIONS.CONTRACT_APPROVE) || can.has(GRC_PERMISSIONS.CONTRACT_SIGN)) {
    return 'legal'
  }
  if (can.has(GRC_PERMISSIONS.CONTRACT_ARCHIVE)) {
    return 'archive'
  }
  if (can.has(GRC_PERMISSIONS.CONTRACT_WRITE)) {
    return 'owner'
  }
  return 'readonly'
}

export function findPersona(key) {
  return PERSONA_MAP[key] || PERSONAS[0]
}

export function personaByPermissions(permissions = []) {
  const mode = resolveViewMode(permissions)
  if (mode === 'full') {
    return PERSONAS[0]
  }
  if (mode === 'owner') {
    return PERSONAS[1]
  }
  if (mode === 'legal' || mode === 'archive') {
    return PERSONAS[2]
  }
  return PERSONAS[3]
}

export function visibleTabs(permissions = []) {
  const can = createPermissionSet(permissions)
  return TABS.filter(tab => can.has(tab.permission))
}

const ALLOWED = { visible: true, allowed: true, reason: '' }

function denied(reason) {
  return { visible: true, allowed: false, reason }
}

const STATUS_TEXT = {
  DRAFT: '草稿',
  PENDING_APPROVAL: '待审批',
  APPROVED: '待签署',
  ACTIVE: '执行中',
  RENEWED: '已续签',
  EXPIRED: '已到期',
  TERMINATED: '已终止',
  ARCHIVED: '已归档',
  REJECTED: '已驳回'
}

/** 合同在 30 天内到期（仍处于执行中） */
export function isExpiring(contract, windowDays = 30) {
  if (!contract || contract.status !== 'ACTIVE') {
    return false
  }
  const days = daysUntil(contract.expireDate)
  return days !== null && days >= 0 && days <= windowDays
}

export function isEditable(contract) {
  return Boolean(contract) && ['DRAFT', 'REJECTED'].includes(contract.status)
}

/**
 * 单个合同的业务动作可用性。
 * 返回 { submit: {visible, allowed, reason}, ... }；无权限时 visible=false。
 */
export function contractActionState(contract, { can } = {}) {
  const status = contract?.status || 'DRAFT'
  const has = permission => (can ? can(permission) : false)
  const permissionOf = action => CONTRACT_ACTIONS.find(item => item.key === action)?.permission
  const label = STATUS_TEXT[status] || status

  const missing = action => `缺少权限 ${permissionOf(action)}`
  const blocked = reason => denied(reason)

  const result = {}
  CONTRACT_ACTIONS.forEach(action => {
    if (!has(action.permission)) {
      result[action.key] = { visible: false, allowed: false, reason: missing(action.key) }
      return
    }
    if (status === 'ARCHIVED') {
      result[action.key] = blocked('合同已归档，不可再办理业务')
      return
    }
    switch (action.key) {
      case 'submit':
        result[action.key] = ['DRAFT', 'REJECTED'].includes(status)
          ? ALLOWED
          : blocked(`仅草稿或已驳回合同可提交审批，当前为${label}`)
        break
      case 'approve':
        result[action.key] =
          status === 'PENDING_APPROVAL' ? ALLOWED : blocked(`仅待审批合同可审批，当前为${label}`)
        break
      case 'sign':
        result[action.key] =
          status === 'APPROVED' ? ALLOWED : blocked(`仅待签署合同可签署，当前为${label}`)
        break
      case 'change':
        result[action.key] =
          status === 'ACTIVE' ? ALLOWED : blocked(`仅执行中的合同可变更，当前为${label}`)
        break
      case 'renew':
        result[action.key] = ['ACTIVE', 'EXPIRED'].includes(status)
          ? ALLOWED
          : blocked(`仅执行中或已到期合同可续签，当前为${label}`)
        break
      case 'terminate':
        result[action.key] = ['ACTIVE', 'APPROVED'].includes(status)
          ? ALLOWED
          : blocked(`仅执行中或待签署合同可终止，当前为${label}`)
        break
      case 'archive':
        result[action.key] = ['ACTIVE', 'RENEWED', 'EXPIRED', 'TERMINATED'].includes(status)
          ? ALLOWED
          : blocked(`仅执行中、已续签、已到期或已终止合同可归档，当前为${label}`)
        break
      default:
        result[action.key] = ALLOWED
    }
  })
  return result
}

/** 起草/编辑：需合同写权限，且合同处于草稿或已驳回（新建时传 null） */
export function editState(contract, { can } = {}) {
  if (!(can ? can(GRC_PERMISSIONS.CONTRACT_WRITE) : false)) {
    return { visible: false, allowed: false, reason: '缺少权限 grc:contract:write' }
  }
  if (contract && !isEditable(contract)) {
    return denied(`仅草稿或已驳回合同可编辑，当前为${STATUS_TEXT[contract.status] || contract.status}`)
  }
  return ALLOWED
}
