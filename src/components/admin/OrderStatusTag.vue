<script setup lang="ts">
import Tag from 'primevue/tag'

import { ORDER_STATUS_LABEL, ORDER_STATUS_SEVERITY } from '@/lib/orderStatus'
import type { OrderStatus } from '@/types'

defineProps<{ status: OrderStatus }>()
</script>

<template>
  <Tag :value="ORDER_STATUS_LABEL[status]" :severity="ORDER_STATUS_SEVERITY[status]" />
</template>
