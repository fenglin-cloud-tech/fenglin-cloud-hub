// 真实接口适配层：/api/bi/** 契约（ecosystem/contracts/openapi/bi.yaml）由后端产出，
// 契约未就绪时按 REST 约定实现，所有字段映射集中在此文件，页面组件只消费统一的视图模型。

function listOf(payload) {
  if (Array.isArray(payload)) {
    return payload
  }
  if (!payload || typeof payload !== 'object') {
    return []
  }
  return payload.items || payload.content || payload.records || payload.list || []
}

function pageOf(payload, fallbackSize = 12) {
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length, page: 1, size: payload.length }
  }
  const items = listOf(payload)
  return {
    items,
    total: Number(payload?.total ?? payload?.totalElements ?? items.length),
    page: Number(payload?.page ?? payload?.pageNo ?? 1),
    size: Number(payload?.size ?? payload?.pageSize ?? fallbackSize)
  }
}

function text(value, fallback = '') {
  return value === null || value === undefined ? fallback : String(value)
}

function numberOr(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeFilterOptions(payload, defaults = {}) {
  const options = payload?.filterOptions || payload?.filters || {}
  return {
    periods: options.periods || ['2026-12', '2026-11', '2026-10', '2026Q4'],
    orgs: options.orgs || ['集团', '华东大区', '华南大区', '北方大区', '西部大区'],
    regions: options.regions || ['全部', '华东', '华南', '华北', '西部']
  }
}

export function toDashboardPage(payload) {
  const page = pageOf(payload)
  return {
    ...page,
    items: page.items.map(item => ({
      id: text(item.id),
      code: text(item.code),
      name: text(item.name, '未命名驾驶舱'),
      domain: text(item.domain, '未分类'),
      description: text(item.description),
      status: text(item.status, 'DRAFT').toUpperCase(),
      owner: text(item.owner),
      ownerDept: text(item.ownerDept),
      updatedAt: text(item.updatedAt),
      publishedAt: text(item.publishedAt),
      refreshAt: text(item.refreshAt || item.updatedAt),
      cadence: text(item.cadence || item.refreshCadence),
      kpiCount: numberOr(item.kpiCount, Array.isArray(item.kpis) ? item.kpis.length : 0),
      chartCount: numberOr(item.chartCount, Array.isArray(item.charts) ? item.charts.length : 3)
    }))
  }
}

function normalizeKpi(item = {}, index = 0) {
  return {
    key: text(item.key || item.code, `kpi_${index}`),
    label: text(item.label || item.name, '未命名指标'),
    value: numberOr(item.value ?? item.actual),
    format: text(item.format || item.valueType, 'number'),
    target: numberOr(item.target, 0),
    delta: numberOr(item.delta ?? item.growthRate),
    status: text(item.status, 'flat'),
    hint: text(item.hint || item.description),
    trend: (item.trend || item.trendValues || []).map(value => numberOr(value))
  }
}

function normalizeSeries(item = {}) {
  return {
    name: text(item.name, '系列'),
    color: text(item.color, '#4ee1c1'),
    values: (item.values || item.data || []).map(value => numberOr(value))
  }
}

function normalizeChart(raw, fallback = {}) {
  const type = text(raw?.type || fallback.type, 'line').toLowerCase()
  if (type === 'bar' || type === 'column') {
    return {
      title: text(raw?.title || fallback.title, '分布'),
      subtitle: text(raw?.subtitle),
      items: (raw?.items || raw?.values || fallback.items || []).map(item => ({
        label: text(item.label || item.name),
        value: numberOr(item.value)
      }))
    }
  }
  if (type === 'pie' || type === 'donut') {
    return {
      title: text(raw?.title || fallback.title, '结构'),
      subtitle: text(raw?.subtitle),
      items: (raw?.items || raw?.values || fallback.items || []).map((item, index) => ({
        label: text(item.label || item.name),
        value: numberOr(item.value),
        color: text(item.color, ['#4ee1c1', '#f5b45c', '#7aa2ff', '#f0709a', '#8b9bb4'][index % 5])
      }))
    }
  }
  return {
    title: text(raw?.title || fallback.title, '趋势'),
    subtitle: text(raw?.subtitle),
    labels: raw?.labels || fallback.labels || [],
    series: (raw?.series || fallback.series || []).map(normalizeSeries)
  }
}

export function toDashboardDetail(payload) {
  if (!payload) {
    return null
  }
  const charts = Array.isArray(payload.charts) ? payload.charts : []
  const trendRaw = charts.find(item => ['line', 'area', 'trend'].includes(text(item.type).toLowerCase()))
  const barRaw = charts.find(item => ['bar', 'column'].includes(text(item.type).toLowerCase()))
  const donutRaw = charts.find(item => ['pie', 'donut'].includes(text(item.type).toLowerCase()))
  const table = payload.table || payload.detailTable || {}
  return {
    id: text(payload.id),
    code: text(payload.code),
    name: text(payload.name, '未命名驾驶舱'),
    domain: text(payload.domain, '未分类'),
    description: text(payload.description),
    status: text(payload.status, 'DRAFT').toUpperCase(),
    owner: text(payload.owner),
    ownerDept: text(payload.ownerDept),
    updatedAt: text(payload.updatedAt),
    publishedAt: text(payload.publishedAt),
    refreshAt: text(payload.refreshAt || payload.updatedAt),
    cadence: text(payload.cadence || payload.refreshCadence),
    filterOptions: normalizeFilterOptions(payload),
    appliedFilters: {
      period: text(payload.appliedFilters?.period, payload.filterOptions?.periods?.[0] || '2026-12'),
      org: text(payload.appliedFilters?.org, payload.filterOptions?.orgs?.[0] || '集团'),
      region: text(payload.appliedFilters?.region, '全部')
    },
    kpis: (payload.kpis || []).map(normalizeKpi),
    trend: normalizeChart(trendRaw, payload.trend || { type: 'line' }),
    bar: normalizeChart(barRaw, { ...(payload.bar || {}), type: 'bar' }),
    donut: normalizeChart(donutRaw, { ...(payload.donut || {}), type: 'donut' }),
    table: {
      title: text(table.title, '重点明细'),
      subtitle: text(table.subtitle),
      columns: (table.columns || []).map(column => ({
        key: text(column.key),
        label: text(column.label, column.key),
        format: text(column.format, 'text')
      })),
      rows: table.rows || []
    },
    insight: payload.insight || payload.insights || []
  }
}

export function toDatasetList(payload) {
  return {
    items: listOf(payload).map(item => ({
      id: text(item.id),
      name: text(item.name, '未命名数据集'),
      domain: text(item.domain),
      description: text(item.description),
      owner: text(item.owner),
      updatedAt: text(item.updatedAt),
      rowCount: numberOr(item.rowCount),
      dimensionCount: numberOr(item.dimensionCount, (item.dimensions || []).length),
      measureCount: numberOr(item.measureCount, (item.measures || []).length),
      dimensions: item.dimensions || [],
      measures: item.measures || []
    })),
    total: Number(payload?.total ?? listOf(payload).length)
  }
}

export function toQueryResult(payload) {
  if (!payload) {
    return null
  }
  return {
    datasetId: text(payload.datasetId),
    datasetName: text(payload.datasetName),
    columns: (payload.columns || []).map(column => ({
      key: text(column.key || column.field),
      label: text(column.label || column.title || column.key),
      type: text(column.type, 'dimension'),
      format: text(column.format, 'text'),
      aggregation: text(column.aggregation)
    })),
    rows: payload.rows || payload.items || [],
    totals: payload.totals || {},
    sourceRows: numberOr(payload.sourceRows ?? payload.total, (payload.rows || []).length),
    groupCount: numberOr(payload.groupCount, (payload.rows || []).length),
    elapsedMs: numberOr(payload.elapsedMs, 0)
  }
}

export function toReportPage(payload) {
  const page = pageOf(payload)
  return {
    ...page,
    items: page.items.map(toReport)
  }
}

export function toReport(payload = {}) {
  return {
    id: text(payload.id),
    name: text(payload.name, '未命名报表'),
    description: text(payload.description),
    datasetId: text(payload.datasetId),
    datasetName: text(payload.datasetName),
    owner: text(payload.owner),
    updatedAt: text(payload.updatedAt),
    query: payload.query || { dimensions: [], measures: [], filters: [], sorts: [], limit: 100 },
    subscriptions: (payload.subscriptions || []).map(toSubscription),
    subscriptionCount: numberOr(payload.subscriptionCount, (payload.subscriptions || []).length)
  }
}

export function toSubscription(payload = {}) {
  return {
    id: text(payload.id),
    frequency: text(payload.frequency, 'DAILY').toUpperCase(),
    time: text(payload.time, '09:00'),
    recipients: text(payload.recipients),
    format: text(payload.format, 'CSV').toUpperCase(),
    status: text(payload.status, 'ACTIVE').toUpperCase(),
    createdAt: text(payload.createdAt)
  }
}

export function toMetricPage(payload) {
  const page = pageOf(payload)
  return {
    ...page,
    items: page.items.map(toMetricSummary)
  }
}

export function toMetricSummary(payload = {}) {
  return {
    id: text(payload.id),
    code: text(payload.code),
    name: text(payload.name, '未命名指标'),
    english: text(payload.english),
    domain: text(payload.domain, '未分类'),
    type: text(payload.type, 'ATOMIC').toUpperCase(),
    unit: text(payload.unit),
    status: text(payload.status, 'DRAFT').toUpperCase(),
    owner: text(payload.owner),
    ownerDept: text(payload.ownerDept),
    version: text(payload.version),
    updatedAt: text(payload.updatedAt),
    freshness: text(payload.freshness),
    qualityScore: numberOr(payload.qualityScore),
    definition: text(payload.definition),
    tags: payload.tags || []
  }
}

export function toMetricDetail(payload) {
  if (!payload) {
    return null
  }
  return {
    ...toMetricSummary(payload),
    steward: text(payload.steward),
    caliber: text(payload.caliber),
    formula: text(payload.formula),
    dimensions: payload.dimensions || [],
    sourceTables: payload.sourceTables || [],
    versions: (payload.versions || []).map(item => ({
      version: text(item.version),
      date: text(item.date),
      author: text(item.author),
      change: text(item.change),
      status: text(item.status, 'HISTORY').toUpperCase()
    })),
    lineage: {
      upstream: payload.lineage?.upstream || [],
      downstream: payload.lineage?.downstream || []
    },
    related: payload.related || []
  }
}

export function toAssetPage(payload) {
  const page = pageOf(payload, 20)
  return {
    ...page,
    items: page.items.map(item => ({
      id: text(item.id),
      name: text(item.name),
      label: text(item.label || item.displayName),
      type: text(item.type, 'TABLE').toUpperCase(),
      domain: text(item.domain),
      owner: text(item.owner),
      rows: item.rows === null || item.rows === undefined ? null : numberOr(item.rows),
      size: text(item.size),
      updatedAt: text(item.updatedAt),
      sensitivity: text(item.sensitivity),
      qualityScore: numberOr(item.qualityScore),
      status: text(item.status, 'ACTIVE').toUpperCase(),
      description: text(item.description)
    }))
  }
}

export function toQualityRuleList(payload) {
  return {
    items: listOf(payload).map(item => ({
      id: text(item.id),
      name: text(item.name),
      asset: text(item.asset),
      dimension: text(item.dimension),
      rule: text(item.rule),
      passRate: numberOr(item.passRate),
      threshold: numberOr(item.threshold),
      status: text(item.status, 'PASS').toUpperCase(),
      lastRunAt: text(item.lastRunAt),
      owner: text(item.owner)
    })),
    total: Number(payload?.total ?? listOf(payload).length)
  }
}

export function toGlossaryList(payload) {
  return {
    items: listOf(payload).map(item => ({
      id: text(item.id),
      term: text(item.term),
      english: text(item.english),
      domain: text(item.domain),
      definition: text(item.definition),
      synonyms: item.synonyms || [],
      owner: text(item.owner),
      relatedMetrics: item.relatedMetrics || [],
      status: text(item.status, 'PUBLISHED').toUpperCase(),
      updatedAt: text(item.updatedAt)
    })),
    total: Number(payload?.total ?? listOf(payload).length)
  }
}
