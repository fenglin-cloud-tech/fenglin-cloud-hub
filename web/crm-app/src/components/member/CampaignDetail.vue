<script setup>
import { computed } from 'vue'
import StatusBadge from '../StatusBadge.vue'
import StatusState from '../StatusState.vue'
import { CAMPAIGN_CHANNELS, CAMPAIGN_TYPES, MEMBER_LEVELS } from '../../constants'
import { currency, dateText, percent, ratioPercent } from '../../format'

const props = defineProps({
  campaign: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  actions: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['retry', 'status-change'])

const metrics = computed(() => props.campaign?.metrics || props.campaign || {})
const members = computed(() => props.campaign?.members || [])
const segment = computed(() => props.campaign?.segment || null)

const statusActions = computed(() => {
  const status = props.campaign?.status
  return [
    { key: 'RUNNING', label: '开始活动', allowed: ['SCHEDULED', 'PAUSED', 'DRAFT'].includes(status) },
    { key: 'PAUSED', label: '暂停活动', allowed: status === 'RUNNING' },
    { key: 'FINISHED', label: '结束活动', allowed: ['RUNNING', 'PAUSED'].includes(status) }
  ]
})

function typeText(value) {
  return CAMPAIGN_TYPES.find(item => item.value === value)?.label || value || '—'
}

function channelText(value) {
  return CAMPAIGN_CHANNELS.find(item => item.value === value)?.label || value || '—'
}

function levelText(value) {
  return MEMBER_LEVELS.find(item => item.value === value)?.label || value
}
</script>

<template>
  <div class="crm-page-stack">
    <StatusState v-if="loading" state="loading" title="正在加载活动详情…" />
    <StatusState v-else-if="error" state="error" :description="error" @retry="emit('retry')" />
    <template v-else-if="campaign">
      <section class="crm-card">
        <div class="crm-card-head">
          <div class="crm-card-title">
            {{ campaign.name }}
            <StatusBadge kind="campaign" :value="campaign.status" />
          </div>
          <span class="crm-cell-no">{{ campaign.no }}</span>
        </div>
        <div class="crm-card-body">
          <div class="crm-stat-grid cols-6" style="margin-bottom: 14px;">
            <div class="crm-stat is-accent">
              <span class="crm-stat-label">活动收入</span>
              <strong class="crm-stat-value is-currency">{{ currency(metrics.revenue) }}</strong>
              <div class="crm-stat-foot"><span>订单</span><span class="crm-muted">{{ metrics.orderCount }} 单</span></div>
            </div>
            <div class="crm-stat">
              <span class="crm-stat-label">活动成本</span>
              <strong class="crm-stat-value is-currency">{{ currency(metrics.cost) }}</strong>
              <div class="crm-stat-foot"><span>预算</span><span class="crm-muted">{{ currency(metrics.budget) }}</span></div>
            </div>
            <div class="crm-stat">
              <span class="crm-stat-label">ROI</span>
              <strong class="crm-stat-value">{{ ratioPercent(metrics.roi, 0) }}</strong>
              <div class="crm-stat-foot"><span>（收入 - 成本）/ 成本</span><span class="crm-muted">实时</span></div>
            </div>
            <div class="crm-stat">
              <span class="crm-stat-label">会员转化率</span>
              <strong class="crm-stat-value">{{ percent(metrics.conversionRate, 1) }}</strong>
              <div class="crm-stat-foot"><span>已转化 / 覆盖会员</span><span class="crm-muted">活动</span></div>
            </div>
            <div class="crm-stat">
              <span class="crm-stat-label">覆盖会员</span>
              <strong class="crm-stat-value">{{ Number(metrics.memberCount || 0).toLocaleString() }}</strong>
              <div class="crm-stat-foot"><span>已转化</span><span class="crm-ok-text">{{ metrics.convertedCount || 0 }} 人</span></div>
            </div>
            <div class="crm-stat">
              <span class="crm-stat-label">剩余预算</span>
              <strong class="crm-stat-value is-currency">{{ currency(metrics.remainingBudget) }}</strong>
              <div class="crm-stat-foot"><span>线索</span><span class="crm-muted">{{ metrics.leadCount }} 条</span></div>
            </div>
          </div>

          <dl class="crm-facts">
            <div class="crm-fact"><dt>活动类型</dt><dd>{{ typeText(campaign.type) }}</dd></div>
            <div class="crm-fact"><dt>投放渠道</dt><dd>{{ channelText(campaign.channel) }}</dd></div>
            <div class="crm-fact"><dt>负责人</dt><dd>{{ campaign.owner || '—' }}</dd></div>
            <div class="crm-fact"><dt>目标客群</dt><dd>{{ campaign.segmentName || '—' }}</dd></div>
            <div class="crm-fact"><dt>活动周期</dt><dd>{{ dateText(campaign.startDate) }} 至 {{ dateText(campaign.endDate) }}</dd></div>
            <div class="crm-fact"><dt>活动目标</dt><dd>{{ campaign.goal || '—' }}</dd></div>
          </dl>

          <div v-if="segment" class="crm-360-card" style="margin-top: 12px;">
            <div class="crm-360-head">
              <strong>客群规则 · {{ segment.name }}</strong>
              <span class="crm-badge info">{{ segment.memberCount }} 人</span>
            </div>
            <p class="crm-muted" style="margin: 0; font-size: 11.5px;">{{ segment.description }}</p>
            <div class="crm-tags" style="margin-top: 8px;">
              <span v-for="level in segment.criteria?.levels || []" :key="level" class="crm-tag">{{ levelText(level) }}</span>
              <span v-for="tag in segment.criteria?.tags || []" :key="tag" class="crm-tag">{{ tag }}</span>
              <span v-if="segment.criteria?.minSpend" class="crm-tag">累计消费 ≥ {{ currency(segment.criteria.minSpend) }}</span>
              <span v-if="segment.criteria?.lastActiveDays" class="crm-tag">近 {{ segment.criteria.lastActiveDays }} 天活跃</span>
            </div>
          </div>

          <div class="crm-actions" style="justify-content: flex-start; margin-top: 16px;">
            <template v-if="actions.campaign?.visible">
              <button
                v-for="item in statusActions"
                :key="item.key"
                class="crm-btn small"
                type="button"
                :disabled="!item.allowed"
                :title="item.allowed ? '' : '当前状态不可执行该操作'"
                @click="emit('status-change', item.key)"
              >
                {{ item.label }}
              </button>
            </template>
            <span v-else class="crm-muted" style="font-size: 11.5px;">
              {{ actions.campaign?.reason }}，仅可查看活动与 ROI。
            </span>
          </div>
        </div>
      </section>

      <section class="crm-card">
        <div class="crm-card-head">
          <div class="crm-card-title">活动成员 <em>{{ members.length }} 人</em></div>
          <span class="crm-muted" style="font-size: 11px;">圈选 / 触达 / 转化 / 贡献收入</span>
        </div>
        <div class="crm-card-body">
          <div v-if="members.length" class="crm-table-wrap" style="box-shadow: none;">
            <table class="crm-table" style="min-width: 680px;">
              <thead>
                <tr>
                  <th>会员</th>
                  <th>等级</th>
                  <th>状态</th>
                  <th>触达渠道</th>
                  <th>加入时间</th>
                  <th>转化时间</th>
                  <th class="is-right">贡献收入</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in members" :key="item.id">
                  <td>
                    <span class="crm-cell-main" style="font-weight: 500;">{{ item.memberName }}</span>
                    <span class="crm-cell-sub">{{ item.memberNo }}</span>
                  </td>
                  <td><StatusBadge kind="memberLevel" :value="item.level" /></td>
                  <td><StatusBadge kind="campaignMember" :value="item.status" /></td>
                  <td>{{ channelText(item.channel) }}</td>
                  <td>{{ dateText(item.joinedAt) }}</td>
                  <td>{{ item.convertedAt ? dateText(item.convertedAt) : '—' }}</td>
                  <td class="is-right crm-num">{{ currency(item.revenue) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="crm-muted" style="margin: 0; font-size: 11.5px;">活动尚未圈选成员。</p>
        </div>
      </section>
    </template>
  </div>
</template>
