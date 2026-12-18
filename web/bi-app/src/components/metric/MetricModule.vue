<script setup>
import { computed, inject, onMounted, ref, watch } from 'vue'
import MetricCatalogView from './MetricCatalogView.vue'
import MetricDetailView from './MetricDetailView.vue'
import AssetCatalogView from './AssetCatalogView.vue'
import QualityRuleView from './QualityRuleView.vue'
import GlossaryView from './GlossaryView.vue'
import { BI_PERMISSIONS } from '../../constants'
import { metricActionStates, missingPermissionNotes } from '../../permissions'

const props = defineProps({
  sub: { type: String, default: 'metrics' },
  refreshToken: { type: Number, default: 0 },
  initialMetric: { type: String, default: '' }
})

const { client, permissionSet, showToast } = inject('bi')

const selectedMetricId = ref(props.initialMetric || '')
const metric = ref(null)
const loading = ref(false)
const error = ref('')

const actions = computed(() => metricActionStates({ permissionSet: permissionSet.value }))
const permissionNotes = computed(() => missingPermissionNotes(permissionSet.value, [
  BI_PERMISSIONS.METRIC_WRITE
]))

async function loadDetail(id = selectedMetricId.value) {
  if (!id) {
    return
  }
  loading.value = true
  error.value = ''
  try {
    metric.value = await client.value.metric(id)
  } catch (e) {
    error.value = e.message || '指标详情加载失败'
  } finally {
    loading.value = false
  }
}

function open(item) {
  selectedMetricId.value = item.id
  metric.value = null
  loadDetail(item.id)
}

function back() {
  selectedMetricId.value = ''
  metric.value = null
  error.value = ''
}

function edit() {
  if (!actions.value.edit.allowed) {
    showToast(actions.value.edit.reason)
    return
  }
  showToast('已创建指标版本变更草稿，待数据治理委员会审批（演示）')
}

watch(() => props.refreshToken, () => {
  if (props.sub === 'metrics' && selectedMetricId.value) {
    loadDetail()
  }
})

watch(() => props.sub, value => {
  if (value !== 'metrics') {
    selectedMetricId.value = ''
    metric.value = null
  }
})

onMounted(() => {
  if (selectedMetricId.value) {
    loadDetail()
  }
})
</script>

<template>
  <div class="bi-metric">
    <template v-if="sub === 'metrics'">
      <MetricDetailView
        v-if="selectedMetricId"
        :metric="metric"
        :loading="loading"
        :error="error"
        :actions="actions"
        :permission-notes="permissionNotes"
        @back="back"
        @edit="edit"
        @retry="loadDetail()"
      />
      <MetricCatalogView v-else :refresh-token="refreshToken" @open="open" />
    </template>

    <AssetCatalogView v-else-if="sub === 'assets'" :refresh-token="refreshToken" />
    <QualityRuleView v-else-if="sub === 'quality'" :refresh-token="refreshToken" />
    <GlossaryView v-else :refresh-token="refreshToken" />
  </div>
</template>
