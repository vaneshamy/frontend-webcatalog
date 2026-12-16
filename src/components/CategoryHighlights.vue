<script setup lang="ts">
import type { CategoryHighlight } from '@/types'

/**
 * Grid keunggulan kategori (ikon + judul + keterangan) untuk halaman katalog.
 * Jumlah ganjil: sel terakhir melebar agar tidak ada sel kosong.
 */
const { highlights, compact = false } = defineProps<{
  highlights: CategoryHighlight[]
  /** Ringkas: ikon + judul saja dalam satu baris (header katalog). */
  compact?: boolean
}>()
</script>

<template>
  <ul v-if="compact" class="flex flex-wrap gap-x-5 gap-y-2">
    <li
      v-for="highlight in highlights"
      :key="highlight.title"
      class="flex items-center gap-2 text-sm font-medium text-surface-700"
    >
      <i :class="`pi pi-${highlight.icon}`" class="text-primary-600" aria-hidden="true" />
      {{ highlight.title }}
    </li>
  </ul>
  <ul
    v-else
    class="grid gap-px overflow-hidden rounded-xl border border-surface-200 bg-surface-200 sm:grid-cols-2"
    :class="highlights.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'"
  >
    <li
      v-for="(highlight, index) in highlights"
      :key="highlight.title"
      class="flex gap-4 bg-white p-5 sm:p-6"
      :class="{
        'sm:col-span-2': highlights.length % 2 === 1 && index === highlights.length - 1,
        'lg:col-span-1': highlights.length % 3 === 0,
      }"
    >
      <span
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600"
        aria-hidden="true"
      >
        <i :class="`pi pi-${highlight.icon}`" class="text-lg" />
      </span>
      <div class="min-w-0">
        <p class="font-semibold text-surface-900">{{ highlight.title }}</p>
        <p v-if="highlight.description" class="mt-1 text-sm leading-relaxed text-surface-500">
          {{ highlight.description }}
        </p>
      </div>
    </li>
  </ul>
</template>
