// 知识库适配层：真实模式按 /api/oac/knowledge/** 的 REST 约定调用，演示模式复用同一路径
// 后端契约尚未发布时的接口约定（待 oac.yaml 扩展后对齐）：
//   GET  /api/oac/knowledge/spaces
//   GET  /api/oac/knowledge/categories?spaceId
//   GET  /api/oac/knowledge/articles?spaceId&categoryId&status&visibility&keyword&sort&page&size
//   GET  /api/oac/knowledge/articles/{articleId}
//   POST /api/oac/knowledge/articles
//   PUT  /api/oac/knowledge/articles/{articleId}        内容变更即产生新版本并回退为草稿
//   POST /api/oac/knowledge/articles/{articleId}/submit 提交审核
//   POST /api/oac/knowledge/articles/{articleId}/review { approved, comment }
//   GET  /api/oac/knowledge/articles/{articleId}/versions
//   GET  /api/oac/knowledge/articles/{articleId}/comments
//   POST /api/oac/knowledge/articles/{articleId}/comments { content }
import {
  listOf,
  localIso,
  toParagraphs
} from './shared'

function mapAttachment(file) {
  return {
    id: file.id,
    name: file.name || file.fileName || '',
    size: Number(file.size ?? file.fileSize) || 0,
    contentType: file.contentType || file.mimeType || '',
    uploadedAt: localIso(file.uploadedAt || file.createdAt)
  }
}

function mapVersion(version) {
  return {
    version: version.version ? String(version.version) : `v${version.versionNo || 1}`,
    versionNo: Number(version.versionNo) || 1,
    note: version.note || version.changeNote || '',
    author: version.author || version.createdByName || version.createdBy || '',
    createdAt: localIso(version.createdAt),
    current: Boolean(version.current)
  }
}

function mapComment(comment) {
  return {
    id: comment.id,
    author: comment.author || comment.authorName || comment.userName || '',
    at: localIso(comment.at || comment.createdAt),
    content: comment.content || ''
  }
}

export function mapArticle(item) {
  return {
    id: item.id,
    code: item.code || item.articleNo || '',
    spaceId: item.spaceId || item.space?.id || '',
    spaceName: item.spaceName || item.space?.name || '',
    categoryId: item.categoryId || item.category?.id || '',
    categoryName: item.categoryName || item.category?.name || '',
    title: item.title || '',
    summary: item.summary || '',
    status: item.status || 'DRAFT',
    visibility: item.visibility || 'DEPARTMENT',
    author: item.author || item.authorName || '',
    authorId: item.authorId || '',
    department: item.department || item.departmentName || '',
    version: item.version ? String(item.version) : `v${item.versionNo || 1}.0`,
    versionNo: Number(item.versionNo) || 1,
    publishedAt: localIso(item.publishedAt),
    updatedAt: localIso(item.updatedAt || item.createdAt),
    createdAt: localIso(item.createdAt),
    viewCount: Number(item.viewCount) || 0,
    reviewer: item.reviewer || item.reviewerName || '',
    reviewedAt: localIso(item.reviewedAt),
    reviewComment: item.reviewComment || '',
    tags: listOf(item.tags || item.keywords),
    content: toParagraphs(item.content),
    attachments: listOf(item.attachments).map(mapAttachment),
    versions: listOf(item.versions).map(mapVersion),
    comments: listOf(item.comments).map(mapComment),
    commentCount: Number(item.commentCount ?? listOf(item.comments).length) || 0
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

function contentText(content) {
  return Array.isArray(content) ? content.join('\n') : String(content || '')
}

export function createKnowledgeApi({ request, withQuery }) {
  async function articleDetail(id) {
    const [detail, versions, comments] = await Promise.all([
      request(`/api/oac/knowledge/articles/${id}`),
      request(`/api/oac/knowledge/articles/${id}/versions`).catch(() => []),
      request(`/api/oac/knowledge/articles/${id}/comments`).catch(() => [])
    ])
    const mapped = mapArticle(detail)
    // 详情出参可能不带历史版本与评论，缺失时按 REST 子资源补齐
    if (!mapped.versions.length) {
      mapped.versions = listOf(versions).map(mapVersion)
    }
    if (!mapped.comments.length) {
      mapped.comments = listOf(comments).map(mapComment)
    }
    mapped.commentCount = mapped.comments.length
    return mapped
  }

  return {
    knowledgeSpaces: async () => {
      const list = await request('/api/oac/knowledge/spaces')
      return listOf(list).map(space => ({
        id: space.id,
        name: space.name || '',
        description: space.description || '',
        icon: space.icon || '',
        articleCount: Number(space.articleCount) || 0,
        categories: listOf(space.categories).map(category => ({
          id: category.id,
          spaceId: category.spaceId || space.id,
          name: category.name || '',
          articleCount: Number(category.articleCount) || 0
        }))
      }))
    },

    knowledgeCategories: async (params = {}) => {
      const list = await request(withQuery('/api/oac/knowledge/categories', {
        spaceId: params.spaceId === 'ALL' ? undefined : params.spaceId
      }))
      return listOf(list).map(category => ({
        id: category.id,
        spaceId: category.spaceId || '',
        name: category.name || '',
        articleCount: Number(category.articleCount) || 0
      }))
    },

    knowledgeArticles: async (params = {}) => {
      const page = await request(withQuery('/api/oac/knowledge/articles', {
        spaceId: params.spaceId === 'ALL' ? undefined : params.spaceId,
        categoryId: params.categoryId === 'ALL' ? undefined : params.categoryId,
        status: params.status === 'ALL' ? undefined : params.status,
        visibility: params.visibility === 'ALL' ? undefined : params.visibility,
        keyword: params.keyword,
        sort: params.sort,
        page: params.page,
        size: params.size
      }))
      return pageResult(page, mapArticle)
    },

    knowledgeArticle: async id => articleDetail(id),

    createKnowledgeArticle: async body => {
      const created = await request('/api/oac/knowledge/articles', {
        method: 'POST',
        body: {
          spaceId: body.spaceId,
          categoryId: body.categoryId,
          title: body.title,
          summary: body.summary,
          content: contentText(body.content),
          visibility: body.visibility,
          tags: body.tags
        }
      })
      return articleDetail(created.id)
    },

    updateKnowledgeArticle: async (id, body) => {
      await request(`/api/oac/knowledge/articles/${id}`, {
        method: 'PUT',
        body: {
          title: body.title,
          summary: body.summary,
          categoryId: body.categoryId,
          content: contentText(body.content),
          visibility: body.visibility,
          tags: body.tags,
          changeNote: body.changeNote
        }
      })
      return articleDetail(id)
    },

    submitKnowledgeArticle: async id => {
      await request(`/api/oac/knowledge/articles/${id}/submit`, {
        method: 'POST',
        body: {}
      })
      return articleDetail(id)
    },

    reviewKnowledgeArticle: async ({ id, approved, comment }) => {
      await request(`/api/oac/knowledge/articles/${id}/review`, {
        method: 'POST',
        body: { approved, comment }
      })
      return articleDetail(id)
    },

    addKnowledgeComment: async ({ id, content }) => {
      await request(`/api/oac/knowledge/articles/${id}/comments`, {
        method: 'POST',
        body: { content }
      })
      return articleDetail(id)
    }
  }
}
