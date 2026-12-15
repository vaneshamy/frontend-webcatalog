const KEY = 'kencana_token'

/**
 * Penyimpanan token Bearer Sanctum. Dipakai oleh http.ts dan auth store.
 *
 * "Ingat perangkat ini" → localStorage (bertahan setelah browser ditutup).
 * Tanpa itu → sessionStorage (hilang saat browser/tab ditutup).
 */
export const tokenStorage = {
  get: (): string | null => localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY),
  set: (token: string, remember: boolean) => {
    tokenStorage.clear()
    ;(remember ? localStorage : sessionStorage).setItem(KEY, token)
  },
  clear: () => {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
  },
}
