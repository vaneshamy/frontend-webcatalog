import { http } from './http'
import type { Paginated, StockMovement, StockMovementPayload, StockMovementResult } from '@/types'

/** Riwayat stok satu produk, terbaru lebih dulu (10 per halaman). */
export async function getStockMovements(
  productId: number,
  page = 1,
): Promise<Paginated<StockMovement>> {
  const { data } = await http.get<Paginated<StockMovement>>(
    `/admin/products/${productId}/stock-movements`,
    { params: { page } },
  )
  return data
}

/** Catat barang masuk/keluar; server menghitung stok baru dan menolak stok minus (422). */
export async function createStockMovement(
  productId: number,
  payload: StockMovementPayload,
): Promise<StockMovementResult> {
  const { data } = await http.post<StockMovementResult>(
    `/admin/products/${productId}/stock-movements`,
    payload,
  )
  return data
}
