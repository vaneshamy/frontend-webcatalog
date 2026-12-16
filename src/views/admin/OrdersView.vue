<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import Select from 'primevue/select'

import { getOrders } from '@/api/orders'
import EmptyState from '@/components/common/EmptyState.vue'
import OrderInvoiceDialog from '@/components/admin/OrderInvoiceDialog.vue'
import OrderStatusTag from '@/components/admin/OrderStatusTag.vue'
import { useDebouncedRef } from '@/composables/useDebouncedRef'
import { useOrderStatusChange, type OrderStatusTarget } from '@/composables/useOrderStatusChange'
import { formatDateTime, formatRupiah } from '@/lib/format'
import { ORDER_STATUS_ACTION, ORDER_STATUS_OPTIONS } from '@/lib/orderStatus'
import { ORDER_STATUSES, type Order, type OrderStatus, type PaginationMeta } from '@/types'

/** Sama dengan OrderController::PER_PAGE. */
const PER_PAGE = 10

const route = useRoute()
const router = useRouter()

interface OrderFilters {
  search: string
  status: OrderStatus | null
  page: number
}

const isOrderStatus = (value: unknown): value is OrderStatus =>
  typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value)

// URL query = sumber kebenaran filter (bisa di-refresh dan di-share).
const filters = computed<OrderFilters>(() => ({
  search: typeof route.query.search === 'string' ? route.query.search : '',
  status: isOrderStatus(route.query.status) ? route.query.status : null,
  page: Math.max(1, Math.floor(Number(route.query.page)) || 1),
}))
const hasFilter = computed(() => filters.value.search !== '' || filters.value.status !== null)

function setFilters(patch: Partial<OrderFilters>, mode: 'push' | 'replace' = 'replace') {
  const next = { ...filters.value, ...patch }
  const query: LocationQueryRaw = {}
  if (next.search) query.search = next.search
  if (next.status) query.status = next.status
  if (next.page > 1) query.page = String(next.page)
  return router[mode]({ query })
}

// ---- Filter ----
const searchInput = ref(filters.value.search)
const debouncedSearch = useDebouncedRef(searchInput, 400)
watch(debouncedSearch, (value) => {
  const search = value.trim()
  if (search !== filters.value.search) setFilters({ search, page: 1 })
})

const selectedStatus = computed({
  get: () => filters.value.status,
  set: (status: OrderStatus | null) => setFilters({ status, page: 1 }),
})

function resetFilters() {
  searchInput.value = ''
  router.replace({ query: {} })
}

// ---- Data ----
const orders = ref<Order[]>([])
const meta = ref<PaginationMeta | null>(null)
const loading = ref(true)
const failed = ref(false)
let latestRequest = 0

async function load() {
  const requestId = ++latestRequest
  const { search, status, page } = filters.value
  loading.value = true
  failed.value = false
  try {
    const result = await getOrders({
      search: search || undefined,
      status: status ?? undefined,
      page,
    })
    if (requestId !== latestRequest) return
    if (result.meta.total > 0 && page > result.meta.last_page) {
      await setFilters({ page: result.meta.last_page })
      return
    }
    orders.value = result.data
    meta.value = result.meta
  } catch {
    if (requestId === latestRequest) failed.value = true
  } finally {
    if (requestId === latestRequest) loading.value = false
  }
}

watch(
  () => JSON.stringify(filters.value),
  () => {
    if (route.name === 'admin-orders') load()
  },
  { immediate: true },
)

function onPage(event: DataTablePageEvent) {
  setFilters({ page: event.page + 1 }, 'push')
}

/** Ringkasan barang di satu baris, mis. "Kanal C 75 ×10, Reng 30 ×4, +2 lainnya". */
function itemSummary(order: Order): string {
  const shown = order.items.slice(0, 2).map((item) => `${item.product_name} ×${item.quantity}`)
  const rest = order.items.length - shown.length
  return rest > 0 ? `${shown.join(', ')}, +${rest} lainnya` : shown.join(', ')
}

// ---- Status & menu aksi (titik tiga) ----
const { savingId, changeStatus } = useOrderStatusChange()

function onStatusChanged(updated: Order) {
  // Dengan filter status aktif, pesanan bisa keluar dari daftar → muat ulang.
  if (filters.value.status) load()
  else orders.value = orders.value.map((o) => (o.id === updated.id ? updated : o))
}

const invoiceOrder = ref<Order | null>(null)

const rowMenu = ref<InstanceType<typeof Menu> | null>(null)
const rowMenuItems = ref<MenuItem[]>([])

