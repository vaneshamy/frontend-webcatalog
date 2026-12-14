import { http } from './http'
import type { DashboardSummary, Wrapped } from '@/types'

export async function getDashboard(): Promise<DashboardSummary> {
  const { data } = await http.get<Wrapped<DashboardSummary>>('/admin/dashboard')
  return data.data
}
