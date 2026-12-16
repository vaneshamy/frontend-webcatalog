<script setup lang="ts">
import Tag from 'primevue/tag'

import { STATUS_LABEL, STATUS_SEVERITY } from '@/lib/status'
import type { ProductStatus } from '@/types'

defineProps<{ status: ProductStatus }>()
</script>

<template>
  <Tag :value="STATUS_LABEL[status]" :severity="STATUS_SEVERITY[status]" />
</template>
