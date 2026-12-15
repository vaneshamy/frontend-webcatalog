import { http } from './http'
import type { DashboardSummary, StockAlerts, Wrapped } from '@/types'

export async function getDashboard(): Promise<DashboardSummary> {
  const { data } = await http.get<Wrapped<DashboardSummary>>('/admin/dashboard')
  return data.data
}

export async function getStockAlerts(): Promise<StockAlerts> {
  const { data } = await http.get<StockAlerts>('/admin/stock-alerts')
  return data
}
