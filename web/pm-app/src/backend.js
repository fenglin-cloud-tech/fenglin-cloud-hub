// 真实接口适配层：/api/pm/** 响应 → 微应用视图模型
// 契约文件 ecosystem/contracts/openapi/pm.yaml 由后端产出；未就绪前按 REST 约定实现，
// 所有字段差异（camelCase / snake_case、金额单位、嵌套结构）只在此文件消化，组件层不感知。

function pick(source, keys, fallback = undefined) {
  for (const key of keys) {
    if (source && source[key] !== undefined && source[key] !== null) {
      return source[key]
    }
  }
  return fallback
}

function num(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

/** 进度 / 比例兼容 0-1 小数与 0-100 整数 */
function ratioOf(value) {
  const number = num(value)
  if (!number) {
    return 0
  }
  return number > 1 ? number / 100 : number
}

function text(value) {
  return value === undefined || value === null ? '' : String(value)
}

function listOf(payload, keys = ['items', 'records', 'list', 'content', 'data']) {
  if (Array.isArray(payload)) {
    return payload
  }
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) {
      return payload[key]
    }
  }
  return []
}

function mapEnum(table, value, fallback = '') {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  return table[String(value).toUpperCase()] || String(value)
}

// ---------------------------------------------------------------- 枚举映射
const PROJECT_STATUS_TO_VIEW = {
  DRAFT: 'DRAFT',
  INITIATION: 'DRAFT',
  PENDING: 'PENDING_APPROVAL',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  SUBMITTED: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  ACTIVE: 'ACTIVE',
  EXECUTING: 'ACTIVE',
  IN_PROGRESS: 'ACTIVE',
  ON_HOLD: 'ON_HOLD',
  SUSPENDED: 'ON_HOLD',
  REJECTED: 'REJECTED',
  CLOSED: 'CLOSED',
  COMPLETED: 'CLOSED'
}

const TASK_STATUS_TO_VIEW = {
  TODO: 'TODO',
  OPEN: 'TODO',
  NEW: 'TODO',
  DOING: 'DOING',
  IN_PROGRESS: 'DOING',
  PROCESSING: 'DOING',
  REVIEW: 'REVIEW',
  TESTING: 'REVIEW',
  UAT: 'REVIEW',
  DONE: 'DONE',
  COMPLETED: 'DONE'
}

const COST_TYPE_TO_VIEW = {
  LABOR: 'LABOR',
  MANPOWER: 'LABOR',
  EXPENSE: 'EXPENSE',
  EXPENSE_COST: 'EXPENSE',
  PROCUREMENT: 'PROCUREMENT',
  PURCHASE: 'PROCUREMENT'
}

const REVENUE_METHOD_TO_VIEW = {
  MILESTONE: 'MILESTONE',
  PERCENTAGE: 'PERCENTAGE',
  PERCENT_OF_COMPLETION: 'PERCENTAGE',
  COMPLETION: 'PERCENTAGE'
}

function mapItems(payload, mapper) {
  return listOf(payload).map(mapper)
}

