<script setup lang="ts">
import { computed } from 'vue'

import type { ProductSpec } from '@/types'

/**
 * Lembar spesifikasi di halaman produk: spesifikasi kunci sebagai angka besar,
 * sisanya sebagai tabel label–nilai (dua kolom di layar lebar).
 */
const { specs } = defineProps<{ specs: ProductSpec[] }>()

/** Nilai kunci yang lebih panjang (mis. "Potong sesuai pesanan") dikecilkan agar tetap satu baris. */
const LONG_KEY_SPEC = 12
/** Kolom grid angka besar di layar lebar mengikuti jumlah spesifikasi kunci (maks. 4). */
const KEY_SPEC_COLUMNS = [
  '',
  'lg:grid-cols-1',
  'lg:grid-cols-2',
  'lg:grid-cols-3',
  'lg:grid-cols-4',
]

const keySpecs = computed(() => specs.filter((spec) => spec.is_key))
const otherSpecs = computed(() => specs.filter((spec) => !spec.is_key))
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-surface-200 bg-white">
    <!-- Spesifikasi kunci: garis pemisah dari gap-px di atas latar abu -->
    <dl
      v-if="keySpecs.length > 0"
      class="grid gap-px bg-surface-100"
      :class="[
        keySpecs.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
        KEY_SPEC_COLUMNS[keySpecs.length],
        { 'border-b border-surface-200': otherSpecs.length > 0 },
      ]"
    >
      <div
        v-for="(spec, index) in keySpecs"
        :key="spec.label"
        class="flex flex-col gap-3 bg-white px-5 py-8 sm:px-8"
        :class="{
          'col-span-2 lg:col-span-1':
            keySpecs.length > 1 && index === keySpecs.length - 1 && index % 2 === 0,
        }"
      >
        <dt
          class="border-l-2 border-primary-500 pl-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-surface-500"
        >
          {{ spec.label }}
        </dt>
        <dd
          class="font-display font-bold leading-tight break-words text-surface-900"
          :class="
            spec.value.length > LONG_KEY_SPEC
              ? 'text-2xl sm:text-[1.75rem]'
              : 'text-3xl sm:text-4xl'
          "
        >
          {{ spec.value }}
        </dd>
      </div>
    </dl>
    <dl v-if="otherSpecs.length > 0" class="grid px-5 py-2 sm:px-8 md:grid-cols-2 md:gap-x-12">
      <div
        v-for="spec in otherSpecs"
        :key="spec.label"
        class="flex items-baseline justify-between gap-6 border-t border-surface-100 py-3.5 first:border-t-0 md:nth-2:border-t-0"
      >
        <dt class="shrink-0 text-sm text-surface-500">{{ spec.label }}</dt>
        <dd class="text-right font-medium break-words text-surface-900">{{ spec.value }}</dd>
      </div>
    </dl>
  </div>
</template>
