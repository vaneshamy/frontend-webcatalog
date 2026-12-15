<script setup lang="ts">
/** Logo teks Kencana. `dark` = untuk latar gelap; `caption` mengganti teks kecil di bawahnya. */
withDefaults(defineProps<{ dark?: boolean; caption?: string }>(), {
  dark: false,
  caption: 'Ahlinya Baja Ringan',
})
</script>

<template>
  <span class="block leading-none">
    <span class="block font-display text-2xl font-bold tracking-wide text-primary-500">
      KENCANA
    </span>
    <span
      class="mt-1 block text-[10px] font-semibold uppercase tracking-[0.3em]"
      :class="dark ? 'text-zinc-400' : 'text-surface-500'"
    >
      {{ caption }}
    </span>
  </span>
</template>
