<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { session } from '../store'
import { USING_MOCK } from '../api'

const route = useRoute()
const router = useRouter()
const container = ref(null)
const error = ref('')
const loading = ref(true)
let moduleRef = null

const isAttendance = computed(() => route.query.tab === 'attendance')
const pageTitle = computed(() => (isAttendance.value ? '丰麟云人力·考勤与排班' : '丰麟云人力·组织人事'))
const pageDesc = computed(() =>
  isAttendance.value
    ? '打卡、我的考勤、请假加班与异常申诉，经理团队出勤与 HR 班次排班、月度汇总与月结复用同一登录态与租户上下文。'
    : '独立构建、独立部署的人力资源微应用，由工作台按应用清单装载；组织架构、编制、员工全生命周期与通讯录共用同一登录态与租户上下文。'
)

const devModuleUrl = 'http://localhost:5176/src/micro.js'
const moduleUrl =
  import.meta.env.VITE_HCM_APP_URL ||
  (import.meta.env.DEV
    ? devModuleUrl
    : `${location.protocol}//${location.hostname}:5176/hcm-app.js`)
const apiBase = import.meta.env.VITE_API_BASE || location.origin

async function boot() {
  loading.value = true
  error.value = ''
  try {
    moduleRef = await import(/* @vite-ignore */ moduleUrl)
    loading.value = false
    await nextTick()
    moduleRef.mount(container.value, {
      token: session.token,
      apiBase,
      tenantId: session.tenantId,
      tenantName: session.tenantName,
      userName: session.user?.displayName || '',
      permissions: session.permissions,
      roles: session.roles,
      mock: USING_MOCK
    })
  } catch (e) {
    error.value = `人力应用加载失败：${e.message}。请确认人力应用已在 5176 端口启动。`
    loading.value = false
  }
}

// 同一路由切换 ?tab 时重新挂载微应用，保证深链进入对应模块
watch(
  () => route.query.tab,
  async () => {
    try {
      moduleRef?.unmount(container.value)
    } catch {
      // 忽略卸载异常
    }
    await boot()
  }
)

onMounted(boot)

onBeforeUnmount(() => {
  try {
    moduleRef?.unmount(container.value)
  } catch {
    // 忽略卸载异常
  }
})
</script>

<template>
  <div>
    <header class="topbar">
      <div class="brand">丰麟云枢 · {{ isAttendance ? '考勤与排班' : '组织人事' }}</div>
      <div class="who">
        <span v-if="USING_MOCK" class="mock-tag">演示数据</span>
        <span class="tenant">{{ session.tenantName }}</span>
        <button class="btn ghost" @click="router.push('/workbench/apps')">返回应用中心</button>
      </div>
    </header>

    <div class="page">
      <div class="page-head">
        <div>
          <h1>{{ pageTitle }}</h1>
          <p class="muted hcm-app-sub" style="margin-top: 8px;">{{ pageDesc }}</p>
        </div>
        <span class="pill">微前端 · ESM 装载</span>
      </div>

      <div ref="container" class="micro-shell">
        <div v-if="loading" class="loading">正在装载人力应用…</div>
      </div>
      <p v-if="error" class="error" style="margin-top: 14px;">{{ error }}</p>
    </div>
  </div>
</template>

<style scoped>
@media (max-width: 720px) {
  .topbar {
    padding: 0 12px;
  }

  .topbar .brand {
    font-size: 13px;
    letter-spacing: 1px;
    white-space: nowrap;
  }

  .who {
    gap: 8px;
  }

  .who .tenant {
    display: none;
  }

  .who .btn {
    padding: 6px 10px;
    font-size: 12px;
    white-space: nowrap;
  }

  .mock-tag {
    white-space: nowrap;
  }

  .page-head {
    margin-bottom: 14px;
  }

  .hcm-app-sub,
  .page-head .pill {
    display: none;
  }
}
</style>