function openRowMenu(event: Event, order: Order) {
  const statusItems: MenuItem[] = order.next_statuses
    .filter((status): status is OrderStatusTarget => status !== 'pending')
    .map((status) => ({
      label: ORDER_STATUS_ACTION[status].label,
      icon: ORDER_STATUS_ACTION[status].icon,
      danger: status === 'cancelled',
      command: () => changeStatus(order, status, onStatusChanged),
    }))

  rowMenuItems.value = [
    {
      label: 'Lihat detail',
      icon: 'pi pi-eye',
      command: () => router.push({ name: 'admin-order-detail', params: { id: order.id } }),
    },
    { label: 'Nota', icon: 'pi pi-file-pdf', command: () => (invoiceOrder.value = order) },
    ...(order.status === 'pending'
      ? [
          {
            label: 'Ubah',
            icon: 'pi pi-pencil',
            command: () => router.push({ name: 'admin-order-edit', params: { id: order.id } }),
          },
        ]
      : []),
    ...(statusItems.length > 0 ? [{ separator: true }, ...statusItems] : []),
  ]
  rowMenu.value?.toggle(event)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-3 sm:flex-row">
        <IconField class="sm:w-72">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="searchInput"
            type="search"
            placeholder="Cari kode, nama, atau nomor…"
            aria-label="Cari pesanan"
            fluid
          />
        </IconField>
        <Select
          v-model="selectedStatus"
          :options="ORDER_STATUS_OPTIONS"
          option-label="label"
          option-value="value"
          placeholder="Semua status"
          aria-label="Filter status pesanan"
          show-clear
          class="sm:w-44"
        />
      </div>
      <Button
        as="router-link"
        :to="{ name: 'admin-order-create' }"
        label="Catat Pesanan"
        icon="pi pi-plus"
        class="btn-shine btn-neon"
      />
    </div>

    <EmptyState
      v-if="failed"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat pesanan"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" :loading="loading" @click="load" />
    </EmptyState>

    <div
      v-else
      class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:80ms]"
    >
      <DataTable
        :value="orders"
        :loading="loading"
        data-key="id"
        lazy
        paginator
        :rows="PER_PAGE"
        :total-records="meta?.total ?? 0"
        :first="((meta?.current_page ?? 1) - 1) * PER_PAGE"
        row-hover
        @page="onPage"
      >
        <template #empty>
          <div class="flex flex-col items-center gap-3 py-8 text-center text-surface-500">
            <template v-if="hasFilter">
              <span>Tidak ada pesanan yang cocok dengan filter.</span>
              <Button
                label="Reset filter"
                icon="pi pi-filter-slash"
                size="small"
                text
                @click="resetFilters"
              />
            </template>
            <span v-else>Belum ada pesanan. Catat pesanan yang masuk lewat WhatsApp di sini.</span>
          </div>
        </template>

        <Column header="Pesanan">
          <template #body="{ data }">
            <RouterLink
              :to="{ name: 'admin-order-detail', params: { id: data.id } }"
              class="font-medium text-surface-900 hover:text-primary-600"
            >
              {{ data.code }}
            </RouterLink>
            <div class="text-xs text-surface-500">{{ formatDateTime(data.created_at) }}</div>
          </template>
        </Column>
        <Column header="Pembeli">
          <template #body="{ data }">
            <div class="font-medium text-surface-900">{{ data.customer_name }}</div>
            <div class="text-xs text-surface-500">{{ data.customer_phone }}</div>
          </template>
        </Column>
        <Column header="Barang">
          <template #body="{ data }">
            <span class="line-clamp-2 text-sm text-surface-600">{{ itemSummary(data) }}</span>
          </template>
        </Column>
        <Column header="Total" body-class="whitespace-nowrap">
          <template #body="{ data }">
            <span class="font-semibold text-surface-900">{{ formatRupiah(data.total) }}</span>
          </template>
        </Column>
        <Column header="Status">
          <template #body="{ data }">
            <span class="inline-flex items-center gap-2">
              <OrderStatusTag :status="data.status" />
              <i
                v-if="savingId === data.id"
                class="pi pi-spin pi-spinner text-xs text-surface-400"
                aria-label="Menyimpan status"
              />
            </span>
          </template>
        </Column>
        <Column header-class="w-14" body-class="text-right">
          <template #header><span class="sr-only">Aksi</span></template>
          <template #body="{ data }">
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              aria-haspopup="true"
              :loading="savingId === data.id"
              :aria-label="`Aksi untuk ${data.code}`"
              @click="openRowMenu($event, data)"
            />
          </template>
        </Column>
      </DataTable>

      <Menu ref="rowMenu" :model="rowMenuItems" popup>
        <template #item="{ item, props }">
          <a v-bind="props.action" :class="{ '!text-red-600': item.danger }">
            <i :class="[item.icon, { '!text-red-600': item.danger }]" />
            <span>{{ item.label }}</span>
          </a>
        </template>
      </Menu>
    </div>

    <OrderInvoiceDialog :order="invoiceOrder" @close="invoiceOrder = null" />
  </div>
</template>
