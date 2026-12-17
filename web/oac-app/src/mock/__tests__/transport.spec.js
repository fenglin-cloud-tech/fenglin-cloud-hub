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
