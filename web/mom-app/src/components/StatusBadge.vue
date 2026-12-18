<script setup>
import { computed } from 'vue'
import {
  BOM_STATUSES,
  ECN_STATUSES,
  MPS_STATUSES,
  MRP_ORDER_TYPES,
  PRIORITIES,
  ROUTE_STATUSES,
  WORK_ORDER_STATUSES,
  metaOf
} from '../constants'

const props = defineProps({
  kind: { type: String, default: 'bom' },
  value: { type: String, default: '' },
  label: { type: String, default: '' },
  tone: { type: String, default: '' }
})

const MAPS = {
  bom: BOM_STATUSES,
  route: ROUTE_STATUSES,
  ecn: ECN_STATUSES,
  mps: MPS_STATUSES,
  priority: PRIORITIES,
  wo: WORK_ORDER_STATUSES,
  mrpType: MRP_ORDER_TYPES
}

const meta = computed(() => {
  if (props.label) {
    return { label: props.label, tone: props.tone || 'gray' }
  }
  return metaOf(MAPS[props.kind] || BOM_STATUSES, props.value)
})
</script>

<template>
  <span class="mom-badge" :class="meta.tone">{{ meta.label }}</span>
</template>
