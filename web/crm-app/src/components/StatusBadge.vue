<script setup>
import { computed } from 'vue'
import {
  ACCOUNT_LEVELS,
  ACCOUNT_STATUSES,
  COMPETITOR_THREATS,
  CONTRACT_STATUSES,
  INVOICE_STATUSES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  OPPORTUNITY_STAGES,
  QUOTE_STATUSES,
  TIMELINE_TYPES,
  metaOf
} from '../constants'

const props = defineProps({
  kind: { type: String, default: 'account' },
  value: { type: String, default: '' },
  label: { type: String, default: '' },
  tone: { type: String, default: '' }
})

const MAPS = {
  account: ACCOUNT_STATUSES,
  level: ACCOUNT_LEVELS,
  lead: LEAD_STATUSES,
  leadSource: LEAD_SOURCES,
  stage: OPPORTUNITY_STAGES,
  quote: QUOTE_STATUSES,
  contract: CONTRACT_STATUSES,
  invoice: INVOICE_STATUSES,
  timeline: TIMELINE_TYPES,
  threat: COMPETITOR_THREATS
}

const meta = computed(() => {
  if (props.label) {
    return { label: props.label, tone: props.tone || 'gray' }
  }
  const map = MAPS[props.kind] || ACCOUNT_STATUSES
  const found = metaOf(map, props.value)
  return { label: found.label, tone: found.tone || 'gray' }
})
</script>

<template>
  <span class="crm-badge" :class="meta.tone">{{ meta.label }}</span>
</template>
