<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'

import { isNotFound } from '@/api/http'
import { getOrder } from '@/api/orders'
import EmptyState from '@/components/EmptyState.vue'
import OrderInvoiceDialog from '@/components/OrderInvoiceDialog.vue'
import OrderStatusTag from '@/components/OrderStatusTag.vue'
import { useOrderStatusChange, type OrderStatusTarget } from '@/composables/useOrderStatusChange'
import { whatsappUrlFor } from '@/lib/company'
import { formatDateTime, formatRupiah } from '@/lib/format'
import { formatQuantity } from '@/lib/orderMessage'
import { ORDER_STATUS_ACTION } from '@/lib/orderStatus'
import type { Order, OrderItem } from '@/types'

/** Penjelasan singkat status untuk admin. */
const STATUS_HINT: Record<Order['status'], string> = {
  pending: 'Stok belum dipotong. Konfirmasi setelah pembeli setuju.',
  confirmed: 'Stok sudah dipotong. Tandai selesai setelah barang diterima pembeli.',
  completed: 'Pesanan selesai.',
  cancelled: 'Pesanan dibatalkan.',
}

const route = useRoute()
const router = useRouter()
const orderId = computed(() => Number(route.params.id))
const order = ref<Order | null>(null)
const loading = ref(true)
const problem = ref<'not-found' | 'error' | null>(null)