// ---------------------------------------------------------------- 项目
export function toProject(payload = {}) {
  const raw = payload.project || payload
  const budget = payload.budget || raw.budget || {}
  const approval = raw.approval || {}
  const deliverables = pick(raw, ['deliverables', 'deliverableList'], [])
  const members = pick(raw, ['members', 'team', 'memberships'], [])
  const budgetTotal = num(pick(raw, ['budgetTotal', 'budget_total', 'budgetAmount', 'budget_amount'],
    num(budget.labor) + num(budget.expense) + num(budget.procurement) + num(budget.contingency)))
  return {
    id: text(pick(raw, ['id', 'projectId', 'project_id'])),
    no: text(pick(raw, ['no', 'code', 'projectNo', 'project_no'])),
    code: text(pick(raw, ['code', 'projectCode', 'project_code'])),
    name: text(pick(raw, ['name', 'projectName', 'project_name'])),
    type: pick(raw, ['type', 'projectType', 'project_type'], 'IMPLEMENTATION'),
    customer: text(pick(raw, ['customer', 'customerName', 'customer_name', 'clientName', 'client_name'])),
    manager: text(pick(raw, ['manager', 'managerName', 'manager_name', 'ownerName', 'owner_name'])),
    department: text(pick(raw, ['department', 'deptName', 'dept_name'])),
    status: mapEnum(PROJECT_STATUS_TO_VIEW, pick(raw, ['status'], 'DRAFT'), 'DRAFT'),
    priority: pick(raw, ['priority'], 'MEDIUM'),
    health: pick(raw, ['health', 'healthStatus', 'health_status'], 'GREEN'),
    startDate: pick(raw, ['startDate', 'start_date', 'plannedStartDate', 'planned_start_date'], ''),
    endDate: pick(raw, ['endDate', 'end_date', 'plannedEndDate', 'planned_end_date'], ''),
    progress: Math.round(ratioOf(pick(raw, ['progress', 'progressRate', 'progress_rate'], 0)) * 100),
    contractAmount: num(pick(raw, ['contractAmount', 'contract_amount', 'amount'], 0)),
    budgetAmount: budgetTotal,
    description: text(pick(raw, ['description', 'remark'])),
    objective: text(pick(raw, ['objective', 'goal'])),
    scope: text(pick(raw, ['scope', 'scopeDescription', 'scope_description'])),
    deliverables: deliverables.map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean),
    acceptance: text(pick(raw, ['acceptance', 'acceptanceCriteria', 'acceptance_criteria'])),
    members: members.map(item => ({
      name: text(pick(item, ['name', 'memberName', 'member_name', 'userName', 'user_name'])),
      role: text(pick(item, ['role', 'roleName', 'role_name'])),
      allocation: ratioOf(pick(item, ['allocation', 'allocationRate', 'allocation_rate'], 1))
    })),
    approver: text(pick(raw, ['approver', 'approverName', 'approver_name'])),
    approval: {
      at: pick(approval, ['at', 'approvedAt', 'approved_at'], ''),
      comment: text(pick(approval, ['comment', 'opinion']))
    },
    tags: (pick(raw, ['tags'], []) || []).map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean),
    taskCount: num(pick(raw, ['taskCount', 'task_count'], 0)),
    doneTaskCount: num(pick(raw, ['doneTaskCount', 'done_task_count'], 0)),
    openIssueCount: num(pick(raw, ['openIssueCount', 'open_issue_count'], 0)),
    highRiskCount: num(pick(raw, ['highRiskCount', 'high_risk_count'], 0)),
    costTotal: num(pick(raw, ['costTotal', 'cost_total'], 0)),
    budgetTotal,
    budgetConsumed: ratioOf(pick(raw, ['budgetConsumed', 'budget_consumed',
      'budgetUsageRate', 'budget_usage_rate'], 0)),
    recognizedRevenue: num(pick(raw, ['recognizedRevenue', 'recognized_revenue'], 0)),
    grossProfit: num(pick(raw, ['grossProfit', 'gross_profit'], 0)),
    grossMargin: ratioOf(pick(raw, ['grossMargin', 'gross_margin'], 0)),
    createdAt: pick(raw, ['createdAt', 'created_at'], ''),
    updatedAt: pick(raw, ['updatedAt', 'updated_at'], ''),
    tasks: (raw.tasks || []).map(toTask),
    milestones: (raw.milestones || []).map(toMilestone),
    baselines: (raw.baselines || []).map(toBaseline),
    resources: (raw.resources || []).map(toResource),
    budget: toBudget(raw.budget || {})
  }
}

