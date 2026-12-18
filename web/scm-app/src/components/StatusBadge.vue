<script setup>
import { computed } from 'vue'
import {
  EVALUATION_LEVELS,
  MOVEMENT_TYPES,
  ORDER_STATUSES,
  RECEIPT_TYPES,
  REQUISITION_STATUSES,
  RESERVATION_STATUSES,
  RFQ_STATUSES,
  STOCKTAKE_STATUSES,
  SUPPLIER_CATEGORIES,
  SUPPLIER_GRADES,
  SUPPLIER_STATUSES,
  metaOf
} from '../constants'

const props = defineProps({
  kind: { type: String, default: 'supplier' },
  value: { type: String, default: '' },
  label: { type: String, default: '' },
  tone: { type: String, default: '' }
})

const MAPS = {
  supplier: SUPPLIER_STATUSES,
  category: SUPPLIER_CATEGORIES,
  grade: SUPPLIER_GRADES,
  level: EVALUATION_LEVELS,
  requisition: REQUISITION_STATUSES,
  rfq: RFQ_STATUSES,
  order: ORDER_STATUSES,
  receipt: RECEIPT_TYPES,
  movement: MOVEMENT_TYPES,
  stocktake: STOCKTAKE_STATUSES,
  reservation: RESERVATION_STATUSES
}

const STOCK_STATUS = [
  { value: 'NORMAL', label: '正常', tone: 'ok' },
  { value: 'BELOW_SAFETY', label: '低于安全库存', tone: 'warn' },
  { value: 'OUT_OF_STOCK', label: '无可用库存', tone: 'danger' }
]

const meta = computed(() => {
  if (props.label) {
    return { label: props.label, tone: props.tone || 'gray' }
  }
  if (props.kind === 'stock') {
    return metaOf(STOCK_STATUS, props.value)
  }
  return metaOf(MAPS[props.kind] || SUPPLIER_STATUSES, props.value)
})
</script>

<template>
  <span class="scm-badge" :class="meta.tone">{{ meta.label }}</span>
</template>
