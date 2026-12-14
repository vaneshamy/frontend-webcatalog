import { http } from './http'
import type { LoginResponse, User, Wrapped } from '@/types'

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/login', { email, password })
  return data
}

export async function logout(): Promise<void> {
  await http.post('/auth/logout')
}

export async function fetchMe(): Promise<User> {
  const { data } = await http.get<Wrapped<User>>('/auth/me')
  return data.data
}