export function toProjectPage(payload = {}) {
  const items = mapItems(payload, toProject)
  const summary = payload.summary || {}
  return {
    items,
    total: num(pick(payload, ['total', 'totalElements', 'total_elements'], items.length)),
    page: num(pick(payload, ['page', 'pageNo', 'number'], 1)) || 1,
    size: num(pick(payload, ['size', 'pageSize', 'page_size'], items.length)) || items.length,
    summary: {
      total: num(summary.total),
      active: num(summary.active),
      pendingApproval: num(pick(summary, ['pendingApproval', 'pending_approval'], 0)),
      atRisk: num(pick(summary, ['atRisk', 'at_risk'], 0)),
      contractAmount: num(pick(summary, ['contractAmount', 'contract_amount'], 0)),
      budgetAmount: num(pick(summary, ['budgetAmount', 'budget_amount'], 0)),
      avgProgress: Math.round(ratioOf(pick(summary, ['avgProgress', 'avg_progress'], 0)) * 100)
    }
  }
}

// ---------------------------------------------------------------- 任务 / 里程碑 / 基线 / 资源 / 预算
export function toTask(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'taskId', 'task_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    parentId: text(pick(payload, ['parentId', 'parent_id'])),
    wbs: text(pick(payload, ['wbs', 'wbsCode', 'wbs_code'])),
    name: text(pick(payload, ['name', 'taskName', 'task_name', 'title'])),
    owner: text(pick(payload, ['owner', 'ownerName', 'owner_name', 'assignee'])),
    status: mapEnum(TASK_STATUS_TO_VIEW, pick(payload, ['status'], 'TODO'), 'TODO'),
    priority: pick(payload, ['priority'], 'MEDIUM'),
    startDate: pick(payload, ['startDate', 'start_date', 'planStartDate', 'plan_start_date'], ''),
    endDate: pick(payload, ['endDate', 'end_date', 'planEndDate', 'plan_end_date'], ''),
    progress: Math.round(ratioOf(pick(payload, ['progress', 'progressRate', 'progress_rate'], 0)) * 100),
    estimateHours: num(pick(payload, ['estimateHours', 'estimate_hours', 'plannedHours', 'planned_hours'], 0)),
    actualHours: num(pick(payload, ['actualHours', 'actual_hours'], 0)),
    milestoneId: text(pick(payload, ['milestoneId', 'milestone_id'])),
    milestoneName: text(pick(payload, ['milestoneName', 'milestone_name'])),
    dependsOn: pick(payload, ['dependsOn', 'depends_on', 'predecessorIds', 'predecessor_ids'], []) || [],
    dependsOnText: text(pick(payload, ['dependsOnText', 'depends_on_text'])),
    projectName: text(pick(payload, ['projectName', 'project_name']))
  }
}

export function toMilestone(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'milestoneId', 'milestone_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    name: text(pick(payload, ['name', 'milestoneName', 'milestone_name'])),
    dueDate: pick(payload, ['dueDate', 'due_date', 'plannedDate', 'planned_date'], ''),
    status: pick(payload, ['status'], 'PENDING'),
    weight: num(pick(payload, ['weight'], 0)),
    amount: num(pick(payload, ['amount'], 0)),
    owner: text(pick(payload, ['owner', 'ownerName', 'owner_name']))
  }
}

export function toBaseline(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'baselineId', 'baseline_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    version: text(pick(payload, ['version', 'baselineVersion', 'baseline_version'])),
    name: text(pick(payload, ['name', 'baselineName', 'baseline_name'])),
    status: pick(payload, ['status'], 'CURRENT'),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    createdBy: text(pick(payload, ['createdBy', 'created_by', 'creator'])),
    startDate: pick(payload, ['startDate', 'start_date'], ''),
    endDate: pick(payload, ['endDate', 'end_date'], ''),
    budget: num(pick(payload, ['budget', 'budgetAmount', 'budget_amount'], 0)),
    scope: text(pick(payload, ['scope', 'description'])),
    changeCount: num(pick(payload, ['changeCount', 'change_count'], 0))
  }
}

