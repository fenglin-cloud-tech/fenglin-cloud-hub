// 档案管理适配层：真实模式按 /api/oac/archive/** 的 REST 约定调用，演示模式复用同一路径
// 后端契约尚未发布时的接口约定（待 oac.yaml 扩展后对齐）：
//   GET  /api/oac/archive/categories
//   GET  /api/oac/archive/volumes?categoryId&keyword&retention&retentionStatus&status&page&size
//   GET  /api/oac/archive/volumes/{volumeId}
//   GET  /api/oac/archive/volumes/{volumeId}/versions
//   POST /api/oac/archive/volumes/{volumeId}/versions { note }
//   GET  /api/oac/archive/volumes/{volumeId}/access-logs
//   GET  /api/oac/archive/borrows?status&scope&volumeId
//   POST /api/oac/archive/borrows { volumeId, fileId, borrowType, purpose, days }
//   POST /api/oac/archive/borrows/{borrowId}/approve { approved, comment }
//   POST /api/oac/archive/borrows/{borrowId}/return
import {
  dateOnly,
  daysUntil,
  listOf,
  localIso,
  retentionStatusOf
} from './shared'

function mapFile(file) {
  return {
    id: file.id,
    archiveNo: file.archiveNo || file.fileNo || '',
    title: file.title || file.fileName || '',
    docDate: dateOnly(file.docDate || file.createdAt),
    pageCount: Number(file.pageCount) || 0,
    size: Number(file.size ?? file.fileSize) || 0,
    format: file.format || file.fileType || 'PDF',
    securityLevel: file.securityLevel || 'INTERNAL',
    status: file.status || '原件',
    keywords: listOf(file.keywords)
  }
}

function mapVersion(version) {
  return {
    version: version.version ? String(version.version) : `v${version.versionNo || 1}`,
    note: version.note || version.changeNote || '',
    author: version.author || version.createdByName || version.createdBy || '',
    createdAt: localIso(version.createdAt),
    current: Boolean(version.current)
  }
}

function mapLog(log) {
  return {
    id: log.id,
    at: localIso(log.at || log.createdAt),
    user: log.user || log.userName || '',
    action: log.action || log.operation || '查阅案卷',
    detail: log.detail || log.description || '',
    ip: log.ip || log.clientIp || ''
  }
}

export function mapVolume(item) {
  const endAt = dateOnly(item.retentionEndAt || item.expireAt || item.retentionDeadline)
  const days = item.retentionEndAt || item.expireAt || item.retentionDeadline
    ? daysUntil(endAt)
    : null
  return {
    id: item.id,
    code: item.code || item.volumeNo || '',
    title: item.title || '',
    categoryId: item.categoryId || item.category?.id || '',
    categoryName: item.categoryName || item.category?.name || '',
    year: Number(item.year) || 0,
    department: item.department || item.departmentName || '',
    securityLevel: item.securityLevel || item.secretLevel || 'INTERNAL',
    retention: item.retention || item.retentionPeriod || '10Y',
    retentionEndAt: endAt,
    retentionStatus: retentionStatusOf(days),
    daysToExpire: days,
    status: item.status || 'ACTIVE',
    fileCount: Number(item.fileCount ?? listOf(item.files).length) || 0,
    pageCount: Number(item.pageCount) || 0,
    size: Number(item.size) || 0,
    custodian: item.custodian || item.custodianName || '',
    custodianId: item.custodianId || '',
    location: item.location || item.storageLocation || '',
    description: item.description || '',
    keywords: listOf(item.keywords || item.tags),
    updatedAt: localIso(item.updatedAt),
    createdAt: localIso(item.createdAt),
    files: listOf(item.files).map(mapFile)
  }
}

