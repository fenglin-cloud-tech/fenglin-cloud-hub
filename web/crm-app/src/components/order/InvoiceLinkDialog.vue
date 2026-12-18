<script setup>
import { computed, ref } from 'vue'
import StatusBadge from '../StatusBadge.vue'
import { currency, dateText } from '../../format'

const props = defineProps({
  order: { type: Object, default: null },
  candidates: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['close', 'submit'])

const selected = ref(props.candidates.filter(item => item.linked).map(item => item.id))

function toggle(id) {
  if (selected.value.includes(id)) {
    selected.value = selected.value.filter(item => item !== id)
  } else {
    selected.value = [...selected.value, id]
  }
}

const totalAmount = computed(() => props.candidates
  .filter(item => selected.value.includes(item.id))
  .reduce((total, item) => total + Number(item.amount || 0), 0))

function submit() {
  emit('submit', selected.value)
}
</script>

<template>
  <div class="crm-drawer-mask" role="presentation" @click.self="emit('close')">
    <div class="crm-modal" style="width: min(720px, 96vw);" role="dialog" aria-modal="true" aria-label="关联销售发票">
      <header class="crm-drawer-head">
        <div>
          <h2>关联销售发票</h2>
          <p class="crm-drawer-sub">{{ order?.no }} · {{ order?.accountName }} · 已选 {{ selected.length }} 张 / {{ currency(totalAmount) }}</p>
        </div>
        <button class="crm-close" type="button" aria-label="关闭" @click="emit('close')">关闭</button>
      </header>

      <div class="crm-drawer-body">
        <div v-if="candidates.length" class="crm-version-list">
          <label v-for="invoice in candidates" :key="invoice.id" class="crm-version" style="cursor: pointer;">
            <div style="display: flex; align-items: flex-start; gap: 10px;">
              <input
                type="checkbox"
                :checked="selected.includes(invoice.id)"
                :aria-label="`关联发票 ${invoice.no}`"
                @change="toggle(invoice.id)"
              />
              <div>
                <strong>{{ invoice.no }}</strong>
                <StatusBadge kind="invoice" :value="invoice.status" style="margin-left: 6px;" />
                <div class="crm-version-note">
                  {{ dateText(invoice.issuedAt) }} 开票 · 到期 {{ dateText(invoice.dueAt) }}
                  <template v-if="invoice.contractNo"> · {{ invoice.contractNo }}</template>
                </div>
              </div>
            </div>
            <div style="text-align: right;">
              <div class="crm-num">{{ currency(invoice.amount) }}</div>
              <div class="crm-version-note">已收 {{ currency(invoice.paidAmount) }}</div>
            </div>
          </label>
        </div>
        <p v-else class="crm-muted" style="margin: 0; font-size: 11.5px;">
          当前客户暂无可关联的销售发票，请先在财务域开具发票。
        </p>

        <p v-if="error" class="crm-error">{{ error }}</p>
        <p class="crm-hint">关联后订单已回款金额与回款状态将按所选发票自动汇总。</p>
      </div>

      <footer class="crm-drawer-foot">
        <button class="crm-btn" type="button" @click="emit('close')">取消</button>
        <button class="crm-btn copper" type="button" :disabled="submitting" @click="submit">
          {{ submitting ? '保存中…' : '保存关联' }}
        </button>
      </footer>
    </div>
  </div>
</template>
