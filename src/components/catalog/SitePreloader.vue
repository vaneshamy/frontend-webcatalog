<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import RoofTruss from '@/components/common/RoofTruss.vue'

/**
 * Animasi pembuka saat pengunjung pertama kali membuka beranda.
 * Tampil sekali per sesi browser (sessionStorage) dan dilewati bila pengguna
 * memilih "kurangi animasi".
 */
const STORAGE_KEY = 'kencana:intro-shown'
/**
 * Urutan: rangka tergambar (0–1,5 dtk) → logo muncul (1,2 dtk) → tahan sebentar → tutup.
 * Bar progres terisi sepanjang durasi ini, jadi penuh tepat saat layar ditutup.
 */
const DURATION_MS = 2400

function shouldShow(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return sessionStorage.getItem(STORAGE_KEY) === null
  } catch {
    return false // storage diblokir browser: lewati animasi
  }
}

const emit = defineEmits<{
  /** Animasi selesai/dilewati (atau memang tidak ditampilkan): konten halaman boleh mulai beranimasi. */
  done: []
}>()

const visible = ref(shouldShow())
let timer = 0

function lockScroll(locked: boolean) {
  document.documentElement.style.overflow = locked ? 'hidden' : ''
}

function close() {
  window.clearTimeout(timer)
  visible.value = false
}

function finish() {
  lockScroll(false)
  emit('done')
}

onMounted(() => {
  if (!visible.value) {
    emit('done')
    return
  }
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // abaikan: animasi tetap berjalan sekali untuk halaman ini
  }
  lockScroll(true)
  timer = window.setTimeout(close, DURATION_MS)
})

onUnmounted(() => {
  window.clearTimeout(timer)
  lockScroll(false)
})
</script>

<template>
  <Transition name="preloader" @after-leave="finish">
    <div
      v-if="visible"
      class="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-zinc-950 px-6"
      role="status"
      aria-label="Memuat halaman"
    >
      <RoofTruss intro class="w-full max-w-sm" />

      <div class="mt-6 animate-fade-up text-center [animation-delay:1200ms]">
        <span
          class="preloader-logo block font-display text-5xl font-bold tracking-[0.25em] text-primary-500"
        >
          KENCANA
        </span>
        <span class="mt-2 block text-xs font-semibold uppercase tracking-[0.45em] text-zinc-400">
          Ahlinya Baja Ringan
        </span>
      </div>

      <div
        class="mt-10 h-px w-56 animate-fade-in overflow-hidden bg-zinc-800 [animation-delay:200ms]"
      >
        <div class="preloader-bar h-full bg-primary-500" />
      </div>

      <button
        type="button"
        class="absolute bottom-8 animate-fade-in text-xs font-semibold [animation-delay:600ms] uppercase tracking-[0.3em] text-zinc-500 transition-colors hover:text-zinc-200"
        @click="close"
      >
        Lewati
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.preloader-logo {
  /* Satu kali menyala setelah logo muncul, bukan berulang. */
  animation: logo-glow 1s ease-in-out 1.5s both;
}
.preloader-bar {
  box-shadow: 0 0 10px var(--p-primary-500);
  animation: progress 2.2s cubic-bezier(0.45, 0, 0.25, 1) both;
}

@keyframes logo-glow {
  0%,
  100% {
    text-shadow: 0 0 0 transparent;
  }
  50% {
    text-shadow: 0 0 24px color-mix(in srgb, var(--p-primary-500) 70%, transparent);
  }
}
@keyframes progress {
  from {
    width: 0;
  }
  to {
    width: 100%;
  }
}

.preloader-leave-active {
  transition: opacity 0.5s ease;
}
.preloader-leave-to {
  opacity: 0;
}
</style>
