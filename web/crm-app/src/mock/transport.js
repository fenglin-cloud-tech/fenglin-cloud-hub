// 本地 mock 传输层：与 /api/crm/** 的 REST 约定同形，返回与真实适配层一致的视图模型
// 通过 VITE_CRM_MOCK、?crmMock=、localStorage fl.crm.mock 或界面开关显式切换
import { createSeed } from './data'
import { round2 } from '../format'

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function fail(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function splitPath(path) {
  const [rawPath, rawQuery = ''] = String(path).split('?')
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

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 10000)}`
}

function nowText() {
  return new Date().toISOString().slice(0, 19)
}

function todayText() {
  return nowText().slice(0, 10)
}

function requireText(value, message) {
  if (!String(value || '').trim()) {
    throw fail(400, 'FL400400', message)
  }
  return String(value).trim()
}

function paginate(items, query, defaultSize = 10) {
  const page = Math.max(1, Number(query.page) || 1)
  const size = Math.max(1, Number(query.size) || defaultSize)
  const start = (page - 1) * size
  return {
    items: items.slice(start, start + size),
    total: items.length,
    page,
    size
  }
}

function includesKeyword(keyword, values) {
  if (!keyword) {
    return true
  }
  const text = String(keyword).trim().toLowerCase()
  return values.some(value => String(value || '').toLowerCase().includes(text))
}

/** 报价行项目金额：数量 × 单价 ×（1 - 行折扣） */
export function lineAmountOf(line) {
  const quantityValue = Number(line?.quantity || 0)
  const price = Number(line?.unitPrice || 0)
  const discount = Number(line?.discountRate || 0)
  return round2(quantityValue * price * (1 - discount))
}

export function quoteAmountOf(quote) {
  const gross = round2((quote?.lines || []).reduce(
    (total, line) => total + Number(line.quantity || 0) * Number(line.unitPrice || 0),
    0
  ))
  const net = round2((quote?.lines || []).reduce((total, line) => total + lineAmountOf(line), 0))
  const taxRate = Number(quote?.taxRate || 0)
  const taxAmount = round2(net * taxRate)
  return {
    gross,
    net,
    taxAmount,
    total: round2(net + taxAmount),
    discountRate: gross > 0 ? round2(((gross - net) / gross) * 10000) / 10000 : 0
  }
}

export function createMockTransport(seed = createSeed(), options = {}) {
  const latency = options.delay ?? 90
  const state = clone(seed)

  function accountOf(id) {
    return state.accounts.find(item => item.id === id)
  }

  function indexAccountList() {
    return state.accounts.map(account => {
      const opportunities = state.opportunities.filter(item => item.accountId === account.id)
      const openOpportunities = opportunities.filter(item => !['WON', 'LOST'].includes(item.stage))
      const contracts = state.contracts.filter(item => item.accountId === account.id)
      const invoices = state.invoices.filter(item => item.accountId === account.id)
      const activities = state.timeline.filter(item => item.accountId === account.id)
      const lastActivityAt = activities
        .map(item => item.at)
        .sort((a, b) => String(b).localeCompare(String(a)))[0] || account.updatedAt
      return {
        ...account,
        contactCount: (account.contacts || []).length,
        primaryContact: (account.contacts || []).find(item => item.primary)?.name || (account.contacts || [])[0]?.name || '',
        opportunityCount: opportunities.length,
        openOpportunityCount: openOpportunities.length,
        pipelineAmount: round2(openOpportunities.reduce((total, item) => total + Number(item.amount || 0), 0)),
        contractCount: contracts.length,
        contractAmount: round2(contracts.reduce((total, item) => total + Number(item.amount || 0), 0)),
        invoiceAmount: round2(invoices.reduce((total, item) => total + Number(item.amount || 0), 0)),
        unpaidAmount: round2(invoices.reduce(
          (total, item) => total + Math.max(0, Number(item.amount || 0) - Number(item.paidAmount || 0)),
          0
        )),
        lastActivityAt
      }
    })
  }

  function accountSummary(rows) {
    return {
      total: rows.length,
      active: rows.filter(item => item.status === 'ACTIVE').length,
      potential: rows.filter(item => item.status === 'POTENTIAL').length,
      churned: rows.filter(item => item.status === 'CHURNED').length,
      pipelineAmount: round2(rows.reduce((total, item) => total + Number(item.pipelineAmount || 0), 0)),
      contractAmount: round2(rows.reduce((total, item) => total + Number(item.contractAmount || 0), 0)),
      unpaidAmount: round2(rows.reduce((total, item) => total + Number(item.unpaidAmount || 0), 0)),
      highValue: rows.filter(item => item.level === 'A').length
    }
  }

  function opportunityView(opportunity) {
    const account = accountOf(opportunity.accountId)
    const probability = Number(opportunity.probability || 0)
    return {
      ...opportunity,
      accountName: opportunity.accountName || account?.name || '',
      accountLevel: account?.level || '',
      probability,
      weightedAmount: round2(Number(opportunity.amount || 0) * probability),
      competitorCount: (opportunity.competitors || []).length,
      isOpen: !['WON', 'LOST'].includes(opportunity.stage)
    }
  }

  function opportunitySummary(rows) {
    const open = rows.filter(item => item.isOpen)
    return {
      total: rows.length,
      open: open.length,
      pipelineAmount: round2(open.reduce((total, item) => total + Number(item.amount || 0), 0)),
      weightedAmount: round2(open.reduce((total, item) => total + Number(item.weightedAmount || 0), 0)),
      wonAmount: round2(rows.filter(item => item.stage === 'WON').reduce((total, item) => total + Number(item.amount || 0), 0)),
      wonCount: rows.filter(item => item.stage === 'WON').length,
      lostCount: rows.filter(item => item.stage === 'LOST').length,
      expectedCloseSoon: open.filter(item => {
        const diff = (new Date(`${item.expectedCloseDate}T00:00:00`) - new Date(`${todayText()}T00:00:00`)) / 86400000
        return diff >= 0 && diff <= 30
      }).length
    }
  }

  function quoteView(quote) {
    const account = accountOf(quote.accountId)
    const amounts = quoteAmountOf(quote)
    return {
      ...quote,
      accountName: quote.accountName || account?.name || '',
      lineCount: (quote.lines || []).length,
      versionCount: (quote.versions || []).length,
      ...amounts,
      amount: amounts.total
    }
  }

  function contractView(contract) {
    const account = accountOf(contract.accountId)
    const invoices = state.invoices.filter(item => item.contractId === contract.id)
    return {
      ...contract,
      accountName: contract.accountName || account?.name || '',
      invoiceCount: invoices.length,
      invoicedAmount: round2(invoices.reduce((total, item) => total + Number(item.amount || 0), 0)),
      paidAmount: round2(invoices.reduce((total, item) => total + Number(item.paidAmount || 0), 0)),
      daysToEnd: Math.round(
        (new Date(`${contract.endDate}T00:00:00`) - new Date(`${todayText()}T00:00:00`)) / 86400000
      )
    }
  }

  function pushTimeline(accountId, type, title, content, actor) {
    state.timeline.unshift({
      id: nextId('tl'),
      accountId,
      type,
      title,
      content,
      actor: actor || '系统',
      at: nowText()
    })
  }

  function account360(accountId) {
    const account = accountOf(accountId)
    if (!account) {
      throw fail(404, 'FL400404', '客户不存在')
    }
    const opportunities = state.opportunities
      .filter(item => item.accountId === accountId)
      .map(opportunityView)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    const quotes = state.quotes
      .filter(item => item.accountId === accountId)
      .map(quoteView)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    const contracts = state.contracts
      .filter(item => item.accountId === accountId)
      .map(contractView)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    const invoices = state.invoices
      .filter(item => item.accountId === accountId)
      .sort((a, b) => String(b.issuedAt).localeCompare(String(a.issuedAt)))
    const openOpportunities = opportunities.filter(item => item.isOpen)
    const unpaidInvoices = invoices.filter(item => Number(item.amount) > Number(item.paidAmount || 0))
    return {
      accountId,
      summary: {
        openOpportunityCount: openOpportunities.length,
        pipelineAmount: round2(openOpportunities.reduce((total, item) => total + Number(item.amount || 0), 0)),
        weightedAmount: round2(openOpportunities.reduce((total, item) => total + Number(item.weightedAmount || 0), 0)),
        quoteCount: quotes.length,
        quoteAmount: round2(quotes.reduce((total, item) => total + Number(item.amount || 0), 0)),
        contractCount: contracts.length,
        contractAmount: round2(contracts.reduce((total, item) => total + Number(item.amount || 0), 0)),
        invoiceCount: invoices.length,
        invoicedAmount: round2(invoices.reduce((total, item) => total + Number(item.amount || 0), 0)),
        unpaidAmount: round2(unpaidInvoices.reduce(
          (total, item) => total + Number(item.amount || 0) - Number(item.paidAmount || 0),
          0
        )),
        overdueCount: invoices.filter(item => item.status === 'OVERDUE').length,
        lastActivityAt: state.timeline
          .filter(item => item.accountId === accountId)
          .map(item => item.at)
          .sort((a, b) => String(b).localeCompare(String(a)))[0] || account.updatedAt
      },
      opportunities: opportunities.slice(0, 6),
      quotes: quotes.slice(0, 6),
      contracts: contracts.slice(0, 6),
      invoices: invoices.slice(0, 6)
    }
  }

  async function handle(path, { method = 'GET', body, actor = '' } = {}) {
    await delay(latency)
    const verb = String(method || 'GET').toUpperCase()
    const { pathname, query } = splitPath(path)
    const payload = body || {}
    const operator = actor || '当前用户'

    if (pathname === '/api/crm/meta' && verb === 'GET') {
      return clone(state.meta)
    }

    // ---------- 客户 360 ----------
    if (pathname === '/api/crm/accounts' && verb === 'GET') {
      let rows = indexAccountList()
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.shortName, item.owner, item.region,
          ...(item.contacts || []).map(contact => contact.name)
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.level && query.level !== 'ALL') {
        rows = rows.filter(item => item.level === query.level)
      }
      if (query.industry && query.industry !== 'ALL') {
        rows = rows.filter(item => item.industry === query.industry)
      }
      if (query.owner && query.owner !== 'ALL') {
        rows = rows.filter(item => item.owner === query.owner)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return { ...page, summary: accountSummary(rows) }
    }

    if (pathname === '/api/crm/accounts' && verb === 'POST') {
      const name = requireText(payload.name, '请填写客户名称')
      const duplicated = state.accounts.find(item => item.name === name)
      if (duplicated) {
        throw fail(409, 'FL400409', '同名客户已存在，请确认是否为重复客户')
      }
      const account = {
        id: nextId('acc'),
        no: `CUS-${new Date().getFullYear()}-${String(state.accounts.length + 1).padStart(4, '0')}`,
        name,
        shortName: payload.shortName || name.slice(0, 4),
        industry: payload.industry || 'IT',
        scale: payload.scale || 'MEDIUM',
        level: payload.level || 'C',
        status: payload.status || 'POTENTIAL',
        owner: payload.owner || operator,
        region: payload.region || '',
        website: payload.website || '',
        phone: payload.phone || '',
        email: payload.email || '',
        address: payload.address || '',
        taxNo: payload.taxNo || '',
        creditLimit: Number(payload.creditLimit || 0),
        annualRevenue: Number(payload.annualRevenue || 0),
        employees: Number(payload.employees || 0),
        healthScore: 60,
        source: payload.source || '手工创建',
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        contacts: (payload.contacts || []).map((contact, index) => ({
          id: nextId('ct'),
          name: contact.name,
          title: contact.title || '',
          phone: contact.phone || '',
          email: contact.email || '',
          primary: index === 0
        })),
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: payload.remark || ''
      }
      state.accounts.unshift(account)
      pushTimeline(account.id, 'NOTE', '客户档案创建', `由 ${operator} 新建客户 ${account.name}。`, operator)
      return clone(indexAccountList().find(item => item.id === account.id))
    }

    const accountMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)$/)
    if (accountMatch) {
      const account = accountOf(accountMatch[1])
      if (!account) {
        throw fail(404, 'FL400404', '客户不存在')
      }
      if (verb === 'GET') {
        return clone({
          ...indexAccountList().find(item => item.id === account.id),
          tags: account.tags || [],
          contacts: account.contacts || []
        })
      }
      if (verb === 'PUT') {
        const fields = [
          'name', 'shortName', 'industry', 'scale', 'level', 'status', 'owner', 'region',
          'website', 'phone', 'email', 'address', 'taxNo', 'remark'
        ]
        fields.forEach(field => {
          if (payload[field] !== undefined) {
            account[field] = payload[field]
          }
        })
        if (payload.creditLimit !== undefined) {
          account.creditLimit = Number(payload.creditLimit || 0)
        }
        if (payload.tags !== undefined) {
          account.tags = payload.tags
        }
        account.updatedAt = nowText()
        pushTimeline(account.id, 'NOTE', '客户档案更新', `由 ${operator} 更新客户资料。`, operator)
        return clone(indexAccountList().find(item => item.id === account.id))
      }
    }

    const contactsMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)\/contacts$/)
    if (contactsMatch) {
      const account = accountOf(contactsMatch[1])
      if (!account) {
        throw fail(404, 'FL400404', '客户不存在')
      }
      if (verb === 'GET') {
        return clone(account.contacts || [])
      }
      if (verb === 'POST') {
        const name = requireText(payload.name, '请填写联系人姓名')
        const contact = {
          id: nextId('ct'),
          name,
          title: payload.title || '',
          phone: payload.phone || '',
          email: payload.email || '',
          primary: Boolean(payload.primary) || !(account.contacts || []).length
        }
        if (contact.primary) {
          ;(account.contacts || []).forEach(item => {
            item.primary = false
          })
        }
        account.contacts = [...(account.contacts || []), contact]
        account.updatedAt = nowText()
        pushTimeline(account.id, 'NOTE', '新增联系人', `新增联系人 ${contact.name}${contact.title ? `（${contact.title}）` : ''}。`, operator)
        return clone(contact)
      }
    }

    const tagsMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)\/tags$/)
    if (tagsMatch && verb === 'PUT') {
      const account = accountOf(tagsMatch[1])
      if (!account) {
        throw fail(404, 'FL400404', '客户不存在')
      }
      account.tags = (payload.tags || []).map(item => String(item).trim()).filter(Boolean)
      account.updatedAt = nowText()
      return clone(account.tags)
    }

    const activitiesMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)\/activities$/)
    if (activitiesMatch && verb === 'POST') {
      const account = accountOf(activitiesMatch[1])
      if (!account) {
        throw fail(404, 'FL400404', '客户不存在')
      }
      const title = requireText(payload.title, '请填写活动主题')
      const activity = {
        id: nextId('tl'),
        accountId: account.id,
        type: payload.type || 'NOTE',
        title,
        content: payload.content || '',
        actor: operator,
        at: nowText()
      }
      state.timeline.unshift(activity)
      account.updatedAt = nowText()
      return clone(activity)
    }

    const timelineMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)\/timeline$/)
    if (timelineMatch && verb === 'GET') {
      const rows = state.timeline
        .filter(item => item.accountId === timelineMatch[1])
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      return clone(rows)
    }

    const aggregateMatch = pathname.match(/^\/api\/crm\/accounts\/([^/]+)\/360$/)
    if (aggregateMatch && verb === 'GET') {
      return clone(account360(aggregateMatch[1]))
    }

    if (pathname === '/api/crm/activities' && verb === 'GET') {
      const limit = Number(query.limit) || 40
      const rows = state.timeline
        .map(item => ({
          ...item,
          accountName: accountOf(item.accountId)?.name || ''
        }))
        .filter(item => !query.type || query.type === 'ALL' || item.type === query.type)
        .filter(item => includesKeyword(query.keyword, [item.title, item.content, item.accountName, item.actor]))
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
        .slice(0, limit)
      return clone(rows)
    }

    // ---------- 线索 ----------
    if (pathname === '/api/crm/leads' && verb === 'GET') {
      let rows = state.leads.map(lead => ({
        ...lead,
        accountName: lead.convertedAccountId ? accountOf(lead.convertedAccountId)?.name || '' : ''
      }))
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.company, item.contactName, item.phone, item.email, item.owner
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.source && query.source !== 'ALL') {
        rows = rows.filter(item => item.source === query.source)
      }
      if (query.owner && query.owner !== 'ALL') {
        rows = rows.filter(item => item.owner === query.owner)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return {
        ...page,
        summary: {
          total: rows.length,
          newCount: rows.filter(item => item.status === 'NEW').length,
          qualified: rows.filter(item => item.status === 'QUALIFIED').length,
          converted: rows.filter(item => item.status === 'CONVERTED').length,
          lost: rows.filter(item => item.status === 'LOST').length,
          estimatedAmount: round2(rows
            .filter(item => !['CONVERTED', 'LOST'].includes(item.status))
            .reduce((total, item) => total + Number(item.estimatedAmount || 0), 0))
        }
      }
    }

    if (pathname === '/api/crm/leads' && verb === 'POST') {
      const name = requireText(payload.name, '请填写线索名称')
      const contactName = requireText(payload.contactName, '请填写联系人')
      const lead = {
        id: nextId('lead'),
        no: `LEAD-${new Date().getFullYear()}-${String(state.leads.length + 101).padStart(4, '0')}`,
        name,
        company: payload.company || name,
        contactName,
        title: payload.title || '',
        phone: payload.phone || '',
        email: payload.email || '',
        source: payload.source || 'WEB',
        status: 'NEW',
        owner: payload.owner || operator,
        industry: payload.industry || 'IT',
        region: payload.region || '',
        score: Number(payload.score || 50),
        estimatedAmount: Number(payload.estimatedAmount || 0),
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: payload.remark || '',
        convertedAccountId: ''
      }
      state.leads.unshift(lead)
      return clone(lead)
    }

    const leadMatch = pathname.match(/^\/api\/crm\/leads\/([^/]+)$/)
    if (leadMatch) {
      const lead = state.leads.find(item => item.id === leadMatch[1])
      if (!lead) {
        throw fail(404, 'FL400404', '线索不存在')
      }
      if (verb === 'GET') {
        return clone({
          ...lead,
          accountName: lead.convertedAccountId ? accountOf(lead.convertedAccountId)?.name || '' : '',
          opportunities: state.opportunities
            .filter(item => item.leadId === lead.id)
            .map(opportunityView)
        })
      }
      if (verb === 'PUT') {
        const fields = ['name', 'company', 'contactName', 'title', 'phone', 'email', 'source', 'owner', 'industry', 'region', 'remark']
        fields.forEach(field => {
          if (payload[field] !== undefined) {
            lead[field] = payload[field]
          }
        })
        if (payload.score !== undefined) {
          lead.score = Number(payload.score)
        }
        if (payload.estimatedAmount !== undefined) {
          lead.estimatedAmount = Number(payload.estimatedAmount)
        }
        if (payload.status && !['CONVERTED'].includes(lead.status)) {
          lead.status = payload.status
        }
        lead.updatedAt = nowText()
        return clone(lead)
      }
    }

    const convertMatch = pathname.match(/^\/api\/crm\/leads\/([^/]+)\/convert$/)
    if (convertMatch && verb === 'POST') {
      const lead = state.leads.find(item => item.id === convertMatch[1])
      if (!lead) {
        throw fail(404, 'FL400404', '线索不存在')
      }
      if (lead.status === 'CONVERTED') {
        throw fail(409, 'FL400409', '该线索已转为客户，请勿重复操作')
      }
      if (lead.status === 'LOST') {
        throw fail(409, 'FL400409', '已失效线索不可转客户，请先重新激活')
      }
      const name = requireText(payload.name || lead.company, '请填写客户名称')
      const duplicated = state.accounts.find(item => item.name === name)
      if (duplicated) {
        throw fail(409, 'FL400409', `客户「${name}」已存在，请直接在客户 360 中关联`)
      }
      const account = {
        id: nextId('acc'),
        no: `CUS-${new Date().getFullYear()}-${String(state.accounts.length + 1).padStart(4, '0')}`,
        name,
        shortName: payload.shortName || name.slice(0, 4),
        industry: payload.industry || lead.industry,
        scale: payload.scale || 'MEDIUM',
        level: payload.level || 'B',
        status: 'POTENTIAL',
        owner: payload.owner || lead.owner,
        region: payload.region || lead.region,
        website: '', phone: lead.phone, email: lead.email, address: '', taxNo: '',
        creditLimit: 0,
        annualRevenue: 0,
        employees: 0,
        healthScore: 60,
        source: '线索转换',
        tags: ['新客户', '线索转换'],
        contacts: [{
          id: nextId('ct'),
          name: lead.contactName,
          title: lead.title,
          phone: lead.phone,
          email: lead.email,
          primary: true
        }],
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: `线索 ${lead.no} 转换生成。`
      }
      state.accounts.unshift(account)
      lead.status = 'CONVERTED'
      lead.convertedAccountId = account.id
      lead.updatedAt = nowText()
      pushTimeline(account.id, 'NOTE', '线索转客户', `由线索「${lead.name}」（${lead.no}）转换创建客户。`, operator)
      return clone({ lead, account: indexAccountList().find(item => item.id === account.id) })
    }

    const leadCloseMatch = pathname.match(/^\/api\/crm\/leads\/([^/]+)\/close$/)
    if (leadCloseMatch && verb === 'POST') {
      const lead = state.leads.find(item => item.id === leadCloseMatch[1])
      if (!lead) {
        throw fail(404, 'FL400404', '线索不存在')
      }
      lead.status = 'LOST'
      lead.lostReason = payload.reason || 'TIMING'
      lead.updatedAt = nowText()
      return clone(lead)
    }

    // ---------- 商机 ----------
    if (pathname === '/api/crm/opportunities' && verb === 'GET') {
      let rows = state.opportunities.map(opportunityView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [item.no, item.name, item.accountName, item.owner]))
      }
      if (query.stage && query.stage !== 'ALL') {
        rows = rows.filter(item => item.stage === query.stage)
      }
      if (query.accountId) {
        rows = rows.filter(item => item.accountId === query.accountId)
      }
      if (query.owner && query.owner !== 'ALL') {
        rows = rows.filter(item => item.owner === query.owner)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      return { items: rows, total: rows.length, summary: opportunitySummary(rows) }
    }

    if (pathname === '/api/crm/opportunities' && verb === 'POST') {
      const name = requireText(payload.name, '请填写商机名称')
      const account = accountOf(payload.accountId)
      if (!account) {
        throw fail(400, 'FL400400', '请选择关联客户')
      }
      const stage = payload.stage || 'QUALIFY'
      const opportunity = {
        id: nextId('opp'),
        no: `OPP-${new Date().getFullYear()}-${String(state.opportunities.length + 201).padStart(4, '0')}`,
        name,
        accountId: account.id,
        accountName: account.name,
        stage,
        amount: Number(payload.amount || 0),
        probability: Number(payload.probability ?? 0.2),
        expectedCloseDate: payload.expectedCloseDate || todayText(),
        owner: payload.owner || operator,
        source: payload.source || '手工创建',
        competitors: [],
        winReason: '',
        lossReason: '',
        createdAt: nowText(),
        updatedAt: nowText()
      }
      if (!(opportunity.amount > 0)) {
        throw fail(400, 'FL400400', '商机金额必须大于 0')
      }
      state.opportunities.unshift(opportunity)
      pushTimeline(account.id, 'OPPORTUNITY', `新建商机 ${opportunity.no}`, `${opportunity.name}，金额 ¥${opportunity.amount.toLocaleString()}。`, operator)
      return clone(opportunityView(opportunity))
    }

    const opportunityMatch = pathname.match(/^\/api\/crm\/opportunities\/([^/]+)$/)
    if (opportunityMatch) {
      const opportunity = state.opportunities.find(item => item.id === opportunityMatch[1])
      if (!opportunity) {
        throw fail(404, 'FL400404', '商机不存在')
      }
      if (verb === 'GET') {
        return clone({
          ...opportunityView(opportunity),
          account: accountOf(opportunity.accountId) || null
        })
      }
      if (verb === 'PUT') {
        ;['name', 'owner', 'expectedCloseDate', 'source'].forEach(field => {
          if (payload[field] !== undefined) {
            opportunity[field] = payload[field]
          }
        })
        if (payload.amount !== undefined) {
          opportunity.amount = Number(payload.amount)
        }
        if (payload.probability !== undefined) {
          const value = Number(payload.probability)
          opportunity.probability = value > 1 ? value / 100 : value
        }
        opportunity.updatedAt = nowText()
        return clone(opportunityView(opportunity))
      }
    }

    const advanceMatch = pathname.match(/^\/api\/crm\/opportunities\/([^/]+)\/advance$/)
    if (advanceMatch && verb === 'POST') {
      const opportunity = state.opportunities.find(item => item.id === advanceMatch[1])
      if (!opportunity) {
        throw fail(404, 'FL400404', '商机不存在')
      }
      if (['WON', 'LOST'].includes(opportunity.stage)) {
        throw fail(409, 'FL400409', '已结束的商机不可再推进阶段')
      }
      if (!payload.stage) {
        throw fail(400, 'FL400400', '请选择目标阶段')
      }
      if (payload.stage === 'WON' || payload.stage === 'LOST') {
        throw fail(400, 'FL400400', '赢单/输单请通过赢输判定接口办理')
      }
      opportunity.stage = payload.stage
      opportunity.probability = payload.probability !== undefined
        ? Number(payload.probability)
        : ({ QUALIFY: 0.2, PROPOSAL: 0.45, NEGOTIATION: 0.7 }[payload.stage] || opportunity.probability)
      opportunity.updatedAt = nowText()
      const account = accountOf(opportunity.accountId)
      if (account) {
        pushTimeline(account.id, 'OPPORTUNITY', `商机 ${opportunity.no} 阶段推进`, `推进至${payload.stage}，概率 ${Math.round(opportunity.probability * 100)}%。`, operator)
      }
      return clone(opportunityView(opportunity))
    }

    const closeOppMatch = pathname.match(/^\/api\/crm\/opportunities\/([^/]+)\/close$/)
    if (closeOppMatch && verb === 'POST') {
      const opportunity = state.opportunities.find(item => item.id === closeOppMatch[1])
      if (!opportunity) {
        throw fail(404, 'FL400404', '商机不存在')
      }
      if (['WON', 'LOST'].includes(opportunity.stage)) {
        throw fail(409, 'FL400409', '该商机已完成赢单/输单判定')
      }
      const result = payload.result === 'LOST' ? 'LOST' : 'WON'
      if (result === 'LOST' && !payload.reason) {
        throw fail(400, 'FL400400', '输单必须选择输单原因')
      }
      if (result === 'WON' && !payload.reason) {
        throw fail(400, 'FL400400', '赢单必须选择赢单原因')
      }
      opportunity.stage = result
      opportunity.probability = result === 'WON' ? 1 : 0
      opportunity.winReason = result === 'WON' ? payload.reason : ''
      opportunity.lossReason = result === 'LOST' ? payload.reason : ''
      opportunity.closeNote = payload.note || ''
      opportunity.updatedAt = nowText()
      const account = accountOf(opportunity.accountId)
      if (account) {
        pushTimeline(account.id, 'OPPORTUNITY', `商机 ${opportunity.no} ${result === 'WON' ? '赢单' : '输单'}`, `${opportunity.name}，金额 ¥${Number(opportunity.amount).toLocaleString()}。`, operator)
      }
      return clone(opportunityView(opportunity))
    }

    const competitorMatch = pathname.match(/^\/api\/crm\/opportunities\/([^/]+)\/competitors$/)
    if (competitorMatch && verb === 'POST') {
      const opportunity = state.opportunities.find(item => item.id === competitorMatch[1])
      if (!opportunity) {
        throw fail(404, 'FL400404', '商机不存在')
      }
      if (['WON', 'LOST'].includes(opportunity.stage)) {
        throw fail(409, 'FL400409', '已结束的商机不可维护竞争对手')
      }
      const name = requireText(payload.name, '请填写竞争对手名称')
      const competitor = {
        name,
        threat: payload.threat || 'MEDIUM',
        note: payload.note || ''
      }
      opportunity.competitors = [...(opportunity.competitors || []), competitor]
      opportunity.updatedAt = nowText()
      return clone(opportunityView(opportunity))
    }

    // ---------- 报价 ----------
    if (pathname === '/api/crm/quotes' && verb === 'GET') {
      let rows = state.quotes.map(quoteView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [item.no, item.accountName, item.opportunityName, item.owner]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.accountId) {
        rows = rows.filter(item => item.accountId === query.accountId)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return {
        ...page,
        summary: {
          total: rows.length,
          pendingApproval: rows.filter(item => item.status === 'PENDING_APPROVAL').length,
          approved: rows.filter(item => item.status === 'APPROVED').length,
          converted: rows.filter(item => item.status === 'CONVERTED').length,
          totalAmount: round2(rows.reduce((total, item) => total + Number(item.amount || 0), 0))
        }
      }
    }

    if (pathname === '/api/crm/quotes' && verb === 'POST') {
      const account = accountOf(payload.accountId)
      if (!account) {
        throw fail(400, 'FL400400', '请选择报价客户')
      }
      const lines = (payload.lines || []).filter(line => line.itemName)
      if (!lines.length) {
        throw fail(400, 'FL400400', '报价单至少需要一条行项目')
      }
      const quote = {
        id: nextId('quo'),
        no: `QUO-${new Date().getFullYear()}-${String(state.quotes.length + 301).padStart(4, '0')}`,
        accountId: account.id,
        accountName: account.name,
        opportunityId: payload.opportunityId || '',
        opportunityName: payload.opportunityName
          || state.opportunities.find(item => item.id === payload.opportunityId)?.name
          || '',
        status: 'DRAFT',
        version: 1,
        owner: payload.owner || operator,
        validUntil: payload.validUntil || todayText(),
        taxRate: Number(payload.taxRate ?? 0.06),
        discountRate: 0,
        currency: 'CNY',
        lines: lines.map((line, index) => ({
          id: `ql_${Date.now()}_${index}`,
          itemName: line.itemName,
          spec: line.spec || '',
          unit: line.unit || '项',
          quantity: Number(line.quantity || 1),
          unitPrice: Number(line.unitPrice || 0),
          discountRate: Number(line.discountRate || 0)
        })),
        versions: [],
        approval: { approver: '', at: '', comment: '', decision: '' },
        contractId: '',
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: payload.remark || ''
      }
      const view = quoteView(quote)
      quote.discountRate = view.discountRate
      quote.versions = [{
        version: 1,
        amount: view.total,
        discountRate: view.discountRate,
        status: 'DRAFT',
        createdAt: nowText(),
        note: '初版报价'
      }]
      state.quotes.unshift(quote)
      pushTimeline(account.id, 'QUOTE', `创建报价 ${quote.no}`, `金额 ¥${view.total.toLocaleString()}。`, operator)
      return clone(quoteView(quote))
    }

    const quoteMatch = pathname.match(/^\/api\/crm\/quotes\/([^/]+)$/)
    if (quoteMatch) {
      const quote = state.quotes.find(item => item.id === quoteMatch[1])
      if (!quote) {
        throw fail(404, 'FL400404', '报价单不存在')
      }
      if (verb === 'GET') {
        return clone(quoteView(quote))
      }
      if (verb === 'PUT') {
        if (quote.status !== 'DRAFT') {
          throw fail(409, 'FL400409', '仅草稿报价可编辑，请新建版本')
        }
        ;['validUntil', 'remark'].forEach(field => {
          if (payload[field] !== undefined) {
            quote[field] = payload[field]
          }
        })
        if (payload.taxRate !== undefined) {
          quote.taxRate = Number(payload.taxRate)
        }
        if (Array.isArray(payload.lines)) {
          quote.lines = payload.lines
        }
        quote.updatedAt = nowText()
        return clone(quoteView(quote))
      }
    }

    const versionMatch = pathname.match(/^\/api\/crm\/quotes\/([^/]+)\/versions$/)
    if (versionMatch && verb === 'POST') {
      const quote = state.quotes.find(item => item.id === versionMatch[1])
      if (!quote) {
        throw fail(404, 'FL400404', '报价单不存在')
      }
      if (quote.status === 'PENDING_APPROVAL' || quote.status === 'CONVERTED') {
        throw fail(409, 'FL400409', '待审批或已转合同的报价不可新建版本')
      }
      quote.version = Number(quote.version || 1) + 1
      if (Array.isArray(payload.lines) && payload.lines.length) {
        quote.lines = payload.lines
      }
      if (payload.validUntil) {
        quote.validUntil = payload.validUntil
      }
      if (payload.remark !== undefined) {
        quote.remark = payload.remark
      }
      quote.status = 'DRAFT'
      quote.updatedAt = nowText()
      const view = quoteView(quote)
      quote.discountRate = view.discountRate
      quote.versions = [...(quote.versions || []), {
        version: quote.version,
        amount: view.total,
        discountRate: view.discountRate,
        status: 'DRAFT',
        createdAt: nowText(),
        note: payload.note || `版本 ${quote.version} 调整`
      }]
      pushTimeline(quote.accountId, 'QUOTE', `报价 ${quote.no} 新建版本 V${quote.version}`, `金额 ¥${view.total.toLocaleString()}。`, operator)
      return clone(quoteView(quote))
    }

    const submitQuoteMatch = pathname.match(/^\/api\/crm\/quotes\/([^/]+)\/submit$/)
    if (submitQuoteMatch && verb === 'POST') {
      const quote = state.quotes.find(item => item.id === submitQuoteMatch[1])
      if (!quote) {
        throw fail(404, 'FL400404', '报价单不存在')
      }
      if (quote.status !== 'DRAFT') {
        throw fail(409, 'FL400409', '仅草稿报价可提交审批')
      }
      quote.status = 'PENDING_APPROVAL'
      quote.updatedAt = nowText()
      const current = (quote.versions || []).find(item => item.version === quote.version)
      if (current) {
        current.status = 'PENDING_APPROVAL'
      }
      quote.versions = [...(quote.versions || []).map(item => item.version === quote.version
        ? { ...item, status: 'PENDING_APPROVAL' }
        : item)]
      pushTimeline(quote.accountId, 'QUOTE', `报价 ${quote.no} 提交审批`, `V${quote.version} 提交审批。`, operator)
      return clone(quoteView(quote))
    }

    const approveMatch = pathname.match(/^\/api\/crm\/quotes\/([^/]+)\/approve$/)
    if (approveMatch && verb === 'POST') {
      const quote = state.quotes.find(item => item.id === approveMatch[1])
      if (!quote) {
        throw fail(404, 'FL400404', '报价单不存在')
      }
      if (quote.status !== 'PENDING_APPROVAL') {
        throw fail(409, 'FL400409', '仅待审批报价可执行审批')
      }
      const decision = payload.decision === 'REJECT' ? 'REJECTED' : 'APPROVED'
      quote.status = decision
      quote.approval = {
        approver: operator,
        at: nowText(),
        comment: payload.comment || '',
        decision
      }
      quote.updatedAt = nowText()
      quote.versions = (quote.versions || []).map(item => item.version === quote.version
        ? { ...item, status: decision, note: payload.comment || item.note }
        : item)
      pushTimeline(quote.accountId, 'QUOTE', `报价 ${quote.no} ${decision === 'APPROVED' ? '审批通过' : '审批驳回'}`, payload.comment || '', operator)
      return clone(quoteView(quote))
    }

    const convertQuoteMatch = pathname.match(/^\/api\/crm\/quotes\/([^/]+)\/convert$/)
    if (convertQuoteMatch && verb === 'POST') {
      const quote = state.quotes.find(item => item.id === convertQuoteMatch[1])
      if (!quote) {
        throw fail(404, 'FL400404', '报价单不存在')
      }
      if (quote.status !== 'APPROVED') {
        throw fail(409, 'FL400409', '仅已批准的报价可转销售合同')
      }
      const view = quoteView(quote)
      const contract = {
        id: nextId('ctr'),
        no: `Ctr-${new Date().getFullYear()}-${String(state.contracts.length + 501).padStart(4, '0')}`,
        name: `${view.accountName} · ${quote.opportunityName || '销售'}合同`,
        accountId: quote.accountId,
        accountName: view.accountName,
        quoteId: quote.id,
        amount: view.total,
        status: 'PENDING_SIGN',
        owner: quote.owner || operator,
        paymentTerms: payload.paymentTerms || 'NET_60',
        startDate: payload.startDate || todayText(),
        endDate: payload.endDate || todayText(),
        signAt: '',
        signedBy: '',
        clientSigner: '',
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: payload.remark || `由报价 ${quote.no} V${quote.version} 转入。`
      }
      state.contracts.unshift(contract)
      quote.status = 'CONVERTED'
      quote.contractId = contract.id
      quote.updatedAt = nowText()
      pushTimeline(quote.accountId, 'CONTRACT', `报价 ${quote.no} 转销售合同`, `生成合同 ${contract.no}，金额 ¥${view.total.toLocaleString()}。`, operator)
      return clone(contractView(contract))
    }

    // ---------- 销售合同 ----------
    if (pathname === '/api/crm/contracts' && verb === 'GET') {
      let rows = state.contracts.map(contractView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [item.no, item.name, item.accountName, item.owner]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.accountId) {
        rows = rows.filter(item => item.accountId === query.accountId)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return {
        ...page,
        summary: {
          total: rows.length,
          pendingSign: rows.filter(item => item.status === 'PENDING_SIGN').length,
          active: rows.filter(item => ['SIGNED', 'ACTIVE'].includes(item.status)).length,
          totalAmount: round2(rows.reduce((total, item) => total + Number(item.amount || 0), 0)),
          expiring: rows.filter(item => item.daysToEnd >= 0 && item.daysToEnd <= 60).length
        }
      }
    }

    if (pathname === '/api/crm/contracts' && verb === 'POST') {
      const account = accountOf(payload.accountId)
      if (!account) {
        throw fail(400, 'FL400400', '请选择合同客户')
      }
      const contract = {
        id: nextId('ctr'),
        no: `Ctr-${new Date().getFullYear()}-${String(state.contracts.length + 501).padStart(4, '0')}`,
        name: requireText(payload.name, '请填写合同名称'),
        accountId: account.id,
        accountName: account.name,
        quoteId: payload.quoteId || '',
        amount: Number(payload.amount || 0),
        status: 'DRAFT',
        owner: payload.owner || operator,
        paymentTerms: payload.paymentTerms || 'NET_60',
        startDate: payload.startDate || todayText(),
        endDate: payload.endDate || todayText(),
        signAt: '',
        signedBy: '',
        clientSigner: '',
        createdAt: nowText(),
        updatedAt: nowText(),
        remark: payload.remark || ''
      }
      if (!(contract.amount > 0)) {
        throw fail(400, 'FL400400', '合同金额必须大于 0')
      }
      state.contracts.unshift(contract)
      return clone(contractView(contract))
    }

    const contractMatch = pathname.match(/^\/api\/crm\/contracts\/([^/]+)$/)
    if (contractMatch && verb === 'GET') {
      const contract = state.contracts.find(item => item.id === contractMatch[1])
      if (!contract) {
        throw fail(404, 'FL400404', '合同不存在')
      }
      const invoices = state.invoices.filter(item => item.contractId === contract.id)
      return clone({
        ...contractView(contract),
        invoices,
        account: accountOf(contract.accountId) || null,
        quote: state.quotes.find(item => item.id === contract.quoteId) || null
      })
    }

    const submitContractMatch = pathname.match(/^\/api\/crm\/contracts\/([^/]+)\/submit$/)
    if (submitContractMatch && verb === 'POST') {
      const contract = state.contracts.find(item => item.id === submitContractMatch[1])
      if (!contract) {
        throw fail(404, 'FL400404', '合同不存在')
      }
      if (contract.status !== 'DRAFT') {
        throw fail(409, 'FL400409', '仅草稿合同可提交签署')
      }
      contract.status = 'PENDING_SIGN'
      contract.updatedAt = nowText()
      pushTimeline(contract.accountId, 'CONTRACT', `合同 ${contract.no} 提交签署`, '已发起电子签署流程。', operator)
      return clone(contractView(contract))
    }

    const signMatch = pathname.match(/^\/api\/crm\/contracts\/([^/]+)\/sign$/)
    if (signMatch && verb === 'POST') {
      const contract = state.contracts.find(item => item.id === signMatch[1])
      if (!contract) {
        throw fail(404, 'FL400404', '合同不存在')
      }
      if (contract.status !== 'PENDING_SIGN') {
        throw fail(409, 'FL400409', '仅待签署合同可办理签署')
      }
      contract.status = 'SIGNED'
      contract.signAt = nowText()
      contract.signedBy = operator
      contract.clientSigner = payload.clientSigner || contract.clientSigner || ''
      contract.updatedAt = nowText()
      pushTimeline(contract.accountId, 'CONTRACT', `合同 ${contract.no} 已签署`, `客户签署人：${contract.clientSigner || '—'}。`, operator)
      return clone(contractView(contract))
    }

    const closeContractMatch = pathname.match(/^\/api\/crm\/contracts\/([^/]+)\/close$/)
    if (closeContractMatch && verb === 'POST') {
      const contract = state.contracts.find(item => item.id === closeContractMatch[1])
      if (!contract) {
        throw fail(404, 'FL400404', '合同不存在')
      }
      if (!['SIGNED', 'ACTIVE'].includes(contract.status)) {
        throw fail(409, 'FL400409', '仅已签署或履约中的合同可关闭')
      }
      contract.status = 'CLOSED'
      contract.updatedAt = nowText()
      return clone(contractView(contract))
    }

    throw fail(404, 'FL400404', `接口不存在：${verb} ${pathname}`)
  }

  return {
    handles: path => String(path).startsWith('/api/crm/'),
    handle,
    state
  }
}