export function mapBorrow(item) {
  return {
    id: item.id,
    code: item.code || item.borrowNo || '',
    volumeId: item.volumeId || '',
    volumeCode: item.volumeCode || '',
    volumeTitle: item.volumeTitle || item.volumeName || '',
    fileId: item.fileId || '',
    fileTitle: item.fileTitle || item.fileName || '',
    applicant: item.applicant || item.applicantName || '',
    applicantId: item.applicantId || '',
    department: item.department || item.departmentName || '',
    purpose: item.purpose || item.reason || '',
    borrowType: item.borrowType || 'VIEW',
    status: item.status || 'PENDING',
    submittedAt: localIso(item.submittedAt || item.createdAt),
    days: Number(item.days) || 0,
    dueAt: dateOnly(item.dueAt),
    approvedAt: localIso(item.approvedAt),
    approver: item.approver || item.approverName || '',
    approverId: item.approverId || '',
    comment: item.comment || item.approvalComment || '',
    returnedAt: localIso(item.returnedAt)
  }
}

function pageResult(page, mapper) {
  return {
    items: listOf(page?.items).map(mapper),
    total: Number(page?.total) || 0,
    page: Number(page?.page) || 1,
    size: Number(page?.size) || 20
  }
}

export function createArchiveApi({ request, withQuery }) {
  async function archiveDetail(id) {
    const [detail, versions, logs] = await Promise.all([
      request(`/api/oac/archive/volumes/${id}`),
      request(`/api/oac/archive/volumes/${id}/versions`).catch(() => []),
      request(`/api/oac/archive/volumes/${id}/access-logs`).catch(() => [])
    ])
    const mapped = mapVolume(detail)
    mapped.versions = listOf(versions).map(mapVersion)
    mapped.accessLogs = listOf(logs).map(mapLog)
    return mapped
  }

  return {
    archiveCategories: async () => {
      const list = await request('/api/oac/archive/categories')
      return listOf(list).map(category => ({
        id: category.id,
        code: category.code || '',
        name: category.name || '',
        description: category.description || '',
        volumeCount: Number(category.volumeCount) || 0
      }))
    },

    archives: async (params = {}) => {
      const page = await request(withQuery('/api/oac/archive/volumes', {
        categoryId: params.categoryId === 'ALL' ? undefined : params.categoryId,
        keyword: params.keyword,
        retention: params.retention === 'ALL' ? undefined : params.retention,
        retentionStatus: params.retentionStatus === 'ALL' ? undefined : params.retentionStatus,
        status: params.status === 'ALL' ? undefined : params.status,
        page: params.page,
        size: params.size
      }))
      return pageResult(page, mapVolume)
    },

    archive: async id => archiveDetail(id),

    archiveBorrows: async (params = {}) => {
      const result = await request(withQuery('/api/oac/archive/borrows', {
        status: params.status === 'ALL' ? undefined : params.status,
        scope: params.scope,
        volumeId: params.volumeId
      }))
      const page = { items: result?.items || result, total: result?.total }
      const mapped = pageResult(page, mapBorrow)
      if (!mapped.total) {
        mapped.total = mapped.items.length
      }
      return mapped
    },

    createArchiveBorrow: async body => {
      const created = await request('/api/oac/archive/borrows', {
        method: 'POST',
        body: {
          volumeId: body.volumeId,
          fileId: body.fileId || undefined,
          borrowType: body.borrowType,
          purpose: body.purpose,
          days: body.days
        }
      })
      return mapBorrow(created)
    },

    reviewArchiveBorrow: async ({ id, approved, comment }) => {
      const updated = await request(`/api/oac/archive/borrows/${id}/approve`, {
        method: 'POST',
        body: { approved, comment }
      })
      return mapBorrow(updated)
    },

    returnArchiveBorrow: async id => {
      const updated = await request(`/api/oac/archive/borrows/${id}/return`, { method: 'POST' })
      return mapBorrow(updated)
    },

    registerArchiveVersion: async ({ id, note }) => {
      await request(`/api/oac/archive/volumes/${id}/versions`, {
        method: 'POST',
        body: { note }
      })
      return archiveDetail(id)
    }
  }
}
