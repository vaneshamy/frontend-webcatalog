import type { ToastServiceMethods } from 'primevue/toastservice'

/**
 * Akses Toast dari luar komponen (mis. interceptor axios).
 * Diisi sekali di main.ts setelah ToastService dipasang.
 */
let toast: ToastServiceMethods | null = null

export function setGlobalToast(instance: ToastServiceMethods) {
  toast = instance
}

export function notifyError(detail: string, summary = 'Terjadi kesalahan') {
  toast?.add({ severity: 'error', summary, detail, life: 5000 })
}
