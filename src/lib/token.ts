const KEY = 'kencana_token'

/** Penyimpanan token Bearer Sanctum. Dipakai oleh http.ts dan auth store. */
export const tokenStorage = {
  get: (): string | null => localStorage.getItem(KEY),
  set: (token: string) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
}
