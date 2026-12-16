<script setup lang="ts">
import { isPageLoading } from '@/api/http'

/** Lapisan loading untuk seluruh area konten selama data halaman sedang diambil. */
</script>

<template>
  <Transition name="page-loading">
    <div
      v-if="isPageLoading"
      class="absolute inset-0 z-10 bg-surface-50/70 backdrop-blur-[1px]"
      role="status"
      aria-label="Memuat data"
    >
      <!-- Sticky: spinner tetap di tengah layar walau kontennya panjang & digulir. -->
      <div class="sticky top-16 flex h-[calc(100vh-4rem)] max-h-full items-center justify-center">
        <span
          class="size-10 animate-spin rounded-full border-[3px] border-primary-100 border-t-primary-500"
        />
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.page-loading-enter-active {
  transition: opacity 0.2s ease;
  /* Jeda singkat agar request cepat tidak membuat overlay berkedip. */
  transition-delay: 0.15s;
}
.page-loading-leave-active {
  transition: opacity 0.2s ease;
}
.page-loading-enter-from,
.page-loading-leave-to {
  opacity: 0;
}
</style>
