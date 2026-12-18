import { describe, expect, it } from 'vitest'
import { createOacState } from '../data'
import { createMockTransport } from '../transport'

function setup() {
  return createMockTransport(createOacState())
}

describe('协同办公演示数据服务', () => {
  it('首页统计与各列表口径一致', () => {
    const transport = setup()
    const overview = transport.handle('/api/oac/overview')
    const announcements = transport.handle('/api/oac/announcements?status=PUBLISHED&page=1&size=50')
    const meetings = transport.handle('/api/oac/meetings')
    const tasks = transport.handle('/api/oac/tasks?scope=mine')

    expect(overview.stats.pendingTodos).toBe(5)
    expect(overview.stats.unreadAnnouncements).toBe(
      announcements.items.filter(item => !item.isRead).length
    )
    expect(overview.stats.todayMeetings).toBeGreaterThan(0)
    expect(overview.meetings.length).toBeLessThanOrEqual(meetings.items.length)
    expect(tasks.items.some(item => item.id === 'tk_001')).toBe(true)
    expect(overview.stats.documents).toBe(12)
  })

  it('公告发布、已读回执与撤回形成完整生命周期', () => {
    const transport = setup()
    const created = transport.handle('/api/oac/announcements', {
      method: 'POST',
      body: {
        title: '关于协同办公试运行的通知',
        category: 'IT',
        priority: 'IMPORTANT',
        audience: '全体员工',
        content: '第一段\n第二段',
        publish: true
      }
    })

    expect(created.status).toBe('PUBLISHED')
    expect(created.body).toEqual(['第一段', '第二段'])
    expect(created.readCount).toBe(1)

    const listed = transport.handle('/api/oac/announcements?keyword=试运行')
    expect(listed.items[0].id).toBe(created.id)

    const before = transport.handle(`/api/oac/announcements/${created.id}`)
    const read = transport.handle(`/api/oac/announcements/${created.id}/read`, { method: 'POST' })
    expect(read.readCount).toBe(before.readCount)

    const withdrawn = transport.handle(`/api/oac/announcements/${created.id}/withdraw`, { method: 'POST' })
    expect(withdrawn.status).toBe('WITHDRAWN')
    expect(() => transport.handle(`/api/oac/announcements/${created.id}/withdraw`, { method: 'POST' }))
      .toThrow('只有已发布的公告可以撤回')
  })

  it('任务状态按状态机流转并支持评论', () => {
    const transport = setup()
    const started = transport.handle('/api/oac/tasks/tk_002/status', {
      method: 'PATCH',
      body: { action: 'start' }
    })
    expect(started.status).toBe('IN_PROGRESS')

    const submitted = transport.handle('/api/oac/tasks/tk_002/status', {
      method: 'PATCH',
      body: { action: 'submit' }
    })
    expect(submitted.status).toBe('REVIEW')
    expect(submitted.progress).toBeGreaterThanOrEqual(90)

    const commented = transport.handle('/api/oac/tasks/tk_002/comments', {
      method: 'POST',
      body: { content: '预算口径已与财务确认。' }
    })
    expect(commented.comments.at(-1).content).toBe('预算口径已与财务确认。')
    expect(commented.comments.at(-1).author).toBe('陈亦然')

    expect(() => transport.handle('/api/oac/tasks/tk_002/status', {
      method: 'PATCH',
      body: { action: 'start' }
    })).toThrow('无法执行')
  })

  it('会议预约校验时间冲突并保存纪要', () => {
    const transport = setup()
    const meeting = transport.handle('/api/oac/meetings', {
      method: 'POST',
      body: {
        title: '协同办公验收会',
        roomId: 'room_yunshu',
        roomName: '云枢厅',
        date: transport.state.meetings[0].startAt.slice(0, 10),
        startTime: '11:00',
        endTime: '12:00',
        participants: [{ id: 'u_lin', name: '林清越', department: '产品研发部' }],
        agenda: ['验收口径']
      }
    })
    expect(meeting.status).toBe('BOOKED')
    expect(meeting.participants[0].rsvp).toBe('INVITED')

    expect(() => transport.handle('/api/oac/meetings', {
      method: 'POST',
      body: {
        title: '冲突会议',
        roomId: 'room_yunshu',
        date: meeting.startAt.slice(0, 10),
        startTime: '11:30',
        endTime: '12:30',
        participants: [{ id: 'u_lin', name: '林清越', department: '产品研发部' }]
      }
    })).toThrow('请更换时间或会议室')

    const updated = transport.handle(`/api/oac/meetings/${meeting.id}/minutes`, {
      method: 'PUT',
      body: { minutes: '验收通过，遗留 2 项待办。' }
    })
    expect(updated.minutes).toBe('验收通过，遗留 2 项待办。')
    expect(updated.status).toBe('FINISHED')
  })

  it('文档新版本递增并置为当前版本', () => {
    const transport = setup()
    const before = transport.handle('/api/oac/documents/doc_001')
    const updated = transport.handle('/api/oac/documents/doc_001/versions', {
      method: 'POST',
      body: { note: '补充移动端截图', size: 2600000 }
    })

    expect(updated.version).toBe('v2.5')
    expect(updated.versions[0].current).toBe(true)
    expect(updated.versions.find(item => item.version === before.version).current).toBe(false)
    expect(updated.size).toBe(2600000)
  })
})

