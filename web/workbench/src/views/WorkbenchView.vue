<script setup>
import { useRouter } from 'vue-router'
import { session, logout } from '../store'

const router = useRouter()

const apps = [
  { key: 'expense', brand: '丰麟云财务', name: '丰麟云财务·费用报销', desc: '报销申请、借款、预算占用与审批', status: 'READY', path: '/apps/expense' },
  { key: 'hcm', brand: '丰麟云人力', name: '丰麟云人力', desc: '组织、员工、薪酬、考勤与绩效', status: 'P1' },
  { key: 'oa', brand: '丰麟云协同', name: '丰麟云协同', desc: '公文、会议、待办与知识库', status: 'P1' },
  { key: 'crm', brand: '丰麟云客户', name: '丰麟云客户', desc: '线索、商机、客户与服务工单', status: 'P2' },
  { key: 'scm', brand: '丰麟云供应链', name: '丰麟云供应链', desc: '采购、库存、物流与供应商协同', status: 'P2' },
  { key: 'bi', brand: '丰麟云数据', name: '丰麟云数据', desc: '自助分析、指标看板与订阅', status: 'P2' }
]

const todos = [
  { title: '报销单 EXP202612010001 待审批', from: '丰麟云财务' },
  { title: '合同 CR-2026-018 待会签', from: '丰麟云合同' },
  { title: '新员工入职办理（3 人）', from: '丰麟云人力' }
]

function open(app) {
  if (app.status === 'READY') {
    router.push(app.path)
  }
}

function signOut() {
  logout()
  router.push('/login')
}
</script>

<template>
  <div>
    <header class="topbar">
      <div class="brand">丰麟云枢 · 统一工作台</div>
      <div class="who">
        <span>{{ session.tenantName }}</span>
        <span>{{ session.user?.displayName }}</span>
        <button class="btn ghost" @click="signOut">退出</button>
      </div>
    </header>

    <div class="page">
      <div class="page-head">
        <div>
          <h1>{{ session.tenantName }} · 工作台</h1>
          <p class="muted" style="margin-top: 8px;">
            单一入口聚合全部已订阅产品，令牌已绑定租户 {{ session.tenantId }}
          </p>
        </div>
        <span class="pill">租户上下文已生效</span>
      </div>

      <div class="stats">
        <div class="stat">
          <div class="muted">待办</div>
          <div class="num">3</div>
        </div>
        <div class="stat">
          <div class="muted">未读消息</div>
          <div class="num">5</div>
        </div>
        <div class="stat">
          <div class="muted">已订阅应用</div>
          <div class="num">1</div>
        </div>
        <div class="stat">
          <div class="muted">当前角色</div>
          <div class="num" style="font-size: 16px; padding-top: 8px;">
            {{ session.roles.join(' / ') || '—' }}
          </div>
        </div>
      </div>

      <h2 style="font-size: 17px; margin: 26px 0 14px;">我的应用</h2>
      <div class="app-grid">
        <div
          v-for="app in apps"
          :key="app.key"
          class="app-card"
          :class="{ ready: app.status === 'READY' }"
          @click="open(app)"
        >
          <div class="brandline">{{ app.brand }}</div>
          <h3>{{ app.name }}</h3>
          <p>{{ app.desc }}</p>
          <div>
            <span v-if="app.status === 'READY'" class="pill">打开应用 →</span>
            <span v-else class="pill gray">{{ app.status }} 规划中</span>
          </div>
        </div>
      </div>

      <h2 style="font-size: 17px; margin: 30px 0 14px;">统一待办</h2>
      <div class="card">
        <table>
          <thead>
            <tr><th>事项</th><th>来源产品</th><th>状态</th></tr>
          </thead>
          <tbody>
            <tr v-for="todo in todos" :key="todo.title">
              <td>{{ todo.title }}</td>
              <td>{{ todo.from }}</td>
              <td><span class="pill gray">待处理</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="muted" style="margin-top: 24px; font-size: 12px;">
        管理端为独立部署单元（端口 5174），使用独立客户端与更强的认证策略；用户端不暴露管理接口。
      </p>
    </div>
  </div>
</template>
