import axios, { AxiosError } from 'axios'
import { computed, ref } from 'vue'

import { notifyError } from '@/lib/toast'
import { tokenStorage } from '@/lib/token'
import type { ApiErrorBody } from '@/types'

/** Satu-satunya instance axios aplikasi (REST API Laravel). Semua modul di src/api memakai ini. */

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { Accept: 'application/json' },
  timeout: 15000,
})

/**
 * Jumlah request pengambilan data (GET) yang sedang berjalan; dasar overlay loading halaman.
 * Simpan/ubah tidak dihitung karena tombolnya sudah punya spinner sendiri, begitu juga unduhan
 * file (blob) yang punya indikatornya sendiri.
 */
const pendingLoads = ref(0)
export const isPageLoading = computed(() => pendingLoads.value > 0)

function isPageLoad(config: { method?: string; responseType?: string }): boolean {
  return (config.method ?? 'get').toLowerCase() === 'get' && config.responseType !== 'blob'
}

http.interceptors.request.use((config) => {
  if (isPageLoad(config)) pendingLoads.value++
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (response) => {
    if (isPageLoad(response.config)) pendingLoads.value--
    return response
  },
  async (error: AxiosError<ApiErrorBody>) => {
    if (error.config && isPageLoad(error.config)) pendingLoads.value--
    const status = error.response?.status
    const message = error.response?.data?.message

    if (!error.response) {
      // Server mati, CORS, timeout, atau jaringan putus.
      notifyError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.', 'Koneksi gagal')
    } else if (status === 401) {
      const hadToken = tokenStorage.get() !== null
      // Import saat dibutuhkan: router & store ikut mengimpor modul API (hindari impor melingkar).
      const [{ useAuthStore }, { default: router }] = await Promise.all([
        import('@/stores/auth'),
        import('@/router'),
      ])
      useAuthStore().clear()
      const route = router.currentRoute.value
      if (route.meta.requiresAuth) {
        if (hadToken) notifyError('Sesi berakhir, silakan login kembali.', 'Sesi berakhir')
        await router.push({ name: 'login', query: { redirect: route.fullPath } })
      }
    } else if (status === 409 || status === 403 || status === 429) {
      notifyError(message ?? 'Permintaan ditolak.')
    } else if (status && status >= 500) {
      notifyError('Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.')
    }
    // 404 & 422 tidak di-toast: ditangani oleh halaman/form yang memanggil.

    return Promise.reject(error)
  },
)

// ---- Helper untuk halaman & form ----

/** Error validasi 422 per field, mis. `{ name: 'Nama wajib diisi.' }`. Kosong jika bukan 422. */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof AxiosError) || error.response?.status !== 422) return {}
  const errors = (error.response.data as ApiErrorBody | undefined)?.errors ?? {}
  return Object.fromEntries(
    Object.entries(errors).flatMap(([field, messages]) => (messages[0] ? [[field, messages[0]]] : [])),
  )
}

/** Pesan utama dari server, atau fallback. */
export function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan.'): string {
  if (error instanceof AxiosError) {
    return (error.response?.data as ApiErrorBody | undefined)?.message ?? fallback
  }
  return fallback
}

export function isNotFound(error: unknown): boolean {
  return error instanceof AxiosError && error.response?.status === 404
}
