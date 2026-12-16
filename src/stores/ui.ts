import { ref } from 'vue'
import { defineStore } from 'pinia'

/** Status tampilan yang dibagi antara halaman dan layout publik. */
export const useUiStore = defineStore('ui', () => {
  /** True selama hero beranda belum memunculkan kontennya; tombol WhatsApp melayang disembunyikan. */
  const heroIntroActive = ref(false)
  /** True selama bar beli di bawah layar (detail produk, mobile) tampil; tombol WhatsApp melayang mengalah. */
  const buyBarActive = ref(false)

  return { heroIntroActive, buyBarActive }
})
