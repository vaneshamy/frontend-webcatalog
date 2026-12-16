<script setup lang="ts">
import { ref, watch } from 'vue'
import Paginator, { type PageState } from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'

import { getStockMovements } from '@/api/stock'
import { formatDateTime, formatNumber } from '@/lib/format'
import type { PaginationMeta, StockMovement } from '@/types'

/**
 * Riwayat stok satu produk (terbaru di atas), 10 baris per halaman. Mengganti `version`
 * (mis. setelah stok diubah lewat dialog) memuat ulang ke halaman pertama.
 */
const props = defineProps<{ productId: number; version: number }>()

const movements = ref<StockMovement[]>([])
const meta = ref<PaginationMeta | null>(null)
const loading = ref(false)
const failed = ref(false)

let latestRequest = 0

async function load(page = 1) {
  const requestId = ++latestRequest
  loading.value = true
  failed.value = false
  try {
    const result = await getStockMovements(props.productId, page)
    // Abaikan respons lama bila halaman sudah diganti lagi (klik cepat).
    if (requestId !== latestRequest) return
    movements.value = result.data
    meta.value = result.meta
  } catch {
    if (requestId === latestRequest) failed.value = true
  } finally {
    if (requestId === latestRequest) loading.value = false
  }
}

function onPage(event: PageState) {
  load(event.page + 1)
}

watch(
  () => [props.productId, props.version],
  () => load(),
  { immediate: true },
)

const formatSignedQuantity = (quantity: number) =>
  `${quantity > 0 ? '+' : quantity < 0 ? '−' : '±'}${formatNumber(Math.abs(quantity))}`
</script>

<template>
  <div>
    <div v-if="loading && movements.length === 0" class="space-y-3" aria-busy="true">
      <Skeleton v-for="n in 3" :key="n" height="2.75rem" />
    </div>

    <p v-else-if="failed && movements.length === 0" class="text-sm text-surface-500">
      Riwayat stok gagal dimuat.
      <button type="button" class="font-medium text-primary-600 hover:underline" @click="load()">
        Coba lagi
      </button>
    </p>

    <p v-else-if="movements.length === 0" class="text-sm text-surface-500">
      Belum ada riwayat stok.
    </p>

    <template v-else>
      <ol
        class="divide-y divide-surface-100 transition-opacity"
        :class="{ 'opacity-50': loading }"
        :aria-busy="loading"
      >
        <li v-for="movement in movements" :key="movement.id" class="flex items-start gap-3 py-2.5">
          <span
            class="w-16 shrink-0 text-right font-display text-lg font-bold tabular-nums"
            :class="
              movement.reason === 'initial'
                ? 'text-surface-500'
                : movement.quantity < 0
                  ? 'text-red-600'
                  : 'text-green-600'
            "
          >
            {{ formatSignedQuantity(movement.quantity) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-medium text-surface-900">
              {{ movement.reason_label }}
            </span>
            <RouterLink
              v-if="movement.order"
              :to="{ name: 'admin-order-detail', params: { id: movement.order.id } }"
              class="block text-sm font-medium text-primary-600 hover:underline"
            >
              Pesanan {{ movement.order.code }}
            </RouterLink>
            <span v-else-if="movement.note" class="block text-sm break-words text-surface-600">
              {{ movement.note }}
            </span>
            <span class="block text-xs text-surface-500">
              {{ movement.user?.name ?? 'Sistem' }} · {{ formatDateTime(movement.created_at) }}
            </span>
          </span>
          <span class="shrink-0 text-right text-xs text-surface-500">
            Stok
            <span class="block text-sm font-semibold text-surface-800 tabular-nums">
              {{ formatNumber(movement.stock_after) }}
            </span>
          </span>
        </li>
      </ol>
      <Paginator
        v-if="meta && meta.last_page > 1"
        :rows="meta.per_page"
        :total-records="meta.total"
        :first="(meta.current_page - 1) * meta.per_page"
        template="PrevPageLink PageLinks NextPageLink CurrentPageReport"
        current-page-report-template="{first}–{last} dari {totalRecords}"
        class="mt-2 !bg-transparent !p-0"
        @page="onPage"
      />
    </template>
  </div>
</template>