export function toResource(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'resourceId', 'resource_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    role: text(pick(payload, ['role', 'roleName', 'role_name'])),
    name: text(pick(payload, ['name', 'memberName', 'member_name', 'userName', 'user_name'])),
    headcount: num(pick(payload, ['headcount'], 1)),
    allocation: ratioOf(pick(payload, ['allocation', 'allocationRate', 'allocation_rate'], 1)),
    startDate: pick(payload, ['startDate', 'start_date'], ''),
    endDate: pick(payload, ['endDate', 'end_date'], ''),
    monthlyRate: num(pick(payload, ['monthlyRate', 'monthly_rate', 'rate'], 0)),
    cost: num(pick(payload, ['cost', 'costAmount', 'cost_amount'], 0))
  }
}

export function toBudget(payload = {}) {
  return {
    labor: num(pick(payload, ['labor', 'laborBudget', 'labor_budget'], 0)),
    expense: num(pick(payload, ['expense', 'expenseBudget', 'expense_budget'], 0)),
    procurement: num(pick(payload, ['procurement', 'procurementBudget', 'procurement_budget'], 0)),
    contingency: num(pick(payload, ['contingency', 'contingencyBudget', 'contingency_budget'], 0))
  }
}

export function toCharter(payload = {}) {
  const project = payload.project || {}
  const deliverables = pick(payload, ['deliverables'], project.deliverables || [])
  return {
    projectId: text(pick(payload, ['projectId', 'project_id'], project.id)),
    objective: text(pick(payload, ['objective'], project.objective)),
    scope: text(pick(payload, ['scope'], project.scope)),
    deliverables: (deliverables || []).map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean),
    acceptance: text(pick(payload, ['acceptance'], project.acceptance)),
    customer: text(pick(payload, ['customer'], project.customer)),
    manager: text(pick(payload, ['manager'], project.manager)),
    members: (pick(payload, ['members'], project.members || []) || []).map(item => ({
      name: text(pick(item, ['name', 'userName', 'user_name'])),
      role: text(pick(item, ['role', 'roleName', 'role_name'])),
      allocation: ratioOf(pick(item, ['allocation', 'allocationRate', 'allocation_rate'], 1))
    })),
    updatedAt: pick(payload, ['updatedAt', 'updated_at'], project.updatedAt || '')
  }
}

// ---------------------------------------------------------------- 工时
export function toTimesheet(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'timesheetId', 'timesheet_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    taskId: text(pick(payload, ['taskId', 'task_id'])),
    taskName: text(pick(payload, ['taskName', 'task_name'])),
    user: text(pick(payload, ['user', 'userName', 'user_name', 'employeeName', 'employee_name'])),
    date: pick(payload, ['date', 'workDate', 'work_date'], ''),
    hours: num(pick(payload, ['hours', 'workHours', 'work_hours'], 0)),
    workType: pick(payload, ['workType', 'work_type'], 'NORMAL'),
    note: text(pick(payload, ['note', 'remark', 'description'])),
    status: pick(payload, ['status'], 'DRAFT'),
    approver: text(pick(payload, ['approver', 'approverName', 'approver_name'])),
    approvedAt: pick(payload, ['approvedAt', 'approved_at'], ''),
    submittedAt: pick(payload, ['submittedAt', 'submitted_at'], ''),
    approveComment: text(pick(payload, ['approveComment', 'approve_comment', 'comment']))
  }
}

