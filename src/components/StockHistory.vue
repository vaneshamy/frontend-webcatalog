<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'

import { getStockMovements } from '@/api/stock'
import { formatDateTime } from '@/lib/format'
import type { PaginationMeta, StockMovement } from '@/types'

/**
 * Riwayat stok satu produk (terbaru di atas). Muat ulang dengan mengganti `version`,
 * mis. setelah stok diubah lewat dialog.
 */
const props = defineProps<{ productId: number; version: number }>()

const movements = ref<StockMovement[]>([])
const meta = ref<PaginationMeta | null>(null)
const loading = ref(false)
const failed = ref(false)

async function load(page = 1) {
  loading.value = true
  failed.value = false
  try {
    const result = await getStockMovements(props.productId, page)
    movements.value = page === 1 ? result.data : [...movements.value, ...result.data]
    meta.value = result.meta
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.productId, props.version],
  () => load(),
  { immediate: true },
)

const formatQuantity = (quantity: number) =>
  `${quantity > 0 ? '+' : quantity < 0 ? '−' : '±'}${Math.abs(quantity).toLocaleString('id-ID')}`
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
      <ol class="divide-y divide-surface-100">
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
            {{ formatQuantity(movement.quantity) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-medium text-surface-900">
              {{ movement.reason_label }}
            </span>
            <span v-if="movement.note" class="block text-sm break-words text-surface-600">
              {{ movement.note }}
            </span>
            <span class="block text-xs text-surface-500">
              {{ movement.user?.name ?? 'Sistem' }} · {{ formatDateTime(movement.created_at) }}
            </span>
          </span>
          <span class="shrink-0 text-right text-xs text-surface-500">
            Stok
            <span class="block text-sm font-semibold text-surface-800 tabular-nums">
              {{ movement.stock_after.toLocaleString('id-ID') }}
            </span>
          </span>
        </li>
      </ol>
      <Button
        v-if="meta && meta.current_page < meta.last_page"
        label="Muat lebih banyak"
        size="small"
        severity="secondary"
        text
        :loading="loading"
        class="mt-2"
        @click="load(meta.current_page + 1)"
      />
    </template>
  </div>
</template>
