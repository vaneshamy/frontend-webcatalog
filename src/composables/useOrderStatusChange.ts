import { ref } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'

import { getFieldErrors } from '@/api/http'
import { updateOrderStatus } from '@/api/orders'
import { ORDER_STATUS_ACTION, ORDER_STATUS_LABEL } from '@/lib/orderStatus'
import { useStockAlertsStore } from '@/stores/stockAlerts'
import type { Order, OrderStatus } from '@/types'

export type OrderStatusTarget = Exclude<OrderStatus, 'pending'>

/**
 * Ubah status pesanan setelah admin mengonfirmasi lewat dialog. Konfirmasi/batal bisa
 * mengubah stok, jadi notifikasi stok di header ikut dimuat ulang.
 */
export function useOrderStatusChange() {
  const confirm = useConfirm()
  const toast = useToast()
  const stockAlerts = useStockAlertsStore()
  /** Id pesanan yang sedang disimpan (untuk spinner). */
  const savingId = ref<number | null>(null)

  function changeStatus(
    order: Order,
    status: OrderStatusTarget,
    onChanged: (updated: Order) => void,
  ) {
    const action = ORDER_STATUS_ACTION[status]
    confirm.require({
      header: `${action.label} pesanan?`,
      message: action.confirm(order.code, order.status === 'confirmed'),
      icon: status === 'cancelled' ? 'pi pi-exclamation-triangle' : 'pi pi-info-circle',
      rejectProps: { label: 'Kembali', severity: 'secondary', outlined: true },
      acceptProps: { label: action.label, severity: status === 'cancelled' ? 'danger' : undefined },
      accept: async () => {
        savingId.value = order.id
        try {
          const updated = await updateOrderStatus(order.id, status)
          toast.add({
            severity: 'success',
            summary: 'Status pesanan diperbarui',
            detail: `${updated.code} sekarang ${ORDER_STATUS_LABEL[updated.status]}.`,
            life: 2500,
          })
          if (status === 'confirmed' || status === 'cancelled') stockAlerts.refresh()
          onChanged(updated)
        } catch (error) {
          // 422 (mis. stok kurang) tidak di-toast interceptor → tampilkan di sini.
          const fieldError = Object.values(getFieldErrors(error))[0]
          if (fieldError) {
            toast.add({
              severity: 'error',
              summary: 'Status tidak diubah',
              detail: fieldError,
              life: 6000,
            })
          }
        } finally {
          savingId.value = null
        }
      },
    })
  }

  return { savingId, changeStatus }
}
