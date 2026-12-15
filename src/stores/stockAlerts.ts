import { ref } from 'vue'
import { defineStore } from 'pinia'

import { getStockAlerts } from '@/api/dashboard'
import type { StockAlerts } from '@/types'

/** Notifikasi stok di header admin: produk Published yang stoknya habis atau menipis. */
export const useStockAlertsStore = defineStore('stockAlerts', () => {
  const alerts = ref<StockAlerts | null>(null)
  const loading = ref(false)

  /** Muat ulang daftar; dipanggil saat pindah halaman admin dan setelah data produk berubah. */
  async function refresh() {
    loading.value = true
    try {
      alerts.value = await getStockAlerts()
    } catch {
      // Notifikasi bersifat pelengkap; error jaringan sudah di-toast oleh interceptor.
    } finally {
      loading.value = false
    }
  }

  return { alerts, loading, refresh }
})