describe('档案管理演示数据服务', () => {
  it('案卷列表带保管期限与到期提醒，详情含卷内文件、版本与访问日志', () => {
    const transport = setup()
    const page = transport.handle('/api/oac/archive/volumes?page=1&size=100')

    expect(page.total).toBe(6)
    const expired = page.items.find(item => item.id === 'ar_002')
    const dueSoon = page.items.find(item => item.id === 'ar_003')
    expect(expired.retentionStatus).toBe('EXPIRED')
    expect(expired.daysToExpire).toBeLessThan(0)
    expect(dueSoon.retentionStatus).toBe('DUE_SOON')
    expect(dueSoon.daysToExpire).toBeGreaterThan(0)

    const detail = transport.handle('/api/oac/archive/volumes/ar_001')
    expect(detail.files).toHaveLength(4)
    expect(detail.retention).toBe('PERMANENT')

    const versions = transport.handle('/api/oac/archive/volumes/ar_001/versions')
    expect(versions[0].current).toBe(true)

    const logs = transport.handle('/api/oac/archive/volumes/ar_001/access-logs')
    expect(logs.some(item => item.user === '陈亦然')).toBe(true)
  })

  it('借阅申请、审批与归还形成完整生命周期', () => {
    const transport = setup()
    const created = transport.handle('/api/oac/archive/borrows', {
      method: 'POST',
      body: {
        volumeId: 'ar_003',
        fileId: 'af_022',
        borrowType: 'COPY',
        purpose: '核对保密与数据处理条款',
        days: 5
      }
    })
    expect(created.status).toBe('PENDING')

    expect(() => transport.handle('/api/oac/archive/borrows', {
      method: 'POST',
      body: { volumeId: 'ar_003', purpose: '重复申请', days: 3 }
    })).toThrow('进行中的借阅申请')

    const approved = transport.handle(`/api/oac/archive/borrows/${created.id}/approve`, {
      method: 'POST',
      body: { approved: true, comment: '同意复制' }
    })
    expect(approved.status).toBe('APPROVED')
    expect(approved.dueAt).toBeTruthy()
    expect(approved.approver).toBe('陈亦然')

    const returned = transport.handle(`/api/oac/archive/borrows/${created.id}/return`, {
      method: 'POST'
    })
    expect(returned.status).toBe('RETURNED')
    expect(returned.returnedAt).toBeTruthy()
  })

  it('借阅驳回需形成可追溯记录，非待审批记录不可重复审批', () => {
    const transport = setup()
    const rejected = transport.handle('/api/oac/archive/borrows/br_001/approve', {
      method: 'POST',
      body: { approved: false, comment: '请改为申请财务中心数据证明' }
    })
    expect(rejected.status).toBe('REJECTED')
    expect(rejected.comment).toBe('请改为申请财务中心数据证明')

    expect(() => transport.handle('/api/oac/archive/borrows/br_001/approve', {
      method: 'POST',
      body: { approved: true }
    })).toThrow('只有待审批的借阅申请可以审批')
  })
})

describe('知识库演示数据服务', () => {
  it('按空间、状态与关键词检索文章并返回可见性标识', () => {
    const transport = setup()
    const all = transport.handle('/api/oac/knowledge/articles?page=1&size=100')
    expect(all.total).toBe(6)
    expect(all.items.find(item => item.id === 'ka_002').visibility).toBe('DEPARTMENT')

    const pending = transport.handle('/api/oac/knowledge/articles?status=PENDING')
    expect(pending.items.map(item => item.id)).toEqual(['ka_003'])

    const searched = transport.handle('/api/oac/knowledge/articles?keyword=等保三级')
    expect(searched.items.some(item => item.id === 'ka_002' || item.id === 'ka_005')).toBe(true)
  })

  it('新建文章经提交审核与审核通过后发布，版本与评论同步留痕', () => {
    const transport = setup()
    const created = transport.handle('/api/oac/knowledge/articles', {
      method: 'POST',
      body: {
        spaceId: 'ks_product',
        categoryId: 'kc_workbench',
        title: '档案借阅联调说明',
        summary: '联调口径',
        content: '第一段\n第二段',
        visibility: 'DEPARTMENT',
        tags: ['联调', '档案']
      }
    })
    expect(created.status).toBe('DRAFT')
    expect(created.content).toEqual(['第一段', '第二段'])

    const submitted = transport.handle(`/api/oac/knowledge/articles/${created.id}/submit`, {
      method: 'POST'
    })
    expect(submitted.status).toBe('PENDING')

    const published = transport.handle(`/api/oac/knowledge/articles/${created.id}/review`, {
      method: 'POST',
      body: { approved: true, comment: '同意发布' }
    })
    expect(published.status).toBe('PUBLISHED')
    expect(published.reviewer).toBe('陈亦然')

    const commented = transport.handle(`/api/oac/knowledge/articles/${created.id}/comments`, {
      method: 'POST',
      body: { content: '联调通过，补充归档路径。' }
    })
    expect(commented.comments.at(-1).content).toBe('联调通过，补充归档路径。')
  })

  it('编辑已发布文章生成新版本并回退为草稿，需重新提交审核', () => {
    const transport = setup()
    const updated = transport.handle('/api/oac/knowledge/articles/ka_001', {
      method: 'PUT',
      body: {
        title: '协同办公公告与已读回执操作指引',
        content: '更新后的第一段\n更新后的第二段',
        changeNote: '补充档案借阅章节'
      }
    })
    expect(updated.status).toBe('DRAFT')
    expect(updated.version).toBe('v1.4')
    expect(updated.versions[0].version).toBe('v1.4')
    expect(updated.versions[0].current).toBe(true)
    expect(updated.versions[1].current).toBe(false)

    expect(() => transport.handle('/api/oac/knowledge/articles/ka_001/review', {
      method: 'POST',
      body: { approved: true }
    })).toThrow('只有待审核的文章可以审核')
  })
})
