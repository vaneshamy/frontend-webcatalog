<script setup lang="ts">
/**
 * Logo teks Kencana. `dark` = untuk latar gelap; `white` = logo putih (di atas foto/hero);
 * `caption` mengganti teks kecil di bawahnya.
 */
withDefaults(defineProps<{ dark?: boolean; white?: boolean; caption?: string }>(), {
  dark: false,
  white: false,
  caption: 'Ahlinya Baja Ringan',
})
</script>

<template>
  <span class="block leading-none">
    <span
      class="block font-display text-2xl font-bold tracking-wide transition-colors duration-500"
      :class="white ? 'text-white' : 'text-primary-500'"
    >
      KENCANA
    </span>
    <span
      class="mt-1 block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.15em] sm:tracking-[0.3em]"
      :class="white ? 'text-white/70' : dark ? 'text-zinc-400' : 'text-surface-500'"
    >
      {{ caption }}
    </span>
  </span>
</template>
