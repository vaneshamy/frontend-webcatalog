import { useToast } from 'primevue/usetoast'

import { LOW_STOCK_THRESHOLD } from '@/lib/company'
import { useStockAlertsStore } from '@/stores/stockAlerts'
import type { Product } from '@/types'

type StockInfo = Pick<Product, 'name' | 'stock' | 'status'>

/**
 * Setelah produk disimpan atau statusnya diubah: bila ada produk Published yang stoknya habis
 * atau menipis, tampilkan peringatan dan perbarui notifikasi di header.
 */
export function usePublishStockWarning() {
  const toast = useToast()
  const stockAlerts = useStockAlertsStore()

  return function warnIfPublishedWithLowStock(products: StockInfo[]) {
    stockAlerts.refresh()

    const risky = products.filter((p) => p.status === 'published' && p.stock <= LOW_STOCK_THRESHOLD)
    if (risky.length === 0) return

    const outOfStock = risky.filter((p) => p.stock === 0)
    const [first] = risky
    const detail =
      risky.length === 1 && first
        ? first.stock === 0
          ? `"${first.name}" tampil di katalog dengan stok habis. Pembeli tidak bisa memesannya.`
          : `"${first.name}" tampil di katalog dengan stok tinggal ${first.stock}.`
        : `${risky.length} produk tampil di katalog dengan stok menipis` +
          (outOfStock.length > 0 ? `, ${outOfStock.length} di antaranya habis.` : '.')

    toast.add({
      severity: outOfStock.length > 0 ? 'error' : 'warn',
      summary: outOfStock.length > 0 ? 'Stok habis' : 'Stok menipis',
      detail,
      life: 6000,
    })
  }
}
