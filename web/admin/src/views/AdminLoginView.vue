<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { applyLogin } from '../store'

const router = useRouter()
const username = ref('platformadmin')
const password = ref('Admin@12345')
const loading = ref(false)
const error = ref('')
const workbenchUrl = `${location.protocol}//${location.hostname}:5173`

async function submit() {
  error.value = ''
  loading.value = true
  try {
    applyLogin(await api.login(username.value, password.value))
    router.push('/dashboard')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">
    <div class="login-box">
      <span class="badge">管理端 · 独立部署单元</span>
      <h1 style="font-size: 22px;">丰麟云枢 运营管理端</h1>
      <p class="muted" style="font-size: 13px; margin: 8px 0 22px;">
        仅平台管理员可登录；独立客户端、独立网关（8090）、独立权限域。
      </p>
      <form @submit.prevent="submit">
        <div class="field">
          <label>管理员账号</label>
          <input v-model="username" autocomplete="username" />
        </div>
        <div class="field">
          <label>密码</label>
          <input v-model="password" type="password" autocomplete="current-password" />
        </div>
        <div class="error">{{ error }}</div>
        <button class="btn primary" style="width: 100%;" :disabled="loading">
          {{ loading ? '登录中…' : '登录管理端' }}
        </button>
      </form>
      <p style="font-size: 12px; margin-top: 18px;" class="muted">
        演示账号：platformadmin / Admin@12345
      </p>
      <a :href="workbenchUrl" style="font-size: 13px; color: var(--teal);">← 返回用户端工作台</a>
    </div>
  </div>
</template>
