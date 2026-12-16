<script setup lang="ts">
import { toRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import { useCountUp } from '@/composables/useCountUp'
import { formatNumber } from '@/lib/format'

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
    class="group relative flex flex-col gap-4 overflow-hidden rounded-lg border border-surface-200 bg-white p-4 sm:p-5"
    :class="{ 'transition-all duration-300 hover:-translate-y-1 hover:shadow-lg': to }"
  >
    <div class="flex items-start justify-between gap-2">
      <p class="text-[11px] font-semibold uppercase tracking-[0.15em] text-surface-500">
        {{ label }}
      </p>
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-transform duration-300 group-hover:scale-110"
        :class="tone"
      >
        <i :class="icon" />
      </span>
    </div>
    <p class="font-display text-4xl font-bold leading-none tabular-nums text-surface-900">
      {{ formatNumber(displayValue) }}
    </p>

    <!-- Garis merah yang memanjang saat disorot -->
    <span
      v-if="to"
      class="absolute bottom-0 left-0 h-0.5 w-0 bg-primary-500 transition-all duration-500 ease-out group-hover:w-full"
    />
  </component>
</template>