// ---------------------------------------------------------------- 问题 / 变更
export function toIssue(payload = {}) {
  const type = String(pick(payload, ['type'], 'ISSUE')).toUpperCase()
  return {
    id: text(pick(payload, ['id', 'issueId', 'issue_id', 'riskId', 'risk_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    no: text(pick(payload, ['no', 'code', 'issueNo', 'issue_no'])),
    type: type === 'RISK' ? 'RISK' : 'ISSUE',
    title: text(pick(payload, ['title', 'name', 'subject'])),
    level: pick(payload, ['level', 'severity', 'riskLevel', 'risk_level'], 'MEDIUM'),
    status: pick(payload, ['status'], 'OPEN'),
    owner: text(pick(payload, ['owner', 'ownerName', 'owner_name'])),
    raisedAt: pick(payload, ['raisedAt', 'raised_at', 'createdAt', 'created_at'], ''),
    dueDate: pick(payload, ['dueDate', 'due_date', 'targetDate', 'target_date'], ''),
    impact: text(pick(payload, ['impact', 'impactDescription', 'impact_description'])),
    action: text(pick(payload, ['action', 'mitigation', 'responsePlan', 'response_plan']))
  }
}

export function toChange(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'changeId', 'change_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    no: text(pick(payload, ['no', 'code', 'changeNo', 'change_no'])),
    title: text(pick(payload, ['title', 'name', 'subject'])),
    reason: text(pick(payload, ['reason', 'description'])),
    scopeImpact: text(pick(payload, ['scopeImpact', 'scope_impact', 'impact'])),
    budgetDelta: num(pick(payload, ['budgetDelta', 'budget_delta', 'budgetImpact', 'budget_impact'], 0)),
    scheduleDeltaDays: num(pick(payload, ['scheduleDeltaDays', 'schedule_delta_days',
      'scheduleImpactDays', 'schedule_impact_days'], 0)),
    status: pick(payload, ['status'], 'PENDING'),
    requester: text(pick(payload, ['requester', 'requesterName', 'requester_name', 'createdBy', 'created_by'])),
    approver: text(pick(payload, ['approver', 'approverName', 'approver_name'])),
    createdAt: pick(payload, ['createdAt', 'created_at'], ''),
    decidedAt: pick(payload, ['decidedAt', 'decided_at', 'approvedAt', 'approved_at'], ''),
    comment: text(pick(payload, ['comment', 'opinion']))
  }
}

// ---------------------------------------------------------------- 成本 / 收入 / 开票 / 损益
export function toCost(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'costId', 'cost_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    no: text(pick(payload, ['no', 'code', 'costNo', 'cost_no'])),
    type: mapEnum(COST_TYPE_TO_VIEW, pick(payload, ['type', 'costType', 'cost_type'], 'EXPENSE'), 'EXPENSE'),
    typeLabel: text(pick(payload, ['typeLabel', 'type_label'])),
    category: text(pick(payload, ['category', 'categoryName', 'category_name'])),
    description: text(pick(payload, ['description', 'remark'])),
    amount: num(pick(payload, ['amount', 'costAmount', 'cost_amount'], 0)),
    date: pick(payload, ['date', 'costDate', 'cost_date', 'occurredAt', 'occurred_at'], ''),
    source: text(pick(payload, ['source', 'sourceType', 'source_type'])),
    status: pick(payload, ['status'], 'CONFIRMED')
  }
}

export function toRevenue(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'revenueId', 'revenue_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    no: text(pick(payload, ['no', 'code', 'revenueNo', 'revenue_no'])),
    method: mapEnum(REVENUE_METHOD_TO_VIEW, pick(payload, ['method', 'recognitionMethod',
      'recognition_method'], 'MILESTONE'), 'MILESTONE'),
    milestoneId: text(pick(payload, ['milestoneId', 'milestone_id'])),
    milestoneName: text(pick(payload, ['milestoneName', 'milestone_name'])),
    period: text(pick(payload, ['period', 'accountingPeriod', 'accounting_period'])),
    amount: num(pick(payload, ['amount', 'recognizedAmount', 'recognized_amount'], 0)),
    percent: ratioOf(pick(payload, ['percent', 'percentage', 'progress'], 0)),
    recognizedAt: pick(payload, ['recognizedAt', 'recognized_at', 'date'], ''),
    status: pick(payload, ['status'], 'RECOGNIZED'),
    note: text(pick(payload, ['note', 'remark']))
  }
}

