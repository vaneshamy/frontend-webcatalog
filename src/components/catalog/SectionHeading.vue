<script setup lang="ts">
/** Judul section halaman publik: eyebrow merah + judul besar, keterangan opsional lewat slot. */
defineProps<{ eyebrow: string; title: string }>()
</script>

<template>
  <header>
    <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary-600">{{ eyebrow }}</p>
    <h2
      class="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-surface-900 sm:text-4xl"
    >
      {{ title }}
    </h2>
    <p v-if="$slots.default" class="mt-2 text-sm text-surface-500"><slot /></p>
  </header>
</template>