async function load() {
  loading.value = true
  problem.value = null
  try {
    order.value = await getOrder(orderId.value)
    document.title = `${order.value.code} · ${import.meta.env.VITE_APP_NAME}`
    // Baru disimpan (?nota=1) → nota langsung tampil; query dihapus agar refresh tidak membukanya lagi.
    if (route.query.nota === '1') {
      invoiceOpen.value = true
      router.replace({ query: {} })
    }
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

const invoiceOpen = ref(false)

// Hanya id yang memicu muat ulang (menghapus ?nota=1 tidak perlu request baru).
watch(
  () => (route.name === 'admin-order-detail' ? route.params.id : null),
  (id) => {
    if (id) load()
  },
  { immediate: true },
)

const { savingId, changeStatus } = useOrderStatusChange()

const statusActions = computed(() =>
  (order.value?.next_statuses ?? [])
    .filter((status): status is OrderStatusTarget => status !== 'pending')
    .map((status) => ({ status, ...ORDER_STATUS_ACTION[status] })),
)

/** Rincian di atas total: subtotal barang & ongkos kirim. */
const summaryRows = computed(() => {
  const current = order.value
  if (!current) return []
  const shipping =
    current.fulfillment === 'pickup'
      ? 'Ambil sendiri'
      : current.shipping_cost > 0
        ? formatRupiah(current.shipping_cost)
        : 'Gratis'
  return [
    { label: 'Subtotal barang', value: formatRupiah(current.items_total) },
    { label: 'Ongkos kirim', value: shipping },
  ]
})

/** Stok kurang hanya relevan sebelum dikonfirmasi (stok belum dipotong). */
function lacksStock(item: OrderItem): boolean {
  return order.value?.status === 'pending' && !!item.product && item.quantity > item.product.stock
}
</script>

<template>
  <div class="space-y-4">
    <RouterLink
      :to="{ name: 'admin-orders' }"
      class="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-primary"
    >
      <i class="pi pi-arrow-left text-xs" />
      Kembali ke daftar pesanan
    </RouterLink>

    <div v-if="loading && !order" class="grid gap-6 lg:grid-cols-3" aria-busy="true">
      <Skeleton class="lg:col-span-2" height="20rem" border-radius="0.75rem" />
      <Skeleton height="14rem" border-radius="0.75rem" />
    </div>

    <EmptyState
      v-else-if="problem === 'not-found'"
      icon="pi pi-search"
      title="Pesanan tidak ditemukan"
      description="Pesanan ini tidak ada."
    >
      <Button as="router-link" :to="{ name: 'admin-orders' }" label="Ke daftar pesanan" />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'error' || !order"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat pesanan"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="load" />
    </EmptyState>

    <template v-else>
      <!-- Judul + aksi -->
      <div class="flex animate-fade-up flex-wrap items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <OrderStatusTag :status="order.status" />
            <span class="text-sm text-surface-500">{{ STATUS_HINT[order.status] }}</span>
          </div>
          <h2 class="mt-2 text-2xl font-semibold text-surface-900">{{ order.code }}</h2>
          <p class="text-sm text-surface-500">
            Dicatat {{ formatDateTime(order.created_at) }}
            <template v-if="order.user">oleh {{ order.user.name }}</template>
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="order.status === 'pending'"
            as="router-link"
            :to="{ name: 'admin-order-edit', params: { id: order.id } }"
            label="Ubah"
            icon="pi pi-pencil"
            severity="secondary"
            variant="outlined"
          />
          <Button
            label="Nota"
            icon="pi pi-file-pdf"
            severity="secondary"
            variant="outlined"
            @click="invoiceOpen = true"
          />
          <Button
            v-for="action in statusActions"
            :key="action.status"
            :label="action.label"
            :icon="action.icon"
            :loading="savingId === order.id"
            :severity="action.status === 'cancelled' ? 'danger' : undefined"
            :variant="action.status === 'cancelled' ? 'outlined' : undefined"
            :class="{ 'btn-shine btn-neon': action.status !== 'cancelled' }"
            @click="changeStatus(order, action.status, (updated) => (order = updated))"
          />
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <!-- Barang -->
        <section
          class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white lg:col-span-2"
        >
          <table class="w-full text-sm">
            <thead class="bg-surface-50 text-left text-xs uppercase tracking-wide text-surface-500">
              <tr>
                <th class="px-5 py-3 font-semibold">Barang</th>
                <th class="px-3 py-3 text-right font-semibold">Jumlah</th>
                <th class="hidden px-3 py-3 text-right font-semibold sm:table-cell">Harga</th>
                <th class="px-5 py-3 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-100">
              <tr v-for="item in order.items" :key="item.id">
                <td class="px-5 py-3">
                  <RouterLink
                    v-if="item.product"
                    :to="{ name: 'admin-product-detail', params: { id: item.product.id } }"
                    class="font-medium text-surface-900 hover:text-primary-600"
                  >
                    {{ item.product_name }}
                  </RouterLink>
                  <span v-else class="font-medium text-surface-500">{{ item.product_name }}</span>
                  <span v-if="!item.product" class="block text-xs text-red-600">
                    Produk sudah dihapus
                  </span>
                  <span v-else-if="lacksStock(item)" class="block text-xs text-amber-700">
                    Stok saat ini {{ item.product.stock.toLocaleString('id-ID') }}, kurang untuk
                    dikonfirmasi
                  </span>
                </td>
                <td class="px-3 py-3 text-right tabular-nums">
                  {{ formatQuantity(item.quantity, item.unit) }}
                </td>
                <td class="hidden px-3 py-3 text-right text-surface-600 sm:table-cell">
                  {{ formatRupiah(item.unit_price) }}
                </td>
                <td class="px-5 py-3 text-right font-semibold text-surface-900">
                  {{ formatRupiah(item.subtotal) }}
                </td>
              </tr>
            </tbody>
            <tfoot class="border-t border-surface-200">
              <tr v-for="row in summaryRows" :key="row.label" class="text-surface-600">
                <td colspan="2" class="px-5 pt-3 sm:hidden">{{ row.label }}</td>
                <td colspan="3" class="hidden px-5 pt-3 sm:table-cell">{{ row.label }}</td>
                <td class="px-5 pt-3 text-right tabular-nums">{{ row.value }}</td>
              </tr>
              <tr>
                <td colspan="2" class="px-5 py-4 text-surface-500 sm:hidden">Total</td>
                <td colspan="3" class="hidden px-5 py-4 text-surface-500 sm:table-cell">Total</td>
                <td class="px-5 py-4 text-right font-display text-2xl font-bold text-surface-900">
                  {{ formatRupiah(order.total) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        <!-- Pembeli -->
        <section
          class="animate-fade-up space-y-4 self-start rounded-xl border border-surface-200 bg-white p-5 [animation-delay:80ms]"
        >
          <h3 class="text-sm font-semibold text-surface-900">Pembeli</h3>
          <dl class="space-y-3 text-sm">
            <div>
              <dt class="text-surface-500">Nama</dt>
              <dd class="font-medium text-surface-900">{{ order.customer_name }}</dd>
            </div>
            <div>
              <dt class="text-surface-500">WhatsApp</dt>
              <dd class="font-medium text-surface-900">{{ order.customer_phone }}</dd>
            </div>
            <div>
              <dt class="text-surface-500">Pengiriman</dt>
              <dd class="font-medium text-surface-900">{{ order.fulfillment_label }}</dd>
              <dd
                v-if="order.fulfillment === 'delivery' && order.shipping_address"
                class="whitespace-pre-line break-words text-surface-700"
              >
                {{ order.shipping_address }}
              </dd>
            </div>
            <div v-if="order.note">
              <dt class="text-surface-500">Catatan</dt>
              <dd class="whitespace-pre-line break-words text-surface-800">{{ order.note }}</dd>
            </div>
          </dl>
          <Button
            as="a"
            :href="
              whatsappUrlFor(
                order.customer_phone,
                `Halo ${order.customer_name}, terkait pesanan ${order.code} di KENCANA:`,
              )
            "
            target="_blank"
            rel="noopener"
            label="Chat pembeli"
            icon="pi pi-whatsapp"
            severity="secondary"
            variant="outlined"
            class="w-full"
          />
        </section>
      </div>
    </template>

    <OrderInvoiceDialog :order="invoiceOpen ? order : null" @close="invoiceOpen = false" />
  </div>
</template>
