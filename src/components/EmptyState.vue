<script setup lang="ts">
withDefaults(defineProps<{ icon?: string; title: string; description?: string }>(), {
  icon: 'pi pi-inbox',
  description: undefined,
})
</script>

<template>
  <div
    class="flex animate-scale-in flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-surface-300 bg-white px-6 py-14 text-center"
  >
    <span
      class="flex h-14 w-14 items-center justify-center rounded-full bg-surface-100 text-surface-500"
    >
      <i :class="icon" class="text-2xl" />
    </span>
    <h3 class="font-display text-2xl font-bold uppercase text-surface-900">{{ title }}</h3>
    <p v-if="description" class="max-w-md text-sm text-surface-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
