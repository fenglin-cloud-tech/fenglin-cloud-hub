<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { session, logout } from '../store'

const router = useRouter()
const tenants = ref([])
const events = ref([])
const summary = ref({ total: 0, failures: 0 })
const error = ref('')
const loading = ref(true)
const workbenchUrl = `${location.protocol}//${location.hostname}:5173`

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [tenantList, eventList, summaryData] = await Promise.all([
      api.tenants(session.token),
      api.auditEvents(session.token, 30),
      api.auditSummary(session.token)
    ])
    tenants.value = tenantList
    events.value = eventList
    summary.value = summaryData
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

function signOut() {
  logout()
  router.push('/login')
}

onMounted(load)
</script>

<template>
  <div>
    <header class="topbar">
      <div class="brand">丰麟云枢 · 运营管理端</div>
      <div class="who">
        <span>{{ session.user?.displayName }}</span>
        <a :href="workbenchUrl" style="color: #9fc3dd; font-size: 13px;">用户端</a>
        <button class="btn ghost" @click="signOut">退出</button>
      </div>
    </header>

    <div class="page">
      <div class="page-head">
        <div>
          <h1 style="font-size: 22px;">平台运营概览</h1>
          <p class="muted" style="margin-top: 8px; font-size: 13px;">
            数据来自租户中心与审计中心，经管理端网关（8090）访问，用户端网关不暴露 /api/admin。
          </p>
        </div>
        <span class="pill">只读演示</span>
      </div>

      <div class="error" style="margin-bottom: 10px;">{{ error }}</div>

      <div class="stats">
        <div class="stat"><span class="muted" style="font-size: 12px;">租户数</span><div class="num">{{ tenants.length }}</div></div>
        <div class="stat"><span class="muted" style="font-size: 12px;">审计事件</span><div class="num">{{ summary.total }}</div></div>
        <div class="stat"><span class="muted" style="font-size: 12px;">失败事件</span><div class="num">{{ summary.failures }}</div></div>
      </div>

      <div class="card">
        <h2 style="font-size: 16px; margin-bottom: 14px;">租户清单</h2>
        <table>
          <thead>
            <tr><th>租户编码</th><th>租户名称</th><th>套餐</th><th>隔离等级</th><th>席位数</th><th>状态</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in tenants" :key="t.tenantId">
              <td>{{ t.tenantCode }}</td>
              <td>{{ t.tenantName }}</td>
              <td>{{ t.planCode }}</td>
              <td>L{{ t.isolationLevel }}</td>
              <td>{{ t.seatQuota }}</td>
              <td><span class="pill">{{ t.status }}</span></td>
            </tr>
            <tr v-if="!tenants.length && !loading">
              <td colspan="6" class="muted" style="text-align: center; padding: 22px;">暂无数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <h2 style="font-size: 16px; margin-bottom: 14px;">审计事件（最近 30 条）</h2>
        <table>
          <thead>
            <tr><th>时间</th><th>操作人</th><th>动作</th><th>对象</th><th>结果</th><th>租户</th><th>requestId</th></tr>
          </thead>
          <tbody>
            <tr v-for="e in events" :key="e.id">
              <td>{{ e.occurredAt?.replace('T', ' ').slice(0, 19) }}</td>
              <td>{{ e.actorName || '—' }}</td>
              <td>{{ e.action }}</td>
              <td>{{ e.objectType }} {{ e.objectId || '' }}</td>
              <td>
                <span class="pill" :class="{ red: e.result !== 'SUCCESS', gray: e.result === 'SUCCESS' }">
                  {{ e.result }}
                </span>
              </td>
              <td>{{ e.tenantId || '—' }}</td>
              <td class="muted" style="font-size: 11px;">{{ e.requestId?.slice(0, 12) }}</td>
            </tr>
            <tr v-if="!events.length && !loading">
              <td colspan="7" class="muted" style="text-align: center; padding: 22px;">暂无审计事件</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
