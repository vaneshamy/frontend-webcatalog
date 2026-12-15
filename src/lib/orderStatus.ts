import type { OrderStatus } from '@/types'

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Baru',
  confirmed: 'Dikonfirmasi',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

/** Warna Tag PrimeVue per status pesanan. */
export const ORDER_STATUS_SEVERITY: Record<OrderStatus, 'info' | 'warn' | 'success' | 'secondary'> =
  {
    pending: 'info',
    confirmed: 'warn',
    completed: 'success',
    cancelled: 'secondary',
  }

/** Tombol/aksi untuk memindahkan pesanan ke status tersebut, beserta pertanyaan konfirmasinya. */
export const ORDER_STATUS_ACTION: Record<
  Exclude<OrderStatus, 'pending'>,
  { label: string; icon: string; confirm: (code: string, holdsStock: boolean) => string }
> = {
  confirmed: {
    label: 'Konfirmasi',
    icon: 'pi pi-check',
    confirm: (code) => `Stok semua barang di ${code} akan dipotong sekarang.`,
  },
  completed: {
    label: 'Tandai Selesai',
    icon: 'pi pi-check-circle',
    confirm: (code) => `${code} akan ditandai selesai dan tidak bisa diubah lagi.`,
  },
  cancelled: {
    label: 'Batalkan',
    icon: 'pi pi-times',
    confirm: (code, holdsStock) =>
      holdsStock
        ? `${code} akan dibatalkan dan stok semua barangnya dikembalikan.`
        : `${code} akan dibatalkan.`,
  },
}

export const ORDER_STATUS_OPTIONS = (Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map(
  (value) => ({ value, label: ORDER_STATUS_LABEL[value] }),
)
