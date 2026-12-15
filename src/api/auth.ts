import { http } from './http'
import type { LoginResponse, ResetPasswordPayload, User, Wrapped } from '@/types'

/** remember = "Ingat perangkat ini": server memberi token berumur panjang. */
export async function login(
  email: string,
  password: string,
  remember: boolean,
): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/login', { email, password, remember })
  return data
}

export async function logout(): Promise<void> {
  await http.post('/auth/logout')
}

export async function fetchMe(): Promise<User> {
  const { data } = await http.get<Wrapped<User>>('/auth/me')
  return data.data
}

/** Kirim link reset ke email. Pesan sukses selalu sama, terdaftar atau tidak. */
export async function forgotPassword(email: string): Promise<string> {
  const { data } = await http.post<{ message: string }>('/auth/forgot-password', { email })
  return data.message
}

export async function resetPassword(payload: ResetPasswordPayload): Promise<string> {
  const { data } = await http.post<{ message: string }>('/auth/reset-password', payload)
  return data.message
}