export function toBillingPlan(payload = {}) {
  return {
    id: text(pick(payload, ['id', 'billingPlanId', 'billing_plan_id'])),
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    no: text(pick(payload, ['no', 'code', 'billingNo', 'billing_no'])),
    name: text(pick(payload, ['name', 'planName', 'plan_name', 'title'])),
    milestoneId: text(pick(payload, ['milestoneId', 'milestone_id'])),
    milestoneName: text(pick(payload, ['milestoneName', 'milestone_name'])),
    amount: num(pick(payload, ['amount', 'planAmount', 'plan_amount'], 0)),
    plannedDate: pick(payload, ['plannedDate', 'planned_date'], ''),
    invoicedDate: pick(payload, ['invoicedDate', 'invoiced_date'], ''),
    receivedDate: pick(payload, ['receivedDate', 'received_date'], ''),
    invoiceNo: text(pick(payload, ['invoiceNo', 'invoice_no'])),
    status: pick(payload, ['status'], 'PLANNED')
  }
}

export function toFinance(payload = {}) {
  const costByType = pick(payload, ['costByType', 'cost_by_type'], []) || []
  const revenueByMethod = pick(payload, ['revenueByMethod', 'revenue_by_method'], []) || []
  const billing = payload.billing || {}
  const totalCost = num(pick(payload, ['totalCost', 'total_cost'], 0))
  return {
    projectId: text(pick(payload, ['projectId', 'project_id'])),
    projectName: text(pick(payload, ['projectName', 'project_name'])),
    contractAmount: num(pick(payload, ['contractAmount', 'contract_amount'], 0)),
    budgetAmount: num(pick(payload, ['budgetAmount', 'budget_amount'], 0)),
    recognizedRevenue: num(pick(payload, ['recognizedRevenue', 'recognized_revenue'], 0)),
    recognitionRate: ratioOf(pick(payload, ['recognitionRate', 'recognition_rate'], 0)),
    totalCost,
    pendingCost: num(pick(payload, ['pendingCost', 'pending_cost'], 0)),
    grossProfit: num(pick(payload, ['grossProfit', 'gross_profit'], 0)),
    grossMargin: ratioOf(pick(payload, ['grossMargin', 'gross_margin'], 0)),
    budgetConsumed: ratioOf(pick(payload, ['budgetConsumed', 'budget_consumed'], 0)),
    costByType: costByType.map(item => ({
      type: mapEnum(COST_TYPE_TO_VIEW, pick(item, ['type'], 'EXPENSE'), 'EXPENSE'),
      label: text(pick(item, ['label'], '')),
      amount: num(pick(item, ['amount'], 0)),
      ratio: ratioOf(pick(item, ['ratio'], 0))
    })),
    revenueByMethod: revenueByMethod.map(item => ({
      method: mapEnum(REVENUE_METHOD_TO_VIEW, pick(item, ['method'], 'MILESTONE'), 'MILESTONE'),
      label: text(pick(item, ['label'], '')),
      amount: num(pick(item, ['amount'], 0)),
      ratio: ratioOf(pick(item, ['ratio'], 0))
    })),
    billing: {
      planned: num(pick(billing, ['planned'], 0)),
      invoiced: num(pick(billing, ['invoiced'], 0)),
      received: num(pick(billing, ['received'], 0)),
      overdue: num(pick(billing, ['overdue'], 0)),
      overdueCount: num(pick(billing, ['overdueCount', 'overdue_count'], 0))
    },
    budgetBreakdown: toBudget(payload.budgetBreakdown || payload.budget_breakdown || {}),
    monthly: (payload.monthly || []).map(item => ({
      period: text(pick(item, ['period', 'month'])),
      labor: num(pick(item, ['labor'], 0)),
      expense: num(pick(item, ['expense'], 0)),
      procurement: num(pick(item, ['procurement'], 0)),
      total: num(pick(item, ['total'], 0))
    }))
  }
}

