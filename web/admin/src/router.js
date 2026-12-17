import { createRouter, createWebHistory } from 'vue-router'
import { session } from './store'
import AdminLoginView from './views/AdminLoginView.vue'
import AdminDashboardView from './views/AdminDashboardView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/login', name: 'login', component: AdminLoginView, meta: { public: true } },
    { path: '/dashboard', name: 'dashboard', component: AdminDashboardView }
  ]
})

router.beforeEach(to => {
  if (to.meta.public) {
    return session.token ? { name: 'dashboard' } : true
  }
  return session.token ? true : { name: 'login' }
})
