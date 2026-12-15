import { http } from './http'
import type { Order, OrderPayload, OrderQuery, OrderStatus, Paginated, Wrapped } from '@/types'

/** Daftar pesanan terbaru lebih dulu (10 per halaman). */
export async function getOrders(query: OrderQuery = {}): Promise<Paginated<Order>> {
  const { data } = await http.get<Paginated<Order>>('/admin/orders', { params: query })
  return data
}

export async function getOrder(id: number): Promise<Order> {
  const { data } = await http.get<Wrapped<Order>>(`/admin/orders/${id}`)
  return data.data
}

/** Pesanan baru berstatus Baru; stok belum dipotong. */
export async function createOrder(payload: OrderPayload): Promise<Order> {
  const { data } = await http.post<Wrapped<Order>>('/admin/orders', payload)
  return data.data
}

/** Hanya pesanan berstatus Baru yang bisa diubah (selain itu 409). */
export async function updateOrder(id: number, payload: OrderPayload): Promise<Order> {
  const { data } = await http.put<Wrapped<Order>>(`/admin/orders/${id}`, payload)
  return data.data
}

/**
 * Konfirmasi memotong stok semua barang (gagal 422 bila ada yang kurang);
 * batal setelah dikonfirmasi mengembalikan stok.
 */
export async function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  const { data } = await http.patch<Wrapped<Order>>(`/admin/orders/${id}/status`, { status })
  return data.data
}
