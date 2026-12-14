import type { ToastServiceMethods } from 'primevue/toastservice'

/**
 * Akses Toast dari luar komponen (mis. interceptor axios).
 * Diisi sekali di main.ts setelah ToastService dipasang.
 */
let toast: ToastServiceMethods | null = null

export function setGlobalToast(instance: ToastServiceMethods) {
  toast = instance
}

/** Jeda sebelum pesan yang sama boleh tampil lagi. */
const DEDUPE_MS = 3000
const lastShown = new Map<string, number>()

/**
 * Toast error global. Satu halaman bisa mengirim beberapa request sekaligus (mis. produk +
 * kategori); bila semuanya gagal karena alasan yang sama, cukup tampilkan satu toast.
 */
export function notifyError(detail: string, summary = 'Terjadi kesalahan') {
  const key = `${summary}|${detail}`
  const now = Date.now()
  if (now - (lastShown.get(key) ?? 0) < DEDUPE_MS) return
  lastShown.set(key, now)
  toast?.add({ severity: 'error', summary, detail, life: 5000 })
}
