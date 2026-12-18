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

  function orderView(order) {
    const account = accountOf(order.accountId)
    const invoices = (order.invoiceIds || [])
      .map(id => state.invoices.find(item => item.id === id))
      .filter(Boolean)
    const shipments = order.shipments || []
    const returns = order.returns || []
    const sortedShipments = [...shipments].sort((a, b) => String(b.shippedAt).localeCompare(String(a.shippedAt)))
    const sortedReturns = [...returns].sort((a, b) => String(b.at).localeCompare(String(a.at)))
    return {
      ...order,
      accountName: order.accountName || account?.name || '',
      lineCount: (order.lines || []).length,
      invoiceCount: invoices.length,
      invoicedAmount: round2(invoices.reduce((total, item) => total + Number(item.amount || 0), 0)),
      outstandingAmount: round2(Math.max(0, Number(order.amount || 0) - Number(order.paidAmount || 0))),
      shipmentCount: shipments.length,
      returnCount: returns.length,
      latestShipment: sortedShipments[0] || null,
      latestReturn: sortedReturns[0] || null,
      invoices,
      shipments: sortedShipments,
      returns: sortedReturns
    }
  }

  function orderSummary(rows) {
    const open = rows.filter(item => !['COMPLETED', 'RETURNED', 'CANCELLED'].includes(item.status))
    return {
      total: rows.length,
      pendingConfirm: rows.filter(item => ['DRAFT', 'PENDING_CONFIRM'].includes(item.status)).length,
      confirmed: rows.filter(item => item.status === 'CONFIRMED').length,
      shipping: rows.filter(item => ['PARTIALLY_SHIPPED', 'SHIPPED'].includes(item.status)).length,
      received: rows.filter(item => item.status === 'RECEIVED').length,
      completed: rows.filter(item => item.status === 'COMPLETED').length,
      returned: rows.filter(item => item.status === 'RETURNED').length,
      open: open.length,
      totalAmount: round2(rows.reduce((total, item) => total + Number(item.amount || 0), 0)),
      paidAmount: round2(rows.reduce((total, item) => total + Number(item.paidAmount || 0), 0)),
      outstandingAmount: round2(rows.reduce((total, item) => total + Number(item.outstandingAmount || 0), 0)),
      overdue: rows.filter(item => item.paymentStatus === 'OVERDUE').length
    }
  }

  function orderDetail(order) {
    return {
      ...orderView(order),
      account: accountOf(order.accountId) || null,
      quote: state.quotes.find(item => item.id === order.quoteId) || null,
      contract: state.contracts.find(item => item.id === order.contractId) || null
    }
  }

  function memberView(member) {
    const campaignRows = state.campaignMembers.filter(item => item.memberId === member.id)
    return {
      ...member,
      campaignCount: campaignRows.length,
      convertedCampaignCount: campaignRows.filter(item => item.status === 'CONVERTED').length,
      levelLabel: member.level,
      pointsBalance: Number(member.points || 0)
    }
  }

  function memberSummary(rows) {
    return {
      total: rows.length,
      active: rows.filter(item => item.status === 'ACTIVE').length,
      inactive: rows.filter(item => item.status === 'INACTIVE').length,
      frozen: rows.filter(item => item.status === 'FROZEN').length,
      highLevel: rows.filter(item => ['GOLD', 'PLATINUM'].includes(item.level)).length,
      points: rows.reduce((total, item) => total + Number(item.points || 0), 0),
      totalSpend: round2(rows.reduce((total, item) => total + Number(item.totalSpend || 0), 0)),
      avgSpend: rows.length
        ? round2(rows.reduce((total, item) => total + Number(item.totalSpend || 0), 0) / rows.length)
        : 0
    }
  }

  function memberDetail(member) {
    const points = state.pointsLedger
      .filter(item => item.memberId === member.id)
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    const campaigns = state.campaignMembers
      .filter(item => item.memberId === member.id)
      .map(item => ({
        ...item,
        campaignName: state.campaigns.find(campaign => campaign.id === item.campaignId)?.name || '',
        campaignNo: state.campaigns.find(campaign => campaign.id === item.campaignId)?.no || ''
      }))
    const coupons = state.coupons
      .filter(item => !item.memberLevel || item.memberLevel === member.level)
      .map(couponView)
    return {
      ...memberView(member),
      account: member.accountId ? accountOf(member.accountId) || null : null,
      pointsLedger: points,
      campaigns,
      coupons,
      summary: {
        points: Number(member.points || 0),
        totalSpend: Number(member.totalSpend || 0),
        orderCount: Number(member.orderCount || 0),
        campaignCount: campaigns.length,
        convertedCampaignCount: campaigns.filter(item => item.status === 'CONVERTED').length,
        couponCount: coupons.length
      }
    }
  }

  function pointsSummary(rows) {
    return {
      total: rows.length,
      earn: rows.filter(item => item.type === 'EARN').reduce((total, item) => total + Math.abs(Number(item.points || 0)), 0),
      redeem: rows.filter(item => item.type === 'REDEEM').reduce((total, item) => total + Math.abs(Number(item.points || 0)), 0),
      adjust: rows.filter(item => item.type === 'ADJUST').reduce((total, item) => total + Number(item.points || 0), 0),
      expire: rows.filter(item => item.type === 'EXPIRE').reduce((total, item) => total + Math.abs(Number(item.points || 0)), 0),
      net: rows.reduce((total, item) => total + Number(item.points || 0), 0)
    }
  }

  function couponView(coupon) {
    const issued = Number(coupon.issued || 0)
    const used = Number(coupon.used || 0)
    return {
      ...coupon,
      issued,
      used,
      remaining: Math.max(0, issued - used),
      usedRate: issued > 0 ? round2(used / issued) : 0
    }
  }

  function couponSummary(rows) {
    const weekLater = new Date()
    weekLater.setDate(weekLater.getDate() + 7)
    const deadline = weekLater.toISOString().slice(0, 10)
    return {
      total: rows.length,
      active: rows.filter(item => item.status === 'ACTIVE').length,
      scheduled: rows.filter(item => item.status === 'SCHEDULED').length,
      issued: rows.reduce((total, item) => total + Number(item.issued || 0), 0),
      used: rows.reduce((total, item) => total + Number(item.used || 0), 0),
      expiring: rows.filter(item => item.status === 'ACTIVE' && item.validTo <= deadline).length
    }
  }

  function campaignView(campaign) {
    const segment = state.segments.find(item => item.id === campaign.segmentId)
    const cost = Number(campaign.cost || 0)
    const revenue = Number(campaign.revenue || 0)
    const memberCount = Number(campaign.memberCount || 0)
    const convertedCount = state.campaignMembers
      .filter(item => item.campaignId === campaign.id && item.status === 'CONVERTED').length
    return {
      ...campaign,
      segmentName: segment?.name || '',
      segmentNo: segment?.no || '',
      convertedCount,
      roi: cost > 0 ? round2((revenue - cost) / cost) : 0,
      conversionRate: memberCount > 0 ? round2(convertedCount / memberCount) : 0,
      remainingBudget: round2(Math.max(0, Number(campaign.budget || 0) - cost)),
      budgetUsedRate: Number(campaign.budget || 0) > 0 ? round2(cost / Number(campaign.budget)) : 0
    }
  }

  function campaignSummary(rows) {
    const cost = rows.reduce((total, item) => total + Number(item.cost || 0), 0)
    const revenue = rows.reduce((total, item) => total + Number(item.revenue || 0), 0)
    return {
      total: rows.length,
      running: rows.filter(item => item.status === 'RUNNING').length,
      scheduled: rows.filter(item => item.status === 'SCHEDULED').length,
      finished: rows.filter(item => item.status === 'FINISHED').length,
      budget: round2(rows.reduce((total, item) => total + Number(item.budget || 0), 0)),
      cost: round2(cost),
      revenue: round2(revenue),
      roi: cost > 0 ? round2((revenue - cost) / cost) : 0,
      orderCount: rows.reduce((total, item) => total + Number(item.orderCount || 0), 0),
      memberCount: rows.reduce((total, item) => total + Number(item.memberCount || 0), 0)
    }
  }

  function campaignDetail(campaign) {
    const view = campaignView(campaign)
    const members = state.campaignMembers
      .filter(item => item.campaignId === campaign.id)
      .map(item => ({
        ...item,
        member: state.members.find(member => member.id === item.memberId) || null
      }))
    return {
      ...view,
      members,
      segment: state.segments.find(item => item.id === campaign.segmentId) || null,
      metrics: {
        budget: Number(view.budget || 0),
        cost: Number(view.cost || 0),
        revenue: Number(view.revenue || 0),
        roi: view.roi,
        conversionRate: view.conversionRate,
        orderCount: Number(view.orderCount || 0),
        leadCount: Number(view.leadCount || 0),
        memberCount: Number(view.memberCount || 0),
        convertedCount: view.convertedCount,
        remainingBudget: view.remainingBudget
      }
    }
  }

  function segmentView(segment) {
    return {
      ...segment,
      criteria: {
        levels: segment.criteria?.levels || [],
        tags: segment.criteria?.tags || [],
        regions: segment.criteria?.regions || [],
        minSpend: Number(segment.criteria?.minSpend || 0),
        lastActiveDays: Number(segment.criteria?.lastActiveDays || 0)
      }
    }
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

    // ---------- 订单与履约 ----------
    if (pathname === '/api/crm/orders' && verb === 'GET') {
      let rows = state.orders.map(orderView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.accountName, item.owner, item.contactName
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.paymentStatus && query.paymentStatus !== 'ALL') {
        rows = rows.filter(item => item.paymentStatus === query.paymentStatus)
      }
      if (query.source && query.source !== 'ALL') {
        rows = rows.filter(item => item.source === query.source)
      }
      if (query.accountId) {
        rows = rows.filter(item => item.accountId === query.accountId)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return { ...page, summary: orderSummary(rows) }
    }

    if (pathname === '/api/crm/orders' && verb === 'POST') {
      const account = accountOf(payload.accountId)
      if (!account) {
        throw fail(400, 'FL400400', '请选择订单客户')
      }
      const lines = (payload.lines || []).filter(line => line.itemName)
      if (!lines.length) {
        throw fail(400, 'FL400400', '订单至少需要一条行项目')
      }
      const taxRate = Number(payload.taxRate ?? 0.06)
      const net = round2(lines.reduce((total, line) => total + lineAmountOf(line), 0))
      const order = {
        id: nextId('ord'),
        no: `SO-${new Date().getFullYear()}-${String(state.orders.length + 701).padStart(4, '0')}`,
        name: payload.name || `${account.name} · 销售订单`,
        accountId: account.id,
        accountName: account.name,
        source: 'MANUAL',
        quoteId: '',
        contractId: '',
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        owner: payload.owner || operator,
        taxRate,
        amount: round2(net * (1 + taxRate)),
        paidAmount: 0,
        orderDate: payload.orderDate || todayText(),
        expectedDeliveryDate: payload.expectedDeliveryDate || todayText(),
        contactName: payload.contactName || '',
        contactPhone: payload.contactPhone || '',
        shippingAddress: payload.shippingAddress || account.address || '',
        lines: lines.map((line, index) => ({
          id: `ol_${Date.now()}_${index}`,
          itemName: line.itemName,
          spec: line.spec || '',
          unit: line.unit || '项',
          quantity: Number(line.quantity || 1),
          unitPrice: Number(line.unitPrice || 0),
          discountRate: Number(line.discountRate || 0)
        })),
        shipments: [],
        returns: [],
        invoiceIds: [],
        remark: payload.remark || '',
        createdAt: nowText(),
        updatedAt: nowText()
      }
      if (!(order.amount > 0)) {
        throw fail(400, 'FL400400', '订单金额必须大于 0')
      }
      state.orders.unshift(order)
      pushTimeline(order.accountId, 'CONTRACT', `创建销售订单 ${order.no}`, `${order.name}，金额 ¥${order.amount.toLocaleString()}。`, operator)
      return clone(orderView(order))
    }

    if (pathname === '/api/crm/orders/from-quote' && verb === 'POST') {
      const quote = state.quotes.find(item => item.id === payload.quoteId)
      if (!quote) {
        throw fail(400, 'FL400400', '请选择要转入订单的报价单')
      }
      if (!['APPROVED', 'CONVERTED'].includes(quote.status)) {
        throw fail(409, 'FL400409', '仅已批准或已转合同的报价可转入订单')
      }
      const view = quoteView(quote)
      const order = {
        id: nextId('ord'),
        no: `SO-${new Date().getFullYear()}-${String(state.orders.length + 701).padStart(4, '0')}`,
        name: `${view.accountName} · ${quote.opportunityName || '报价'}订单`,
        accountId: quote.accountId,
        accountName: view.accountName,
        source: 'QUOTE',
        quoteId: quote.id,
        contractId: quote.contractId || '',
        status: 'PENDING_CONFIRM',
        paymentStatus: 'UNPAID',
        owner: quote.owner || operator,
        taxRate: Number(quote.taxRate || 0),
        amount: view.total,
        paidAmount: 0,
        orderDate: todayText(),
        expectedDeliveryDate: payload.expectedDeliveryDate || todayText(),
        contactName: payload.contactName || accountOf(quote.accountId)?.contacts?.[0]?.name || '',
        contactPhone: payload.contactPhone || accountOf(quote.accountId)?.contacts?.[0]?.phone || '',
        shippingAddress: payload.shippingAddress || accountOf(quote.accountId)?.address || '',
        lines: (quote.lines || []).map((line, index) => ({
          id: `ol_${Date.now()}_${index}`,
          itemName: line.itemName,
          spec: line.spec || '',
          unit: line.unit || '项',
          quantity: Number(line.quantity || 1),
          unitPrice: Number(line.unitPrice || 0),
          discountRate: Number(line.discountRate || 0)
        })),
        shipments: [],
        returns: [],
        invoiceIds: [],
        remark: payload.remark || `由报价 ${quote.no} V${quote.version} 转入。`,
        createdAt: nowText(),
        updatedAt: nowText()
      }
      state.orders.unshift(order)
      pushTimeline(order.accountId, 'CONTRACT', `报价 ${quote.no} 转销售订单`, `生成订单 ${order.no}，金额 ¥${order.amount.toLocaleString()}。`, operator)
      return clone(orderView(order))
    }

    if (pathname === '/api/crm/orders/from-contract' && verb === 'POST') {
      const contract = state.contracts.find(item => item.id === payload.contractId)
      if (!contract) {
        throw fail(400, 'FL400400', '请选择要转入订单的销售合同')
      }
      if (!['SIGNED', 'ACTIVE', 'CLOSED'].includes(contract.status)) {
        throw fail(409, 'FL400409', '仅已签署、履约中或已关闭的合同可转入订单')
      }
      const taxRate = Number(payload.taxRate ?? 0.06)
      const net = round2(Number(contract.amount || 0) / (1 + taxRate))
      const order = {
        id: nextId('ord'),
        no: `SO-${new Date().getFullYear()}-${String(state.orders.length + 701).padStart(4, '0')}`,
        name: `${contract.name} · 履约订单`,
        accountId: contract.accountId,
        accountName: contract.accountName || accountOf(contract.accountId)?.name || '',
        source: 'CONTRACT',
        quoteId: contract.quoteId || '',
        contractId: contract.id,
        status: 'PENDING_CONFIRM',
        paymentStatus: 'UNPAID',
        owner: contract.owner || operator,
        taxRate,
        amount: Number(contract.amount || 0),
        paidAmount: 0,
        orderDate: todayText(),
        expectedDeliveryDate: payload.expectedDeliveryDate || contract.endDate || todayText(),
        contactName: payload.contactName || accountOf(contract.accountId)?.contacts?.[0]?.name || '',
        contactPhone: payload.contactPhone || accountOf(contract.accountId)?.contacts?.[0]?.phone || '',
        shippingAddress: payload.shippingAddress || accountOf(contract.accountId)?.address || '',
        lines: [{
          id: `ol_${Date.now()}_1`,
          itemName: `${contract.name} · 履约标的`,
          spec: '按合同范围交付',
          unit: '项',
          quantity: 1,
          unitPrice: net,
          discountRate: 0
        }],
        shipments: [],
        returns: [],
        invoiceIds: [],
        remark: payload.remark || `由销售合同 ${contract.no} 转入。`,
        createdAt: nowText(),
        updatedAt: nowText()
      }
      state.orders.unshift(order)
      pushTimeline(order.accountId, 'CONTRACT', `合同 ${contract.no} 转销售订单`, `生成订单 ${order.no}，金额 ¥${order.amount.toLocaleString()}。`, operator)
      return clone(orderView(order))
    }

    const orderMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)$/)
    if (orderMatch && verb === 'GET') {
      const order = state.orders.find(item => item.id === orderMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      return clone(orderDetail(order))
    }

    const orderConfirmMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/confirm$/)
    if (orderConfirmMatch && verb === 'POST') {
      const order = state.orders.find(item => item.id === orderConfirmMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      if (!['DRAFT', 'PENDING_CONFIRM'].includes(order.status)) {
        throw fail(409, 'FL400409', '仅草稿或待确认订单可执行确认')
      }
      order.status = 'CONFIRMED'
      order.updatedAt = nowText()
      pushTimeline(order.accountId, 'CONTRACT', `订单 ${order.no} 已确认`, '订单进入待发货状态。', operator)
      return clone(orderView(order))
    }

    const orderShipMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/ship$/)
    if (orderShipMatch && verb === 'POST') {
      const order = state.orders.find(item => item.id === orderShipMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      if (!['CONFIRMED', 'PARTIALLY_SHIPPED'].includes(order.status)) {
        throw fail(409, 'FL400409', '仅已确认或部分发货订单可执行发货')
      }
      const carrier = requireText(payload.carrier, '请填写承运商')
      const trackingNo = requireText(payload.trackingNo, '请填写运单号')
      const shipment = {
        id: nextId('shp'),
        no: `SHIP-${new Date().getFullYear()}-${String((order.shipments || []).length + 1).padStart(3, '0')}`,
        carrier,
        trackingNo,
        quantity: Number(payload.quantity || 1),
        receiver: payload.receiver || order.contactName || '',
        shippedAt: payload.shippedAt ? `${payload.shippedAt}T09:20:00` : nowText(),
        signedAt: '',
        status: 'IN_TRANSIT',
        note: payload.note || ''
      }
      order.shipments = [...(order.shipments || []), shipment]
      order.status = 'SHIPPED'
      order.updatedAt = nowText()
      pushTimeline(order.accountId, 'INVOICE', `订单 ${order.no} 已发货`, `${carrier} · ${trackingNo}。`, operator)
      return clone(orderView(order))
    }

    const orderReceiveMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/receive$/)
    if (orderReceiveMatch && verb === 'POST') {
      const order = state.orders.find(item => item.id === orderReceiveMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      if (!['SHIPPED', 'PARTIALLY_SHIPPED'].includes(order.status)) {
        throw fail(409, 'FL400409', '仅已发货订单可办理签收')
      }
      order.status = 'RECEIVED'
      order.shipments = (order.shipments || []).map(item => item.status === 'IN_TRANSIT'
        ? { ...item, status: 'SIGNED', signedAt: nowText() }
        : item)
      order.updatedAt = nowText()
      pushTimeline(order.accountId, 'CONTRACT', `订单 ${order.no} 已签收`, `签收人：${payload.receiver || order.contactName || '—'}。`, operator)
      return clone(orderView(order))
    }

    const orderReturnMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/return$/)
    if (orderReturnMatch && verb === 'POST') {
      const order = state.orders.find(item => item.id === orderReturnMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      if (!['SHIPPED', 'RECEIVED', 'COMPLETED'].includes(order.status)) {
        throw fail(409, 'FL400409', '仅已发货、已签收或已完成订单可发起退货')
      }
      const reason = requireText(payload.reason, '请填写退货原因')
      const record = {
        id: nextId('ret'),
        no: `RTN-${new Date().getFullYear()}-${String((order.returns || []).length + 1).padStart(4, '0')}`,
        reason,
        quantity: Number(payload.quantity || 1),
        amount: Number(payload.amount || order.amount),
        status: 'COMPLETED',
        at: nowText(),
        note: payload.note || ''
      }
      order.returns = [...(order.returns || []), record]
      order.status = 'RETURNED'
      order.updatedAt = nowText()
      pushTimeline(order.accountId, 'CONTRACT', `订单 ${order.no} 已退货`, reason, operator)
      return clone(orderView(order))
    }

    const orderInvoiceCandidatesMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/invoice-candidates$/)
    if (orderInvoiceCandidatesMatch && verb === 'GET') {
      const order = state.orders.find(item => item.id === orderInvoiceCandidatesMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      const linked = new Set(order.invoiceIds || [])
      const invoices = state.invoices
        .filter(item => item.accountId === order.accountId)
        .map(item => ({
          ...item,
          linked: linked.has(item.id),
          contractNo: state.contracts.find(contract => contract.id === item.contractId)?.no || ''
        }))
      return clone(invoices)
    }

    const orderInvoicesMatch = pathname.match(/^\/api\/crm\/orders\/([^/]+)\/invoices$/)
    if (orderInvoicesMatch && verb === 'POST') {
      const order = state.orders.find(item => item.id === orderInvoicesMatch[1])
      if (!order) {
        throw fail(404, 'FL400404', '订单不存在')
      }
      const invoiceIds = Array.isArray(payload.invoiceIds) ? payload.invoiceIds : []
      const invoices = invoiceIds
        .map(id => state.invoices.find(item => item.id === id))
        .filter(Boolean)
      if (invoiceIds.length && invoices.length !== invoiceIds.length) {
        throw fail(400, 'FL400400', '存在无效的发票编号')
      }
      order.invoiceIds = invoices.map(item => item.id)
      const paidAmount = round2(invoices.reduce((total, item) => total + Number(item.paidAmount || 0), 0))
      order.paidAmount = Math.min(paidAmount, order.amount)
      if (order.paidAmount >= order.amount) {
        order.paymentStatus = 'PAID'
      } else if (invoices.some(item => item.status === 'OVERDUE')) {
        order.paymentStatus = 'OVERDUE'
      } else if (order.paidAmount > 0) {
        order.paymentStatus = 'PARTIAL'
      } else {
        order.paymentStatus = 'UNPAID'
      }
      order.updatedAt = nowText()
      pushTimeline(order.accountId, 'INVOICE', `订单 ${order.no} 发票关联更新`, `已关联 ${invoices.length} 张发票。`, operator)
      return clone(orderDetail(order))
    }

    // ---------- 会员与营销 ----------
    if (pathname === '/api/crm/members' && verb === 'GET') {
      let rows = state.members.map(memberView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.phone, item.email, item.owner, item.region
        ]))
      }
      if (query.level && query.level !== 'ALL') {
        rows = rows.filter(item => item.level === query.level)
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      rows.sort((a, b) => String(b.lastActiveAt).localeCompare(String(a.lastActiveAt)))
      const page = paginate(rows, query)
      return { ...page, summary: memberSummary(rows) }
    }

    if (pathname === '/api/crm/members' && verb === 'POST') {
      const name = requireText(payload.name, '请填写会员姓名')
      const phone = requireText(payload.phone, '请填写会员手机号')
      if (state.members.some(item => item.phone === phone)) {
        throw fail(409, 'FL400409', '该手机号已注册会员')
      }
      const member = {
        id: nextId('mem'),
        no: `MBR-${new Date().getFullYear()}-${String(state.members.length + 1001).padStart(4, '0')}`,
        name,
        phone,
        email: payload.email || '',
        level: payload.level || 'NORMAL',
        status: payload.status || 'ACTIVE',
        points: Number(payload.points || 0),
        totalSpend: 0,
        orderCount: 0,
        joinDate: payload.joinDate || todayText(),
        birthday: payload.birthday || '',
        region: payload.region || '',
        owner: payload.owner || operator,
        accountId: payload.accountId || '',
        tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean) : [],
        preferredChannel: payload.preferredChannel || 'WECHAT',
        lastActiveAt: nowText(),
        remark: payload.remark || '',
        createdAt: nowText(),
        updatedAt: nowText()
      }
      state.members.unshift(member)
      return clone(memberView(member))
    }

    const memberPointsMatch = pathname.match(/^\/api\/crm\/members\/([^/]+)\/points$/)
    if (memberPointsMatch && verb === 'POST') {
      const member = state.members.find(item => item.id === memberPointsMatch[1])
      if (!member) {
        throw fail(404, 'FL400404', '会员不存在')
      }
      if (member.status === 'FROZEN') {
        throw fail(409, 'FL400409', '已冻结会员不可调整积分')
      }
      const type = payload.type || 'ADJUST'
      const raw = Number(payload.points || 0)
      if (!raw) {
        throw fail(400, 'FL400400', '请填写积分变动值')
      }
      const delta = type === 'EARN' ? Math.abs(raw) : (type === 'ADJUST' ? raw : -Math.abs(raw))
      const balance = Number(member.points || 0) + delta
      if (balance < 0) {
        throw fail(409, 'FL400409', '积分余额不足，无法完成本次扣减')
      }
      member.points = balance
      member.updatedAt = nowText()
      const entry = {
        id: nextId('pts'),
        memberId: member.id,
        memberName: member.name,
        type,
        points: delta,
        balance,
        source: payload.source || '人工调整',
        refNo: payload.refNo || '',
        at: nowText(),
        note: payload.note || ''
      }
      state.pointsLedger.unshift(entry)
      return clone({ member: memberView(member), entry })
    }

    const memberMatch = pathname.match(/^\/api\/crm\/members\/([^/]+)$/)
    if (memberMatch) {
      const member = state.members.find(item => item.id === memberMatch[1])
      if (!member) {
        throw fail(404, 'FL400404', '会员不存在')
      }
      if (verb === 'GET') {
        return clone(memberDetail(member))
      }
      if (verb === 'PUT') {
        ;['name', 'phone', 'email', 'level', 'status', 'birthday', 'region', 'owner', 'remark', 'preferredChannel'].forEach(field => {
          if (payload[field] !== undefined) {
            member[field] = payload[field]
          }
        })
        if (payload.tags !== undefined) {
          member.tags = (payload.tags || []).filter(Boolean)
        }
        member.updatedAt = nowText()
        return clone(memberView(member))
      }
    }

    if (pathname === '/api/crm/points' && verb === 'GET') {
      let rows = state.pointsLedger.map(item => ({ ...item }))
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.memberName, item.source, item.refNo, item.note
        ]))
      }
      if (query.type && query.type !== 'ALL') {
        rows = rows.filter(item => item.type === query.type)
      }
      if (query.memberId) {
        rows = rows.filter(item => item.memberId === query.memberId)
      }
      rows.sort((a, b) => String(b.at).localeCompare(String(a.at)))
      const page = paginate(rows, query)
      return { ...page, summary: pointsSummary(rows) }
    }

    if (pathname === '/api/crm/coupons' && verb === 'GET') {
      let rows = state.coupons.map(couponView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.code, item.name, item.memberLevel
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.type && query.type !== 'ALL') {
        rows = rows.filter(item => item.type === query.type)
      }
      rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const page = paginate(rows, query)
      return { ...page, summary: couponSummary(rows) }
    }

    if (pathname === '/api/crm/coupons' && verb === 'POST') {
      const code = requireText(payload.code, '请填写优惠券码').toUpperCase()
      if (state.coupons.some(item => item.code.toUpperCase() === code)) {
        throw fail(409, 'FL400409', '优惠券码已存在')
      }
      const coupon = {
        id: nextId('cpn'),
        code,
        name: requireText(payload.name, '请填写优惠券名称'),
        type: payload.type || 'AMOUNT',
        value: Number(payload.value || 0),
        threshold: Number(payload.threshold || 0),
        status: payload.status || 'ACTIVE',
        issued: 0,
        used: 0,
        validFrom: payload.validFrom || todayText(),
        validTo: payload.validTo || todayText(),
        memberLevel: payload.memberLevel || '',
        campaignId: payload.campaignId || '',
        createdAt: nowText()
      }
      state.coupons.unshift(coupon)
      return clone(couponView(coupon))
    }

    if (pathname === '/api/crm/campaigns' && verb === 'GET') {
      let rows = state.campaigns.map(campaignView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.owner, item.goal
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      if (query.type && query.type !== 'ALL') {
        rows = rows.filter(item => item.type === query.type)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      const page = paginate(rows, query)
      return { ...page, summary: campaignSummary(rows) }
    }

    if (pathname === '/api/crm/campaigns' && verb === 'POST') {
      const budget = Number(payload.budget || 0)
      if (!(budget > 0)) {
        throw fail(400, 'FL400400', '活动预算必须大于 0')
      }
      const campaign = {
        id: nextId('cmp'),
        no: `CMP-${new Date().getFullYear()}-${String(state.campaigns.length + 201).padStart(4, '0')}`,
        name: requireText(payload.name, '请填写活动名称'),
        type: payload.type || 'PROMOTION',
        status: 'DRAFT',
        channel: payload.channel || 'WECHAT',
        segmentId: payload.segmentId || '',
        budget,
        cost: 0,
        revenue: 0,
        orderCount: 0,
        leadCount: 0,
        memberCount: Number(payload.memberCount || 0),
        startDate: payload.startDate || todayText(),
        endDate: payload.endDate || todayText(),
        owner: payload.owner || operator,
        goal: payload.goal || '',
        createdAt: nowText(),
        updatedAt: nowText()
      }
      state.campaigns.unshift(campaign)
      return clone(campaignView(campaign))
    }

    const campaignMembersMatch = pathname.match(/^\/api\/crm\/campaigns\/([^/]+)\/members$/)
    if (campaignMembersMatch && verb === 'GET') {
      const campaign = state.campaigns.find(item => item.id === campaignMembersMatch[1])
      if (!campaign) {
        throw fail(404, 'FL400404', '营销活动不存在')
      }
      const rows = state.campaignMembers.filter(item => item.campaignId === campaign.id)
      return clone(rows)
    }

    const campaignStatusMatch = pathname.match(/^\/api\/crm\/campaigns\/([^/]+)\/status$/)
    if (campaignStatusMatch && verb === 'POST') {
      const campaign = state.campaigns.find(item => item.id === campaignStatusMatch[1])
      if (!campaign) {
        throw fail(404, 'FL400404', '营销活动不存在')
      }
      const status = String(payload.status || '').toUpperCase()
      if (!['DRAFT', 'SCHEDULED', 'RUNNING', 'PAUSED', 'FINISHED'].includes(status)) {
        throw fail(400, 'FL400400', '未知的活动状态')
      }
      campaign.status = status
      campaign.updatedAt = nowText()
      return clone(campaignView(campaign))
    }

    const campaignMatch = pathname.match(/^\/api\/crm\/campaigns\/([^/]+)$/)
    if (campaignMatch && verb === 'GET') {
      const campaign = state.campaigns.find(item => item.id === campaignMatch[1])
      if (!campaign) {
        throw fail(404, 'FL400404', '营销活动不存在')
      }
      return clone(campaignDetail(campaign))
    }

    if (pathname === '/api/crm/segments' && verb === 'GET') {
      let rows = state.segments.map(segmentView)
      if (query.keyword) {
        rows = rows.filter(item => includesKeyword(query.keyword, [
          item.no, item.name, item.description, item.owner
        ]))
      }
      if (query.status && query.status !== 'ALL') {
        rows = rows.filter(item => item.status === query.status)
      }
      rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      return {
        items: rows,
        total: rows.length,
        summary: {
          total: rows.length,
          active: rows.filter(item => item.status === 'ACTIVE').length,
          memberCount: rows.reduce((total, item) => total + Number(item.memberCount || 0), 0),
          avgSize: rows.length
            ? Math.round(rows.reduce((total, item) => total + Number(item.memberCount || 0), 0) / rows.length)
            : 0
        }
      }
    }

    if (pathname === '/api/crm/segments' && verb === 'POST') {
      const criteria = payload.criteria || {}
      const segment = {
        id: nextId('seg'),
        no: `SEG-${new Date().getFullYear()}-${String(state.segments.length + 101).padStart(4, '0')}`,
        name: requireText(payload.name, '请填写客群名称'),
        description: payload.description || '',
        owner: payload.owner || operator,
        status: payload.status || 'ACTIVE',
        memberCount: Number(payload.memberCount || 0),
        criteria: {
          levels: Array.isArray(criteria.levels) ? criteria.levels : [],
          tags: Array.isArray(criteria.tags) ? criteria.tags : [],
          regions: Array.isArray(criteria.regions) ? criteria.regions : [],
          minSpend: Number(criteria.minSpend || 0),
          lastActiveDays: Number(criteria.lastActiveDays || 0)
        },
        createdAt: nowText(),
        updatedAt: nowText()
      }
      state.segments.unshift(segment)
      return clone(segmentView(segment))
    }

    const segmentMatch = pathname.match(/^\/api\/crm\/segments\/([^/]+)$/)
    if (segmentMatch && verb === 'GET') {
      const segment = state.segments.find(item => item.id === segmentMatch[1])
      if (!segment) {
        throw fail(404, 'FL400404', '客群不存在')
      }
      return clone(segmentView(segment))
    }

    throw fail(404, 'FL400404', `接口不存在：${verb} ${pathname}`)
  }

  return {
    handles: path => String(path).startsWith('/api/crm/'),
    handle,
    state
  }
}
