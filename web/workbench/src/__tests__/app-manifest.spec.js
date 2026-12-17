import { describe, expect, it } from 'vitest'
import { expandAppEntries, normalizeAppManifest } from '../constants'

describe('工作台应用清单接管', () => {
  it('资产占位在后端未订阅时也接管为可启动的固定资产入口', () => {
    const app = normalizeAppManifest({
      appId: 'fl-asset',
      name: '丰麟云资产',
      brand: '丰麟云资产',
      domain: 'AST',
      description: '固定资产台账、折旧与盘点',
      subscription: 'NOT_SUBSCRIBED',
      availability: 'PLANNED',
      entryPath: null
    })

    expect(app.name).toBe('丰麟云资产·固定资产')
    expect(app.entryPath).toBe('/apps/eam')
    expect(app.subscription).toBe('SUBSCRIBED')
    expect(app.availability).toBe('READY')
  })

  it('合同占位接管为可启动的合同全生命周期入口', () => {
    const app = normalizeAppManifest({
      appId: 'fl-ctr',
      name: '丰麟云合同',
      brand: '丰麟云合同',
      domain: 'CTR',
      description: '合同起草、会签、用印与履约跟踪',
      subscription: 'NOT_SUBSCRIBED',
      availability: 'PLANNED',
      entryPath: null
    })

    expect(app.name).toBe('丰麟云合同·合同全生命周期')
    expect(app.entryPath).toBe('/apps/grc')
    expect(app.subscription).toBe('SUBSCRIBED')
    expect(app.availability).toBe('READY')
  })

  it('薪酬占位接管为可启动的薪酬与个税入口', () => {
    const app = normalizeAppManifest({
      appId: 'fl-pay',
      name: '丰麟云人力·薪酬',
      brand: '丰麟云人力',
      domain: 'PAY',
      description: '薪酬核算与工资发放',
      subscription: 'NOT_SUBSCRIBED',
      availability: 'PLANNED',
      entryPath: null
    })

    expect(app.name).toBe('丰麟云人力·薪酬与个税')
    expect(app.entryPath).toBe('/apps/pay')
    expect(app.subscription).toBe('SUBSCRIBED')
    expect(app.availability).toBe('READY')
  })

  it('协同占位接管为可启动的协同办公入口', () => {
    const app = normalizeAppManifest({
      appId: 'fl-oa',
      name: '丰麟云协同',
      brand: '丰麟云协同',
      domain: 'OA',
      description: '公文、会议、待办与知识库',
      subscription: 'NOT_SUBSCRIBED',
      availability: 'PLANNED',
      entryPath: null
    })

    expect(app.name).toBe('丰麟云协同·协同办公')
    expect(app.entryPath).toBe('/apps/oac')
    expect(app.subscription).toBe('SUBSCRIBED')
    expect(app.availability).toBe('READY')
  })

  it('未订阅的其他应用保持原占位状态', () => {
    const app = normalizeAppManifest({
      appId: 'fl-hcm',
      name: '丰麟云人力',
      subscription: 'NOT_SUBSCRIBED',
      availability: 'PLANNED'
    })
    expect(app.name).toBe('丰麟云人力')
    expect(app.entryPath).toBeUndefined()
  })

  it('考勤入口继续在组织人事之后展开', () => {
    const apps = expandAppEntries([
      { appId: 'fl-hcm', name: '丰麟云人力·组织人事', subscription: 'SUBSCRIBED' },
      { appId: 'fl-asset', name: '丰麟云资产·固定资产', subscription: 'SUBSCRIBED' }
    ])
    expect(apps.map(item => item.appId)).toEqual(['fl-hcm', 'fl-hcm-att', 'fl-asset'])
    expect(apps[1].entryPath).toBe('/apps/hcm?tab=attendance')
  })
})
