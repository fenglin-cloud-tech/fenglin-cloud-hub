import { describe, expect, it } from 'vitest'
import {
  toAnomalyList,
  toAssistantAnswer,
  toAssistantSessions,
  toAuditBatchResult,
  toAuditOverview,
  toAuditReviewResult,
  toAuditTicketDetail,
  toFollowUpResult,
  toForecastOverview,
  toForecastRunResult,
  toRiskCustomerDetail,
  toRiskOverview
} from '../backend'

describe('智能域真实接口适配层', () => {
  it('预测总览兼容 snake_case 与置信区间别名', () => {
    const overview = toForecastOverview({
      metric: { key: 'cashflow', name: '经营现金流', unit: '万元' },
      dimension: 'region:EAST',
      dimensionLabel: '华东大区',
      horizon: 6,
      modelId: 'prophet',
      series: [
        { month: '2026-05', actualValue: 120.5, fittedValue: 118.2, errorRate: -1.9 },
        { month: '2026-06', forecastValue: 135.6, confidenceLower: 120.1, confidenceUpper: 150.2 }
      ],
      models: [
        {
          modelId: 'prophet',
          modelName: 'Prophet 季节分解',
          algorithm: '时序分解',
          accuracyRate: 92.4,
          MAPE: 7.6,
          RMSE: 254,
          intervalCoverage: 89.1
        }
      ],
      summary: {
        nextPeriod: '2026-06',
        nextForecast: 135.6,
        confidenceLower: 120.1,
        confidenceUpper: 150.2,
        monthOverMonth: 12.5,
        nextThreePeriods: 401.2,
        confidenceLevel: 95,
        backtestAccuracy: 92.4
      },
      backtest: { sampleCount: 2, mape: 7.6, rmse: 254, intervalCoverage: 89.1 },
      run: { runId: 'run_1', runAt: '2026-12-19T09:00:00+08:00', operator: '张三', model: 'prophet' }
    })

    expect(overview.metric.key).toBe('cashflow')
    expect(overview.metric.label).toBe('经营现金流')
    expect(overview.dimensionLabel).toBe('华东大区')
    expect(overview.periods).toBe(6)
    expect(overview.modelId).toBe('prophet')
    expect(overview.models[0]).toMatchObject({
      id: 'prophet',
      name: 'Prophet 季节分解',
      family: '时序分解',
      accuracy: 92.4,
      mape: 7.6,
      rmse: 254,
      coverage: 89.1
    })
    expect(overview.series[0]).toMatchObject({
      period: '2026-05',
      actual: 120.5,
      fitted: 118.2,
      forecast: null,
      isFuture: false
    })
    expect(overview.series[1]).toMatchObject({
      period: '2026-06',
      actual: null,
      forecast: 135.6,
      lower: 120.1,
      upper: 150.2,
      isFuture: true
    })
    expect(overview.summary.forecastValue).toBe(135.6)
    expect(overview.summary.mom).toBe(12.5)
    expect(overview.summary.confidence).toBe(95)
    expect(overview.backtest.samples).toBe(2)
    expect(overview.run.id).toBe('run_1')
    expect(overview.run.by).toBe('张三')
  })

  it('预测重算兼容 overview 包装与纯总览响应', () => {
    const wrapped = toForecastRunResult({
      run: { id: 'run_2', status: 'SUCCESS', durationMs: 2100 },
      overview: { series: [], summary: { nextForecast: 88 } }
    })
    expect(wrapped.run.id).toBe('run_2')
    expect(wrapped.overview.summary.forecastValue).toBe(88)

    const plain = toForecastRunResult({
      id: 'run_3',
      series: [{ period: '2026-07', forecastValue: 90 }],
      summary: { nextForecast: 90 }
    })
    expect(plain.run.id).toBe('run_3')
    expect(plain.overview.series[0].forecast).toBe(90)
  })

  it('风险客户兼容 snake_case 与特征别名', () => {
    const overview = toRiskOverview({
      total: 2,
      items: [
        {
          customerId: 'c1',
          customerName: '华东智造',
          riskLevel: 'HIGH',
          churnScore: 86,
          health_score: 24,
          annual_revenue: 420,
          ownerName: '陈涛',
          featureContributions: [
            { featureKey: 'loginFreq', featureName: '登录频次', featureValue: 8, contribution: 31.4, direction: 'RISK' },
            { featureKey: 'activeUsers', name: '活跃账号占比', value: 42, contribution: 22.1, impact: 'SAFE' }
          ],
          followUps: [{ createdAt: '2026-12-18T10:00:00+08:00', actor: '陈涛', content: '电话回访' }]
        },
        {
          customerId: 'c2',
          customerName: '光谷软件园',
          riskLevel: 'LOW',
          churnScore: 24,
          annualRevenue: 74
        }
      ],
      drivers: [{ featureKey: 'loginFreq', label: '登录频次', contribution: 31.4, impact: 'RISK', riskCount: 6 }],
      owners: ['陈涛', '李思']
    })

    expect(overview.items[0]).toMatchObject({
      id: 'c1',
      name: '华东智造',
      level: 'HIGH',
      churnScore: 86,
      healthScore: 24,
      arr: 420,
      owner: '陈涛'
    })
    expect(overview.items[0].features[0]).toMatchObject({
      key: 'loginFreq',
      label: '登录频次',
      value: 8,
      contribution: 31.4,
      impact: 'RISK'
    })
    expect(overview.items[0].followUps[0]).toMatchObject({
      at: '2026-12-18T10:00:00+08:00',
      by: '陈涛',
      note: '电话回访'
    })
    expect(overview.board.map(item => item.level)).toEqual(['HIGH', 'MEDIUM', 'LOW'])
    expect(overview.board.find(item => item.level === 'HIGH').count).toBe(1)
    expect(overview.drivers[0]).toMatchObject({ key: 'loginFreq', label: '登录频次', contribution: 31.4 })
    expect(overview.owners).toEqual(['陈涛', '李思'])
  })

  it('客户详情与跟进结果复用同一视图模型', () => {
    const detail = toRiskCustomerDetail({
      id: 'c9',
      name: '恒远医药',
      level: 'MEDIUM',
      churn_score: 55,
      status: 'following',
      features: []
    })
    expect(detail.level).toBe('MEDIUM')
    expect(detail.churnScore).toBe(55)
    expect(detail.status).toBe('FOLLOWING')

    const result = toFollowUpResult({
      followUp: { id: 'f1', actor: '李思', content: '已回访', channel: 'email' },
      customer: { id: 'c9', name: '恒远医药', level: 'MEDIUM' }
    })
    expect(result.followUp).toMatchObject({ id: 'f1', by: '李思', note: '已回访', channel: 'EMAIL' })
    expect(result.customer.id).toBe('c9')
  })

  it('经营异常兼容 severity / baseline 别名', () => {
    const list = toAnomalyList({
      anomalies: [
        {
          anomalyId: 'a1',
          name: '回款率异常',
          metricName: '回款率',
          objectName: '华东大区',
          severity: 'P1',
          status: 'open',
          deviationRate: -18.6,
          direction: 'down',
          detected_at: '2026-12-19T08:00:00+08:00',
          series: [
            { week: '12-01', actualValue: 60, baseline: 70, confidenceLower: 68, confidenceUpper: 72 }
          ]
        }
      ],
      summary: { openCount: 1, p1Count: 1 }
    })
    expect(list.items[0]).toMatchObject({
      id: 'a1',
      title: '回款率异常',
      level: 'P1',
      status: 'OPEN',
      deviation: -18.6
    })
    expect(list.items[0].points[0]).toMatchObject({
      period: '12-01',
      actual: 60,
      expected: 70,
      lower: 68,
      upper: 72
    })
    expect(list.summary.open).toBe(1)
  })

  it('审单队列兼容规则、建议动作与留痕别名', () => {
    const overview = toAuditOverview({
      total: 1,
      summary: { pendingCount: 4, highRiskCount: 1, averageScore: 62, pendingAmount: 1286000 },
      tickets: [
        {
          ticketId: 'AU-1',
          typeName: '采购付款',
          applicantName: '王敏',
          departmentName: '采购一部',
          totalAmount: 1286000,
          vendorName: '海川工业',
          riskLevel: 'HIGH',
          score: 92,
          status: 'pending',
          submitTime: '2026-12-19T09:00:00+08:00',
          hitRules: [
            { ruleCode: 'R-AMT-01', ruleName: '金额超预算阈值', weight: 18, matched: true, detail: '超出 86%' }
          ],
          matchedCount: 1,
          aiSuggestion: { suggestedAction: 'escalate', confidence: 0.88, description: '建议转人工' },
          timeline: [{ createdAt: '2026-12-19T09:00:00+08:00', operator: '王敏', type: 'SUBMIT', label: '提交', comment: '提交单据' }]
        }
      ],
      auditTrail: [
        { trailId: 't1', ticketId: 'AU-1', operator: '王敏', type: 'APPROVE', label: '通过', beforeStatus: 'PENDING', afterStatus: 'APPROVED', note: '材料齐全', createdAt: '2026-12-19T10:00:00+08:00' }
      ]
    })

    expect(overview.summary).toMatchObject({ pending: 4, highRisk: 1, avgScore: 62, pendingAmount: 1286000 })
    expect(overview.items[0]).toMatchObject({
      id: 'AU-1',
      type: '采购付款',
      applicant: '王敏',
      amount: 1286000,
      level: 'HIGH',
      riskScore: 92,
      status: 'PENDING'
    })
    expect(overview.items[0].rules[0]).toMatchObject({
      code: 'R-AMT-01',
      name: '金额超预算阈值',
      weight: 18,
      hit: true,
      evidence: '超出 86%'
    })
    expect(overview.items[0].suggestion).toMatchObject({ action: 'ESCALATE', confidence: 0.88, reason: '建议转人工' })
    expect(overview.items[0].history[0]).toMatchObject({ actor: '王敏', action: 'SUBMIT', label: '提交' })
    expect(overview.trail[0]).toMatchObject({
      id: 't1',
      actionLabel: '通过',
      fromStatus: 'PENDING',
      toStatus: 'APPROVED',
      comment: '材料齐全'
    })
  })

  it('审单详情、复核与批量结果映射', () => {
    const detail = toAuditTicketDetail({
      id: 'AU-2',
      rules: [],
      auditTrail: [{ id: 't2', action: 'RETURN', actionLabel: '退回' }]
    })
    expect(detail.id).toBe('AU-2')
    expect(detail.trail[0].id).toBe('t2')

    const review = toAuditReviewResult({
      ticket: { id: 'AU-2', status: 'APPROVED', riskScore: 20 },
      trail: { id: 't3', action: 'APPROVE', comment: '通过' },
      summary: { pendingCount: 3 }
    })
    expect(review.ticket.status).toBe('APPROVED')
    expect(review.trail.id).toBe('t3')
    expect(review.summary.pending).toBe(3)

    const batch = toAuditBatchResult({
      processed: ['AU-2', 'AU-3'],
      skipped: [{ id: 'AU-1', reason: '已完成复核' }],
      auditTrail: [{ id: 't4', action: 'APPROVE' }]
    })
    expect(batch.processed).toHaveLength(2)
    expect(batch.skipped[0].reason).toContain('已完成复核')
    expect(batch.trail[0].id).toBe('t4')
  })

  it('问答会话与答案兼容 sources / message 别名', () => {
    const sessions = toAssistantSessions({
      sessions: [{ sessionId: 's1', title: '收入分析', pinned: true, count: 4, lastActiveAt: '2026-12-19T10:00:00+08:00' }]
    })
    expect(sessions.items[0]).toMatchObject({ id: 's1', title: '收入分析', pinned: true, messageCount: 4 })

    const answer = toAssistantAnswer({
      sessionId: 's1',
      session: { sessionId: 's1', title: '收入分析', messageCount: 6, updatedAt: '2026-12-19T10:05:00+08:00' },
      message: {
        messageId: 'm1',
        answer: '本月销售收入 4,286.4 万元',
        createdAt: '2026-12-19T10:05:00+08:00',
        metrics: [{ name: '本月销售收入', value: '¥4,286.4 万', delta: '同比 +12.4%' }],
        sources: [
          { citationId: 'c1', type: 'metric', title: '销售收入', code: 'METRIC-SALES-V3', caliber: '按签收确认', timeRange: '2026-12' }
        ],
        suggestions: ['华东大区的贡献是多少？', { question: '毛利率变化如何？' }],
        latency: 1680
      }
    })

    expect(answer.sessionId).toBe('s1')
    expect(answer.session.title).toBe('收入分析')
    expect(answer.answer).toMatchObject({
      id: 'm1',
      role: 'assistant',
      text: '本月销售收入 4,286.4 万元',
      latencyMs: 1680
    })
    expect(answer.answer.points[0]).toMatchObject({ label: '本月销售收入', value: '¥4,286.4 万', note: '同比 +12.4%' })
    expect(answer.answer.citations[0]).toMatchObject({
      id: 'c1',
      type: 'METRIC',
      name: '销售收入',
      ref: 'METRIC-SALES-V3',
      detail: '按签收确认',
      period: '2026-12'
    })
    expect(answer.answer.followUps).toEqual(['华东大区的贡献是多少？', '毛利率变化如何？'])
  })
})
