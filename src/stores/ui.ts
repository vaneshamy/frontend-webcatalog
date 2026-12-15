import { ref } from 'vue'
import { defineStore } from 'pinia'

/** Status tampilan yang dibagi antara halaman dan layout publik. */
export const useUiStore = defineStore('ui', () => {
  /** True selama hero beranda belum memunculkan kontennya; tombol WhatsApp melayang disembunyikan. */
  const heroIntroActive = ref(false)

  return { heroIntroActive }
})
