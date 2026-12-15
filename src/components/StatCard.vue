<script setup lang="ts">
import { toRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import { useCountUp } from '@/composables/useCountUp'

const props = defineProps<{
  label: string
  value: number
  icon: string
  /** Kelas warna ikon, mis. 'bg-green-50 text-green-600'. */
  tone: string
  /** Bila diisi, kartu menjadi link (mis. ke daftar produk terfilter). */
  to?: RouteLocationRaw
}>()

const displayValue = useCountUp(toRef(props, 'value'))
</script>

<template>
  <component
    :is="to ? 'RouterLink' : 'div'"
    :to="to"
    class="group relative flex flex-col items-start gap-3 overflow-hidden rounded-2xl border border-surface-200 bg-white p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5"
    :class="{
      'transition-all duration-300 hover:-translate-y-1 hover:border-primary-200 hover:shadow-lg': to,
    }"
  >
    <span
      class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 sm:h-12 sm:w-12"
      :class="tone"
    >
      <i :class="icon" class="text-lg sm:text-xl" />
    </span>
    <div class="min-w-0">
      <p class="truncate text-sm text-surface-500">{{ label }}</p>
      <p class="text-2xl font-bold tabular-nums text-surface-900">
        {{ displayValue.toLocaleString('id-ID') }}
      </p>
    </div>
    <i
      v-if="to"
      class="pi pi-arrow-right absolute right-4 top-4 text-xs text-surface-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-primary"
    />
  </component>
</template>
