<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  label: string
  value: number
  icon: string
  /** Kelas warna ikon, mis. 'bg-green-50 text-green-600'. */
  tone: string
  /** Bila diisi, kartu menjadi link (mis. ke daftar produk terfilter). */
  to?: RouteLocationRaw
}>()
</script>

<template>
  <component
    :is="to ? 'RouterLink' : 'div'"
    :to="to"
    class="flex items-center gap-4 rounded-xl border border-surface-200 bg-white p-5"
    :class="{ 'transition hover:border-primary-200 hover:shadow-sm': to }"
  >
    <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" :class="tone">
      <i :class="icon" class="text-xl" />
    </span>
    <div class="min-w-0">
      <p class="truncate text-sm text-surface-500">{{ label }}</p>
      <p class="text-2xl font-bold text-surface-900">{{ value.toLocaleString('id-ID') }}</p>
    </div>
  </component>
</template>
