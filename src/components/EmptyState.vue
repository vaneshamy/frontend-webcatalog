<script setup lang="ts">
withDefaults(defineProps<{ icon?: string; title: string; description?: string }>(), {
  icon: 'pi pi-inbox',
  description: undefined,
})
</script>

<template>
  <div
    class="flex animate-scale-in flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-surface-300 bg-white px-6 py-14 text-center"
  >
    <span
      class="flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 text-primary-500 ring-8 ring-primary-50/50"
    >
      <i :class="icon" class="text-2xl" />
    </span>
    <h3 class="text-lg font-semibold text-surface-900">{{ title }}</h3>
    <p v-if="description" class="max-w-md text-sm text-surface-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
