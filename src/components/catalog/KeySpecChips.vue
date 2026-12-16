<script setup lang="ts">
import { computed } from 'vue'

import type { ProductSpec } from '@/types'

/** Chip spesifikasi kunci (label + nilai) untuk kartu katalog & ringkasan detail produk. */
const { specs = [], limit } = defineProps<{
  specs?: ProductSpec[]
  /** Jumlah chip maksimal. */
  limit: number
}>()

const shown = computed(() => specs.filter((spec) => spec.is_key).slice(0, limit))
</script>

<template>
  <ul v-if="shown.length > 0" class="flex flex-wrap gap-1.5" aria-label="Spesifikasi kunci">
    <li
      v-for="spec in shown"
      :key="spec.label"
      class="inline-flex max-w-full items-baseline gap-1 rounded-md bg-surface-100 px-2 py-0.5 text-[11px] leading-5"
    >
      <span class="shrink-0 text-surface-500">{{ spec.label }}</span>
      <span class="truncate font-semibold text-surface-800">{{ spec.value }}</span>
    </li>
  </ul>
</template>
