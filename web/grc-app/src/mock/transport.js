// 本地 mock 传输层：与 /api/grc/** 的请求/响应结构同形
// 通过 VITE_GRC_MOCK、?grcMock=、localStorage fl.grc.mock 或界面开关显式切换
import { createSeed } from './data'
import { daysUntil, today } from '../format'

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function fail(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function splitPath(path) {
  const [rawPath, rawQuery = ''] = path.split('?')
  const query = {}
  new URLSearchParams(rawQuery).forEach((value, key) => {
    if (value !== '') {
      query[key] = value
    }
  })
  return { pathname: rawPath.replace(/\/+$/, ''), query }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

function sum(items, pick) {
  return round2(items.reduce((total, item) => total + (Number(pick(item)) || 0), 0))
}

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
}

function nowText() {
  return new Date().toISOString().slice(0, 19)
}

function requireText(value, message) {
  if (!String(value || '').trim()) {
    throw fail(400, 'FL400400', message)
  }
  return String(value).trim()
}

export function createMockTransport(seed = createSeed(), options = {}) {
  const latency = options.delay ?? 120
  const state = clone(seed)

  function requireContract(id) {
    const contract = state.contracts.find(item => item.id === id)
    if (!contract) {
      throw fail(404, 'FL400404', '合同不存在或已删除')
    }
    return contract
  }

  function partyNameOf(id) {
    return state.parties.find(item => item.id === id)?.name || ''
  }

  function templateNameOf(id) {
    return state.templates.find(item => item.id === id)?.name || ''
  }

  function appendTimeline(contract, entry) {
    contract.timeline = [
      {
        id: nextId('tl'),
        at: entry.at || nowText(),
        type: entry.type,
        title: entry.title,
        operator: entry.operator || '合同管理员',
        detail: entry.detail || ''
      },
      ...(contract.timeline || [])
    ]
    contract.updatedAt = nowText()
  }

  function decorate(contract) {
    contract.counterpartyName = partyNameOf(contract.counterpartyId) || contract.counterpartyName || ''
    contract.templateName = contract.templateId
      ? templateNameOf(contract.templateId) || contract.templateName || ''
      : contract.templateName || ''
    if (contract.clauseIds?.length) {
      contract.clauses = contract.clauseIds
        .map(id => state.clauses.find(item => item.id === id))
        .filter(Boolean)
        .map(item => ({ ...item }))
    }
    return contract
  }

  function isExpiring(contract, windowDays = 30) {
    if (contract.status !== 'ACTIVE') {
      return false
    }
    const days = daysUntil(contract.expireDate)
    return days !== null && days >= 0 && days <= windowDays
  }

  function overview() {
    const active = state.contracts.filter(item => item.status === 'ACTIVE')
    const managed = state.contracts.filter(item => !['DRAFT', 'REJECTED'].includes(item.status))
    const count = state.contracts.length
    const byType = ['SALES', 'PURCHASE', 'SERVICE', 'LEASE', 'FRAMEWORK', 'NDA'].map(type => {
      const items = state.contracts.filter(item => item.type === type)
      return {
        type,
        count: items.length,
        amount: sum(items, item => item.amount),
        ratio: count ? items.length / count : 0
      }
    }).filter(item => item.count > 0)
    const byStatus = [
      'DRAFT',
      'PENDING_APPROVAL',
      'APPROVED',
      'ACTIVE',
      'EXPIRED',
      'TERMINATED',
      'ARCHIVED',
      'REJECTED'
    ].map(status => {
      const items = state.contracts.filter(item => item.status === status)
      return {
        status,
        count: items.length,
        ratio: count ? items.length / count : 0
      }
    })

    const activities = []
    state.contracts.forEach(contract => {
      ;(contract.timeline || []).forEach(item => {
        activities.push({
          id: item.id,
          contractId: contract.id,
          contractNo: contract.contractNo,
          contractName: contract.name,
          at: item.at,
          type: item.type,
          title: item.title,
          operator: item.operator,
          detail: item.detail
        })
      })
    })
    activities.sort((a, b) => String(b.at).localeCompare(String(a.at)))

    return {
      totals: {
        count,
        activeCount: active.length,
        pendingApprovalCount: state.contracts.filter(item => item.status === 'PENDING_APPROVAL').length,
        expiringCount: active.filter(item => isExpiring(item)).length,
        amount: sum(managed, item => item.amount),
        signPendingCount: state.contracts.filter(item => item.status === 'APPROVED').length,
        archivedCount: state.contracts.filter(item => item.status === 'ARCHIVED').length
      },
      byType,
      byStatus,
      expiringContracts: active
        .filter(item => {
          const days = daysUntil(item.expireDate)
          return days !== null && days >= 0 && days <= 30
        })
        .sort((a, b) => String(a.expireDate).localeCompare(String(b.expireDate)))
        .slice(0, 6)
        .map(item => ({
          contractId: item.id,
          contractNo: item.contractNo,
          name: item.name,
          counterpartyName: item.counterpartyName,
          owner: item.owner,
          amount: item.amount,
          expireDate: item.expireDate,
          daysRemaining: daysUntil(item.expireDate),
          status: item.status
        })),
      recentActivities: activities.slice(0, 8)
    }
  }

  function listContracts(query) {
    const keyword = (query.keyword || '').trim().toLowerCase()
    let items = state.contracts.slice()
    if (query.type && query.type !== 'ALL') {
      items = items.filter(item => item.type === query.type)
    }
    if (query.status && query.status !== 'ALL') {
      items = items.filter(item => item.status === query.status)
    }
    if (query.counterpartyId) {
      items = items.filter(item => item.counterpartyId === query.counterpartyId)
    }
    if (query.owner) {
      const owner = String(query.owner).toLowerCase()
      items = items.filter(item => String(item.owner).toLowerCase().includes(owner))
    }
    if (query.expireFrom) {
      items = items.filter(item => String(item.expireDate) >= query.expireFrom)
    }
    if (query.expireTo) {
      items = items.filter(item => String(item.expireDate) <= query.expireTo)
    }
    if (keyword) {
      items = items.filter(item =>
        [item.contractNo, item.name, item.counterpartyName, item.owner, item.department]
          .join(' ')
          .toLowerCase()
          .includes(keyword)
      )
    }
    items.sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    const page = Math.max(1, Number(query.page) || 1)
    const size = Math.max(1, Number(query.size) || 10)
    const start = (page - 1) * size
    return {
      items: clone(items.slice(start, start + size)).map(decorate),
      total: items.length,
      page,
      size,
      summary: {
        count: items.length,
        amount: sum(items, item => item.amount)
      }
    }
  }

  function createContract(payload) {
    const name = requireText(payload.name, '请输入合同名称')
    if (!payload.counterpartyId) {
      throw fail(400, 'FL400400', '请选择相对方')
    }
    if (!payload.owner) {
      throw fail(400, 'FL400400', '请选择合同负责人')
    }
    const amount = Number(payload.amount)
    if (!Number.isFinite(amount) || amount < 0) {
      throw fail(400, 'FL400400', '请输入有效的合同金额')
    }
    if (!payload.effectiveDate || !payload.expireDate) {
      throw fail(400, 'FL400400', '请选择生效日期与到期日期')
    }
    if (String(payload.expireDate) <= String(payload.effectiveDate)) {
      throw fail(400, 'FL400400', '到期日期必须晚于生效日期')
    }
    const year = payload.effectiveDate.slice(0, 4)
    const seq = String(state.contracts.length + 1).padStart(3, '0')
    const raw = {
      id: nextId('ctr'),
      contractNo: payload.contractNo || `CR-${year}-${seq}`,
      name,
      type: payload.type || 'SALES',
      status: 'DRAFT',
      owner: payload.owner,
      department: payload.department || '',
      counterpartyId: payload.counterpartyId,
      counterpartyName: partyNameOf(payload.counterpartyId),
      amount,
      currency: 'CNY',
      signDate: '',
      effectiveDate: payload.effectiveDate,
      expireDate: payload.expireDate,
      autoRenew: Boolean(payload.autoRenew),
      templateId: payload.templateId || '',
      templateName: templateNameOf(payload.templateId),
      clauseIds: payload.clauseIds || [],
      clauses: [],
      attachments: [
        {
          id: nextId('att'),
          name: `${payload.contractNo || `CR-${year}-${seq}`}-合同正文.pdf`,
          size: '1.1 MB',
          type: 'pdf',
          uploadedAt: nowText(),
          placeholder: true
        }
      ],
      approvals: [],
      signatures: [],
      milestones: [
        {
          id: nextId('ms'),
          name: '合同签署与生效',
          plannedDate: payload.effectiveDate,
          actualDate: '',
          status: 'PENDING',
          owner: payload.owner,
          amount: 0,
          remark: '等待审批与签署'
        },
        {
          id: nextId('ms'),
          name: '中期履约检查',
          plannedDate: payload.expireDate,
          actualDate: '',
          status: 'PENDING',
          owner: payload.owner,
          amount: 0,
          remark: ''
        }
      ],
      timeline: [],
      changes: [],
      createdAt: today(),
      updatedAt: nowText(),
      remark: payload.remark || ''
    }
    decorate(raw)
    appendTimeline(raw, {
      at: nowText(),
      type: 'CREATE',
      title: '合同起草',
      operator: payload.owner,
      detail: `相对方 ${raw.counterpartyName}，合同金额 ${amount} 元`
    })
    state.contracts.unshift(raw)
    return clone(raw)
  }

  function updateContract(id, payload) {
    const contract = requireContract(id)
    if (!['DRAFT', 'REJECTED'].includes(contract.status)) {
      throw fail(409, 'FL400409', '仅草稿或已驳回合同可编辑')
    }
    if (payload.name !== undefined) {
      contract.name = requireText(payload.name, '请输入合同名称')
    }
    if (payload.type) {
      contract.type = payload.type
    }
    if (payload.counterpartyId) {
      contract.counterpartyId = payload.counterpartyId
    }
    if (payload.amount !== undefined) {
      contract.amount = Number(payload.amount) || 0
    }
    if (payload.owner) {
      contract.owner = payload.owner
    }
    if (payload.department !== undefined) {
      contract.department = payload.department
    }
    if (payload.effectiveDate) {
      contract.effectiveDate = payload.effectiveDate
    }
    if (payload.expireDate) {
      contract.expireDate = payload.expireDate
    }
    if (String(contract.expireDate) <= String(contract.effectiveDate)) {
      throw fail(400, 'FL400400', '到期日期必须晚于生效日期')
    }
    if (payload.signDate !== undefined) {
      contract.signDate = payload.signDate
    }
    if (payload.autoRenew !== undefined) {
      contract.autoRenew = Boolean(payload.autoRenew)
    }
    if (payload.templateId !== undefined) {
      contract.templateId = payload.templateId
    }
    if (payload.clauseIds) {
      contract.clauseIds = payload.clauseIds
    }
    if (payload.remark !== undefined) {
      contract.remark = payload.remark
    }
    if (contract.status === 'REJECTED') {
      contract.status = 'DRAFT'
    }
    decorate(contract)
    appendTimeline(contract, {
      type: 'CHANGE',
      title: '合同信息更新',
      operator: contract.owner,
      detail: '更新合同基本信息与条款'
    })
    return clone(contract)
  }

  function submitContract(id, payload) {
    const contract = requireContract(id)
    if (!['DRAFT', 'REJECTED'].includes(contract.status)) {
      throw fail(409, 'FL400409', '仅草稿或已驳回合同可提交审批')
    }
    contract.status = 'PENDING_APPROVAL'
    contract.approvals = [
      {
        id: nextId('ap'),
        node: '商务初审',
        approver: '陈涛',
        status: 'APPROVED',
        comment: payload.comment || '商务条款与报价符合授权。',
        at: nowText()
      },
      { id: nextId('ap'), node: '法务会签', approver: '王敏', status: 'PENDING', comment: '', at: '' },
      { id: nextId('ap'), node: '财务会签', approver: '李思', status: 'PENDING', comment: '', at: '' }
    ]
    appendTimeline(contract, {
      type: 'SUBMIT',
      title: '提交审批',
      operator: contract.owner,
      detail: payload.comment || '提交法务与财务会签'
    })
    return clone(contract)
  }

  function approveContract(id, payload) {
    const contract = requireContract(id)
    if (contract.status !== 'PENDING_APPROVAL') {
      throw fail(409, 'FL400409', '仅待审批合同可审批')
    }
    const approved = payload.decision !== 'REJECT'
    contract.approvals = (contract.approvals || []).map(item =>
      item.status === 'PENDING'
        ? {
            ...item,
            status: approved ? 'APPROVED' : 'REJECTED',
            comment: payload.comment || (approved ? '同意。' : '条款需修订后重新提交。'),
            at: nowText()
          }
        : item
    )
    contract.status = approved ? 'APPROVED' : 'REJECTED'
    appendTimeline(contract, {
      type: approved ? 'APPROVE' : 'REJECT',
      title: approved ? '审批通过' : '审批驳回',
      operator: '王敏',
      detail: payload.comment || (approved ? '同意合同条款与金额' : '请修订后重新提交')
    })
    return clone(contract)
  }

  function signContract(id, payload) {
    const contract = requireContract(id)
    if (contract.status !== 'APPROVED') {
      throw fail(409, 'FL400409', '仅待签署合同可签署')
    }
    const signer = requireText(payload.signer, '请填写我方签署人')
    const date = payload.date || today()
    contract.status = 'ACTIVE'
    contract.signDate = date
    contract.signatures = [
      {
        id: nextId('sg'),
        party: '丰麟云创科技有限公司',
        signer,
        method: payload.method || 'ESIGN',
        status: 'SIGNED',
        signedAt: `${date}T10:00:00`
      },
      {
        id: nextId('sg'),
        party: partyNameOf(contract.counterpartyId),
        signer: state.parties.find(item => item.id === contract.counterpartyId)?.contact || '相对方签署人',
        method: payload.method || 'ESIGN',
        status: 'SIGNED',
        signedAt: `${date}T11:30:00`
      }
    ]
    appendTimeline(contract, {
      at: `${date}T11:30:00`,
      type: 'SIGN',
      title: '双方签署完成',
      operator: signer,
      detail: payload.remark || '电子签章完成，合同进入执行中'
    })
    return clone(contract)
  }

  function changeContract(id, payload) {
    const contract = requireContract(id)
    if (contract.status !== 'ACTIVE') {
      throw fail(409, 'FL400409', '仅执行中的合同可变更')
    }
    const summary = requireText(payload.summary, '请填写变更说明')
    const oldAmount = contract.amount
    const oldExpire = contract.expireDate
    if (payload.amount !== null && payload.amount !== undefined) {
      contract.amount = Number(payload.amount) || 0
    }
    if (payload.expireDate) {
      contract.expireDate = payload.expireDate
    }
    contract.changes = [
      {
        id: nextId('chg'),
        type: 'CHANGE',
        summary,
        oldAmount,
        newAmount: contract.amount,
        oldExpireDate: oldExpire,
        newExpireDate: contract.expireDate,
        operator: '合同管理员',
        at: nowText(),
        remark: payload.remark || ''
      },
      ...(contract.changes || [])
    ]
    appendTimeline(contract, {
      type: 'CHANGE',
      title: '合同变更',
      operator: '合同管理员',
      detail: summary
    })
    return clone(contract)
  }

  function renewContract(id, payload) {
    const contract = requireContract(id)
    if (!['ACTIVE', 'EXPIRED'].includes(contract.status)) {
      throw fail(409, 'FL400409', '仅执行中或已到期合同可续签')
    }
    const expireDate = requireText(payload.expireDate, '请选择续签后的到期日期')
    if (expireDate <= contract.expireDate) {
      throw fail(400, 'FL400400', '续签到期日期必须晚于当前到期日期')
    }
    const oldExpire = contract.expireDate
    const oldAmount = contract.amount
    contract.status = 'ACTIVE'
    contract.expireDate = expireDate
    if (payload.amount !== null && payload.amount !== undefined) {
      contract.amount = Number(payload.amount) || 0
    }
    contract.changes = [
      {
        id: nextId('chg'),
        type: 'RENEW',
        summary: payload.remark || '合同续签',
        oldAmount,
        newAmount: contract.amount,
        oldExpireDate: oldExpire,
        newExpireDate: expireDate,
        operator: '合同管理员',
        at: nowText(),
        remark: payload.remark || ''
      },
      ...(contract.changes || [])
    ]
    appendTimeline(contract, {
      type: 'RENEW',
      title: '合同续签',
      operator: '合同管理员',
      detail: `到期日由 ${oldExpire} 延长至 ${expireDate}`
    })
    return clone(contract)
  }

  function terminateContract(id, payload) {
    const contract = requireContract(id)
    if (!['ACTIVE', 'APPROVED'].includes(contract.status)) {
      throw fail(409, 'FL400409', '仅执行中或待签署合同可终止')
    }
    const reason = requireText(payload.reason, '请填写终止原因')
    const date = payload.terminateDate || today()
    contract.status = 'TERMINATED'
    contract.terminateDate = date
    contract.terminateReason = reason
    contract.changes = [
      {
        id: nextId('chg'),
        type: 'TERMINATE',
        summary: '合同提前终止',
        oldAmount: contract.amount,
        newAmount: contract.amount,
        oldExpireDate: contract.expireDate,
        newExpireDate: date,
        operator: '合同管理员',
        at: `${date}T17:00:00`,
        remark: reason
      },
      ...(contract.changes || [])
    ]
    appendTimeline(contract, {
      at: `${date}T17:00:00`,
      type: 'TERMINATE',
      title: '合同终止',
      operator: '合同管理员',
      detail: reason
    })
    return clone(contract)
  }

  function archiveContract(id, payload) {
    const contract = requireContract(id)
    if (!['EXPIRED', 'TERMINATED'].includes(contract.status)) {
      throw fail(409, 'FL400409', '仅已到期或已终止合同可归档')
    }
    contract.status = 'ARCHIVED'
    contract.archivedAt = today()
    appendTimeline(contract, {
      type: 'ARCHIVE',
      title: '合同归档',
      operator: '合同管理员',
      detail: payload.remark || '合同正文、签署与履约材料归档留存'
    })
    return clone(contract)
  }

  function listReminders(days = 30) {
    const windowDays = Math.max(1, Number(days) || 30)
    const items = state.contracts
      .filter(item => ['ACTIVE', 'EXPIRED'].includes(item.status))
      .map(item => ({
        contractId: item.id,
        contractNo: item.contractNo,
        name: item.name,
        counterpartyName: item.counterpartyName,
        owner: item.owner,
        amount: item.amount,
        expireDate: item.expireDate,
        daysRemaining: daysUntil(item.expireDate),
        status: item.status
      }))
      .filter(item => {
        if (item.daysRemaining === null) {
          return false
        }
        if (item.status === 'EXPIRED') {
          return item.daysRemaining >= -30
        }
        return item.daysRemaining >= 0 && item.daysRemaining <= windowDays
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
    return { items: clone(items), total: items.length, days: windowDays }
  }

  function saveClause(payload) {
    const title = requireText(payload.title, '请输入条款标题')
    const content = requireText(payload.content, '请输入条款内容')
    const clause = {
      id: payload.id || nextId('cl'),
      code: payload.code || `CL-${String(state.clauses.length + 1).padStart(3, '0')}`,
      title,
      category: payload.category || '通用条款',
      risk: payload.risk || 'LOW',
      required: Boolean(payload.required),
      usageCount: Number(payload.usageCount) || 0,
      content
    }
    const index = state.clauses.findIndex(item => item.id === clause.id)
    if (index >= 0) {
      state.clauses[index] = clause
    } else {
      state.clauses.push(clause)
    }
    return clone(clause)
  }

  function saveParty(payload) {
    const name = requireText(payload.name, '请输入相对方名称')
    const party = {
      id: payload.id || nextId('cp'),
      code: payload.code || `CP-${String(state.parties.length + 1).padStart(4, '0')}`,
      name,
      shortName: payload.shortName || '',
      type: payload.type || 'CUSTOMER',
      creditCode: payload.creditCode || '',
      contact: payload.contact || '',
      phone: payload.phone || '',
      email: payload.email || '',
      address: payload.address || '',
      status: payload.status || 'ACTIVE',
      level: payload.level || 'A',
      contractCount: Number(payload.contractCount) || 0,
      totalAmount: Number(payload.totalAmount) || 0,
      lastContractAt: payload.lastContractAt || '',
      remark: payload.remark || ''
    }
    const index = state.parties.findIndex(item => item.id === party.id)
    if (index >= 0) {
      state.parties[index] = party
    } else {
      state.parties.push(party)
    }
    return clone(party)
  }

  async function handle(path, { method = 'GET', body } = {}) {
    const { pathname, query } = splitPath(path)
    const verb = method.toUpperCase()
    const payload = body || {}

    if (latency) {
      await delay(latency)
    }

    if (pathname === '/api/grc/meta/options' && verb === 'GET') {
      return {
        currentPeriod: state.meta.currentPeriod,
        types: [
          { code: 'SALES', name: '销售合同' },
          { code: 'PURCHASE', name: '采购合同' },
          { code: 'SERVICE', name: '服务合同' },
          { code: 'LEASE', name: '租赁合同' },
          { code: 'FRAMEWORK', name: '框架协议' },
          { code: 'NDA', name: '保密协议' }
        ],
        statuses: [
          { code: 'DRAFT', name: '草稿' },
          { code: 'PENDING_APPROVAL', name: '待审批' },
          { code: 'APPROVED', name: '待签署' },
          { code: 'ACTIVE', name: '执行中' },
          { code: 'EXPIRED', name: '已到期' },
          { code: 'TERMINATED', name: '已终止' },
          { code: 'ARCHIVED', name: '已归档' },
          { code: 'REJECTED', name: '已驳回' }
        ],
        departments: clone(state.meta.departments),
        owners: clone(state.meta.owners),
        parties: clone(state.parties),
        templates: clone(state.templates),
        clauses: clone(state.clauses),
        counts: {
          contracts: state.contracts.length,
          templates: state.templates.length,
          clauses: state.clauses.length,
          parties: state.parties.length
        }
      }
    }

    if (pathname === '/api/grc/overview' && verb === 'GET') {
      return overview()
    }

    if (pathname === '/api/grc/contracts' && verb === 'GET') {
      return listContracts(query)
    }

    if (pathname === '/api/grc/contracts' && verb === 'POST') {
      return createContract(payload)
    }

    const contractMatch = pathname.match(/^\/api\/grc\/contracts\/([^/]+)$/)
    if (contractMatch && verb === 'GET') {
      const contract = requireContract(contractMatch[1])
      return { contract: clone(decorate(contract)), timeline: clone(contract.timeline || []) }
    }
    if (contractMatch && verb === 'PUT') {
      return updateContract(contractMatch[1], payload)
    }

    const actionMatch = pathname.match(/^\/api\/grc\/contracts\/([^/]+)\/(submit|approve|sign|change|renew|terminate|archive)$/)
    if (actionMatch && verb === 'POST') {
      const [, id, action] = actionMatch
      switch (action) {
        case 'submit':
          return submitContract(id, payload)
        case 'approve':
          return approveContract(id, payload)
        case 'sign':
          return signContract(id, payload)
        case 'change':
          return changeContract(id, payload)
        case 'renew':
          return renewContract(id, payload)
        case 'terminate':
          return terminateContract(id, payload)
        default:
          return archiveContract(id, payload)
      }
    }

    if (pathname === '/api/grc/templates' && verb === 'GET') {
      return {
        items: clone(
          state.templates.map(item => ({
            ...item,
            clauseCount: item.clauseIds?.length || 0
          }))
        ),
        total: state.templates.length
      }
    }

    if (pathname === '/api/grc/clauses' && verb === 'GET') {
      return { items: clone(state.clauses), total: state.clauses.length }
    }

    if (pathname === '/api/grc/clauses' && verb === 'POST') {
      return saveClause(payload)
    }

    if (pathname === '/api/grc/counterparties' && verb === 'GET') {
      const items = state.parties.map(party => {
        const related = state.contracts.filter(item => item.counterpartyId === party.id)
        return {
          ...party,
          contractCount: related.length,
          activeContractCount: related.filter(item => item.status === 'ACTIVE').length,
          totalAmount: sum(related, item => item.amount)
        }
      })
      return { items: clone(items), total: items.length }
    }

    if (pathname === '/api/grc/counterparties' && verb === 'POST') {
      return saveParty(payload)
    }

    if (pathname === '/api/grc/reminders' && verb === 'GET') {
      return listReminders(query.days)
    }

    throw fail(404, 'FL400404', `mock 未实现该接口：${verb} ${pathname}`)
  }

  return { handle, state }
}

export const mockTransport = createMockTransport()
