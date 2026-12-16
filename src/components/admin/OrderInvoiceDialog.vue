<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { useToast } from 'primevue/usetoast'

import { downloadOrderInvoice } from '@/api/orders'
import OrderStatusTag from '@/components/admin/OrderStatusTag.vue'
import { whatsappUrlFor } from '@/lib/company'
import { formatDateTime, formatNumber, formatRupiah } from '@/lib/format'
import { buildInvoiceMessage } from '@/lib/orderMessage'
import type { Order } from '@/types'

/**
 * Nota pesanan: ringkasan di layar, unduh PDF, dan buka chat WhatsApp pembeli dengan ringkasan
 * nota yang sudah terisi. File PDF dilampirkan admin secara manual (wa.me tidak bisa melampirkan).
 */
const props = defineProps<{
  /** Pesanan yang notanya ditampilkan; null = dialog tertutup. */
  order: Order | null
}>()
const emit = defineEmits<{ close: [] }>()

const toast = useToast()
const downloading = ref(false)
const downloaded = ref(false)

const shippingLabel = computed(() => {
  const order = props.order
  if (!order) return ''
  if (order.fulfillment === 'pickup') return 'Ambil sendiri'
  return order.shipping_cost > 0 ? formatRupiah(order.shipping_cost) : 'Gratis'
})

const chatUrl = computed(() =>
  props.order ? whatsappUrlFor(props.order.customer_phone, buildInvoiceMessage(props.order)) : '',
)

async function download() {
  if (!props.order || downloading.value) return
  downloading.value = true
  try {
    await downloadOrderInvoice(props.order)
    downloaded.value = true
    toast.add({
      severity: 'success',
      summary: 'Nota diunduh',
      detail: `nota-${props.order.code}.pdf`,
      life: 2500,
    })
  } catch {
    // Error jaringan/server sudah di-toast oleh interceptor.
  } finally {
    downloading.value = false
  }
}

function close() {
  downloaded.value = false
  emit('close')
}
</script>

<template>
  <Dialog
    :visible="order !== null"
    modal
    :draggable="false"
    :header="order ? `Nota ${order.code}` : 'Nota'"
    class="w-full max-w-lg"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="(value) => !value && close()"
  >
    <div v-if="order" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span class="text-surface-600">
          <span class="font-medium text-surface-900">{{ order.customer_name }}</span>
          · {{ order.customer_phone }}
        </span>
        <OrderStatusTag :status="order.status" />
      </div>

      <ul class="divide-y divide-surface-100 rounded-lg border border-surface-200 text-sm">
        <li
          v-for="item in order.items"
          :key="item.id"
          class="flex items-baseline justify-between gap-3 px-3 py-2"
        >
          <span class="min-w-0">
            <span class="font-medium text-surface-900">{{ item.product_name }}</span>
            <span class="text-surface-500"> × {{ formatNumber(item.quantity) }} </span>
          </span>
          <span class="shrink-0 tabular-nums text-surface-700">
            {{ formatRupiah(item.subtotal) }}
          </span>
        </li>
      </ul>

      <dl class="space-y-1 text-sm">
        <div class="flex justify-between">
          <dt class="text-surface-500">Subtotal barang</dt>
          <dd class="tabular-nums">{{ formatRupiah(order.items_total) }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-surface-500">
            Ongkos kirim <span class="text-xs">({{ order.fulfillment_label }})</span>
          </dt>
          <dd class="tabular-nums">{{ shippingLabel }}</dd>
        </div>
        <div class="flex items-end justify-between border-t border-surface-200 pt-2">
          <dt class="font-semibold text-surface-900">Total</dt>
          <dd class="font-display text-2xl font-bold text-surface-900">
            {{ formatRupiah(order.total) }}
          </dd>
        </div>
      </dl>

      <ol class="space-y-1 rounded-lg bg-surface-50 p-3 text-xs leading-relaxed text-surface-600">
        <li>
          <strong>1.</strong> Unduh nota PDF
          <i v-if="downloaded" class="pi pi-check ml-1 text-green-600" aria-label="sudah" />
        </li>
        <li>
          <strong>2.</strong> Buka chat pembeli: ringkasan nota sudah terisi, lalu lampirkan file
          PDF-nya.
        </li>
      </ol>
      <p class="text-xs text-surface-400">Dicatat {{ formatDateTime(order.created_at) }}</p>
    </div>

    <template #footer>
      <Button
        label="Unduh PDF"
        icon="pi pi-download"
        severity="secondary"
        variant="outlined"
        :loading="downloading"
        @click="download"
      />
      <Button
        as="a"
        :href="chatUrl"
        target="_blank"
        rel="noopener"
        label="Kirim ke WhatsApp"
        icon="pi pi-whatsapp"
        class="btn-shine btn-neon"
      />
    </template>
  </Dialog>
</template>
