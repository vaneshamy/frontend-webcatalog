<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import { whatsappUrl } from '@/lib/company'

/**
 * Asisten WhatsApp di pojok kanan bawah: kartu sapaan muncul setelah beberapa detik,
 * bisa ditutup (tersimpan per sesi) sehingga tersisa tombol bulat saja.
 */
const { visible = true } = defineProps<{
  /** False = widget disembunyikan (mis. selama intro hero beranda). */
  visible?: boolean
}>()

const STORAGE_KEY = 'kencana:wa-greeting-closed'
const SHOW_AFTER_MS = 2500

function wasClosed(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return false
  }
}

const greeting = ref(false)
const link = whatsappUrl('Halo KENCANA, saya ingin cek stok dan harga produk.')
let timer = 0

onMounted(() => {
  if (!wasClosed()) timer = window.setTimeout(() => (greeting.value = true), SHOW_AFTER_MS)
})
onUnmounted(() => window.clearTimeout(timer))

function closeGreeting() {
  greeting.value = false
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // abaikan: kartu hanya tertutup untuk halaman ini
  }
}
</script>

<template>
  <div
    class="fixed right-4 bottom-4 z-20 flex items-end gap-3 font-jakarta transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:right-6 sm:bottom-6"
    :class="visible ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0'"
    :inert="!visible || undefined"
  >
    <Transition name="greet">
      <div
        v-if="greeting"
        class="relative mb-1 hidden max-w-64 rounded-2xl bg-white py-3 pr-9 pl-4 shadow-xl ring-1 ring-black/5 sm:block"
      >
        <a :href="link" target="_blank" rel="noopener" class="block">
          <span class="block text-sm font-semibold text-surface-900">Tanya Halo KENCANA!</span>
          <span class="mt-0.5 block text-xs text-surface-500">Siap bantu cek stok & harga</span>
        </a>
        <button
          type="button"
          class="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full text-surface-400 transition-colors hover:bg-surface-100 hover:text-surface-700"
          aria-label="Tutup sapaan"
          @click="closeGreeting"
        >
          <i class="pi pi-times text-[10px]" />
        </button>
      </div>
    </Transition>

    <a
      :href="link"
      target="_blank"
      rel="noopener"
      aria-label="Chat Halo KENCANA lewat WhatsApp"
      class="wa-button relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform duration-300 hover:scale-105"
    >
      <i class="pi pi-whatsapp text-2xl" />
      <span
        class="absolute top-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#25D366]"
        aria-hidden="true"
      />
    </a>
  </div>
</template>

<style scoped>
.wa-button::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: inherit;
  animation: wa-pulse 2.4s ease-out infinite;
}
@keyframes wa-pulse {
  from {
    opacity: 0.55;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(1.6);
  }
}

.greet-enter-active {
  transition:
    opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1),
    translate 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.greet-leave-active {
  transition: opacity 0.2s ease;
}
.greet-enter-from {
  opacity: 0;
  translate: 0 12px;
}
.greet-leave-to {
  opacity: 0;
}
</style>
