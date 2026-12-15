<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  src: string | null
  alt: string
  /** Muat langsung (mis. slide yang segera tampil) alih-alih menunggu dekat viewport. */
  eager?: boolean
}>()

// Gambar kosong atau gagal dimuat → tampilkan placeholder.
const failed = ref(false)
watch(
  () => props.src,
  () => (failed.value = false),
)
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    :alt="alt"
    :loading="eager ? 'eager' : 'lazy'"
    class="h-full w-full object-cover"
    @error="failed = true"
  />
  <div
    v-else
    class="flex h-full w-full items-center justify-center bg-surface-100 text-surface-400"
    role="img"
    :aria-label="`${alt} (tidak ada gambar)`"
  >
    <i class="pi pi-image text-3xl" />
  </div>
</template>
