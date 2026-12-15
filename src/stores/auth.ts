import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import * as authApi from '@/api/auth'
import { tokenStorage } from '@/lib/token'
import type { User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(tokenStorage.get())
  const user = ref<User | null>(null)

  const isLoggedIn = computed(() => token.value !== null)

  async function login(email: string, password: string, remember = false) {
    const result = await authApi.login(email, password, remember)
    token.value = result.token
    user.value = result.user
    tokenStorage.set(result.token, remember)
  }

  /** Ambil data admin bila token ada tapi user belum dimuat (mis. setelah refresh). */
  async function fetchUser() {
    if (!token.value || user.value) return
    user.value = await authApi.fetchMe()
  }

  /** Hapus sesi di sisi klien. Dipanggil juga oleh interceptor saat 401. */
  function clear() {
    token.value = null
    user.value = null
    tokenStorage.clear()
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch {
      // Token mungkin sudah tidak berlaku; sesi lokal tetap dihapus.
    } finally {
      clear()
    }
  }

  return { token, user, isLoggedIn, login, fetchUser, clear, logout }
})
