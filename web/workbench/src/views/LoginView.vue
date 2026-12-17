<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { applyLogin } from '../store'

const router = useRouter()
const username = ref('zhangsan')
const password = ref('User@12345')
const loading = ref(false)
const error = ref('')
const adminUrl = `${location.protocol}//${location.hostname}:5174`

const accounts = [
  { label: '张三 · 员工', username: 'zhangsan', password: 'User@12345' },
  { label: '租户管理员', username: 'tenantadmin', password: 'Tenant@12345' },
  { label: '平台管理员', username: 'platformadmin', password: 'Admin@12345' }
]

function fill(account) {
  username.value = account.username
  password.value = account.password
}

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const data = await api.login(username.value, password.value, 'fl-work')
    applyLogin(data)
    router.push('/tenants')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-shell">
    <aside class="login-brand">
      <div>
        <div class="logo">丰麟云枢</div>
        <div class="sub">FENGLIN CLOUD HUB</div>
        <p style="margin-top: 28px; color: #cfe2f1; line-height: 1.9;">
          企业综合管理操作系统 / 企业数字化中枢
        </p>
      </div>
      <ul>
        <li>单一工作入口，聚合全部已订阅产品</li>
        <li>统一身份、统一待办、统一消息、统一搜索</li>
        <li>多租户原生隔离，管理端与用户端分离</li>
      </ul>
      <div style="color: #7fa6c4; font-size: 12px;">P0 工程骨架 v0.1 · 本地开发环境</div>
    </aside>

    <main class="login-panel">
      <div class="login-box">
        <h1>登录统一工作台</h1>
        <p class="muted" style="margin: 6px 0 26px;">使用企业账号登录，进入后选择租户</p>

        <form @submit.prevent="submit">
          <div class="field">
            <label>账号</label>
            <input v-model="username" autocomplete="username" placeholder="请输入账号" />
          </div>
          <div class="field">
            <label>密码</label>
            <input v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" />
          </div>
          <div class="error">{{ error }}</div>
          <button class="btn primary" style="width: 100%;" :disabled="loading">
            {{ loading ? '登录中…' : '登录' }}
          </button>
        </form>

        <div class="demo">
          <div class="muted">演示账号（点击填充）</div>
          <div class="demo-chips">
            <button v-for="a in accounts" :key="a.username" type="button" @click="fill(a)">
              {{ a.label }}
            </button>
          </div>
          <a :href="adminUrl">前往管理端（独立入口）→</a>
        </div>
      </div>
    </main>
  </div>
</template>