// ---------------------------------------------------------------- 请求体
export function toProjectQuery(params = {}) {
  return {
    keyword: params.keyword || undefined,
    status: params.status && params.status !== 'ALL' ? params.status : undefined,
    type: params.type && params.type !== 'ALL' ? params.type : undefined,
    managerName: params.manager && params.manager !== 'ALL' ? params.manager : undefined,
    page: params.page,
    size: params.size
  }
}

export function toProjectRequest(body = {}) {
  return {
    name: body.name,
    code: body.code,
    type: body.type,
    customerName: body.customer,
    managerName: body.manager,
    department: body.department,
    priority: body.priority,
    startDate: body.startDate,
    endDate: body.endDate,
    contractAmount: body.contractAmount,
    budgetAmount: body.budgetAmount,
    description: body.description,
    objective: body.objective,
    scope: body.scope,
    deliverables: body.deliverables,
    acceptance: body.acceptance,
    members: body.members,
    tags: body.tags,
    budget: body.budget
  }
}

export function toCharterRequest(body = {}) {
  return {
    objective: body.objective,
    scope: body.scope,
    deliverables: body.deliverables,
    acceptance: body.acceptance,
    customerName: body.customer,
    managerName: body.manager,
    members: (body.members || []).map(item => ({
      name: item.name,
      role: item.role,
      allocation: item.allocation
    }))
  }
}

export function toTaskRequest(body = {}) {
  return {
    parentId: body.parentId || undefined,
    wbs: body.wbs,
    name: body.name,
    ownerName: body.owner,
    status: body.status,
    priority: body.priority,
    startDate: body.startDate,
    endDate: body.endDate,
    progress: body.progress === undefined ? undefined : Math.round(ratioOf(body.progress) * 100),
    estimateHours: body.estimateHours,
    actualHours: body.actualHours,
    milestoneId: body.milestoneId || undefined,
    dependsOn: body.dependsOn
  }
}

export function toTimesheetRequest(body = {}) {
  return {
    projectId: body.projectId,
    taskId: body.taskId,
    workDate: body.date,
    hours: body.hours,
    workType: body.workType,
    note: body.note,
    submit: Boolean(body.submit)
  }
}

export function toTimesheetQuery(params = {}) {
  return {
    projectId: params.projectId || undefined,
    status: params.status && params.status !== 'ALL' ? params.status : undefined,
    user: params.user || undefined,
    from: params.from || undefined,
    to: params.to || undefined
  }
}

export function toIssueRequest(body = {}) {
  return {
    type: body.type,
    title: body.title,
    level: body.level,
    ownerName: body.owner,
    dueDate: body.dueDate,
    impact: body.impact,
    action: body.action,
    status: body.status
  }
}

export function toChangeRequest(body = {}) {
  return {
    title: body.title,
    reason: body.reason,
    scopeImpact: body.scopeImpact,
    budgetDelta: body.budgetDelta,
    scheduleDeltaDays: body.scheduleDeltaDays
  }
}

export function toCostRequest(body = {}) {
  return {
    type: body.type,
    category: body.category,
    description: body.description,
    amount: body.amount,
    costDate: body.date,
    source: body.source,
    status: body.status
  }
}

export function toRevenueRequest(body = {}) {
  return {
    method: body.method,
    milestoneId: body.milestoneId || undefined,
    period: body.period,
    amount: body.amount,
    percent: body.percent,
    recognizedAt: body.recognizedAt,
    note: body.note,
    status: body.status
  }
}

export function toApprovalRequest(body = {}) {
  return {
    decision: String(body.decision || 'APPROVE').toUpperCase().startsWith('REJECT') ? 'REJECT' : 'APPROVE',
    comment: body.comment || ''
  }
}
