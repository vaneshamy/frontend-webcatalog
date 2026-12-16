<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Skeleton from 'primevue/skeleton'

import { getDashboard } from '@/api/dashboard'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import StatCard from '@/components/admin/StatCard.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import { formatDateTime, formatNumber, formatRupiah } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import type { DashboardSummary } from '@/types'

const auth = useAuthStore()

const summary = ref<DashboardSummary | null>(null)
const loading = ref(true)
const failed = ref(false)

async function load() {
  loading.value = true
  failed.value = false
  try {
    summary.value = await getDashboard()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)

interface AttentionItem {
  key: string
  count: number
  label: string
  hint: string
  icon: string
  /** Warna ikon & angka saat ada yang perlu ditindaklanjuti. */
  tone: string
  to: RouteLocationRaw
}

/** Daftar "perlu tindakan": tiap baris membuka daftar produk yang sudah terfilter. */
const attentionItems = computed<AttentionItem[]>(() => {
  if (!summary.value) return []
  const { attention, low_stock_threshold, stale_draft_days } = summary.value
  return [
    {
      key: 'out',
      count: attention.out_of_stock,
      label: 'Stok habis, masih Published',
      hint: 'Tampil di katalog tetapi tidak bisa dipesan.',
      icon: 'pi pi-times-circle',
      tone: 'bg-red-50 text-red-600',
      to: { name: 'admin-products', query: { status: 'published', stock: 'out' } },
    },
    {
      key: 'low',
      count: attention.low_stock,
      label: `Stok menipis (≤ ${low_stock_threshold})`,
      hint: 'Segera isi ulang sebelum habis.',
      icon: 'pi pi-exclamation-triangle',
      tone: 'bg-amber-50 text-amber-600',
      to: { name: 'admin-products', query: { status: 'published', stock: 'low' } },
    },
    {
      key: 'draft',
      count: attention.stale_drafts,
      label: `Draft lebih dari ${stale_draft_days} hari`,
      hint: 'Belum dipublikasikan; terlama ditampilkan lebih dulu.',
      icon: 'pi pi-clock',
      tone: 'bg-surface-100 text-surface-600',
      to: {
        name: 'admin-products',
        query: { status: 'draft', sort: 'created_at', direction: 'asc' },
      },
    },
  ]
})
const attentionTotal = computed(() => attentionItems.value.reduce((sum, i) => sum + i.count, 0))

/** Penjualan tertinggi, acuan panjang bar tiap produk terlaris. */
const topSold = computed(() =>
  Math.max(1, ...(summary.value?.top_selling.map((t) => t.sold) ?? [])),
)

const today = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(new Date())
</script>

<template>
  <div class="space-y-6">
    <!-- Sambutan singkat + aksi utama -->
    <div class="flex animate-fade-up flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-sm text-surface-500">{{ today }}</p>
        <h2 class="mt-0.5 text-xl font-semibold text-surface-900">
          Selamat datang, {{ auth.user?.name ?? 'Admin' }}
        </h2>
      </div>
      <Button
        as="router-link"
        :to="{ name: 'admin-product-create' }"
        label="Tambah Produk"
        icon="pi pi-plus"
        class="btn-shine btn-neon"
      />
    </div>

    <div v-if="loading && !summary" class="space-y-4" aria-busy="true">
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Skeleton
          v-for="n in 5"
          :key="n"
          height="7rem"
          border-radius="0.5rem"
          :class="{ 'col-span-2 lg:col-span-1': n === 1 }"
        />
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <Skeleton v-for="n in 2" :key="n" height="20rem" border-radius="0.75rem" />
      </div>
    </div>

    <EmptyState
      v-else-if="failed || !summary"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat ringkasan"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" :loading="loading" @click="load" />
    </EmptyState>

    <template v-else>
      <!-- 5 kartu: di layar kecil "Total Produk" selebar dua kolom agar baris tetap rata -->
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          class="stagger col-span-2 animate-fade-up lg:col-span-1"
          :style="{ '--i': 0 }"
          label="Total Produk"
          :value="summary.total_products"
          icon="pi pi-box"
          tone="bg-primary-50 text-primary-600"
          :to="{ name: 'admin-products' }"
        />
        <StatCard
          class="stagger animate-fade-up"
          :style="{ '--i': 1 }"
          label="Published"
          :value="summary.status_counts.published"
          icon="pi pi-eye"
          tone="bg-green-50 text-green-600"
          :to="{ name: 'admin-products', query: { status: 'published' } }"
        />
        <StatCard
          class="stagger animate-fade-up"
          :style="{ '--i': 2 }"
          label="Draft"
          :value="summary.status_counts.draft"
          icon="pi pi-pencil"
          tone="bg-amber-50 text-amber-600"
          :to="{ name: 'admin-products', query: { status: 'draft' } }"
        />
        <StatCard
          class="stagger animate-fade-up"
          :style="{ '--i': 3 }"
          label="Archived"
          :value="summary.status_counts.archived"
          icon="pi pi-inbox"
          tone="bg-surface-100 text-surface-600"
          :to="{ name: 'admin-products', query: { status: 'archived' } }"
        />
        <StatCard
          class="stagger animate-fade-up"
          :style="{ '--i': 4 }"
          label="Total Kategori"
          :value="summary.total_categories"
          icon="pi pi-tags"
          tone="bg-sky-50 text-sky-600"
          :to="{ name: 'admin-categories' }"
        />
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <!-- Perlu tindakan -->
        <section
          class="flex animate-fade-up flex-col overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:240ms]"
        >
          <div class="flex items-center justify-between border-b border-surface-200 px-5 py-4">
            <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
              Perlu Tindakan
            </h2>
            <span
              v-if="attentionTotal === 0"
              class="inline-flex items-center gap-1.5 text-sm font-medium text-green-600"
            >
              <i class="pi pi-check-circle" /> Semua aman
            </span>
          </div>
          <!-- Baris meregang mengikuti tinggi kartu "Produk Terlaris" di sebelahnya -->
          <ul class="flex flex-1 flex-col divide-y divide-surface-100">
            <li v-for="item in attentionItems" :key="item.key" class="flex flex-1">
              <RouterLink
                :to="item.to"
                class="group flex flex-1 items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-50"
              >
                <span
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                  :class="item.count > 0 ? item.tone : 'bg-green-50 text-green-600'"
                >
                  <i :class="item.count > 0 ? item.icon : 'pi pi-check'" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block font-medium text-surface-900">{{ item.label }}</span>
                  <span class="block text-sm text-surface-500">{{ item.hint }}</span>
                </span>
                <span
                  class="font-display text-3xl font-bold tabular-nums"
                  :class="item.count > 0 ? 'text-surface-900' : 'text-surface-300'"
                >
                  {{ item.count }}
                </span>
                <i
                  class="pi pi-chevron-right text-xs text-surface-400 transition-transform group-hover:translate-x-1"
                />
              </RouterLink>
            </li>
          </ul>
        </section>

        <!-- Produk terlaris -->
        <section
          class="flex animate-fade-up flex-col overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:300ms]"
        >
          <div class="flex items-center justify-between border-b border-surface-200 px-5 py-4">
            <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
              Produk Terlaris
            </h2>
            <span class="text-sm text-surface-500"
              >{{ summary.top_selling_days }} hari terakhir</span
            >
          </div>

          <ol v-if="summary.top_selling.length" class="flex-1 divide-y divide-surface-100">
            <li v-for="(item, index) in summary.top_selling" :key="item.product.id">
              <RouterLink
                :to="{ name: 'admin-product-detail', params: { id: item.product.id } }"
                class="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-50"
              >
                <span
                  class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
                  :class="
                    index === 0 ? 'bg-primary-500 text-white' : 'bg-surface-100 text-surface-600'
                  "
                >
                  {{ index + 1 }}
                </span>
                <span class="h-10 w-10 shrink-0 overflow-hidden rounded-lg">
                  <ProductImage :src="item.product.image_url" :alt="item.product.name" />
                </span>
                <span class="min-w-0 flex-1">
                  <span
                    class="block truncate font-medium text-surface-900 group-hover:text-primary"
                  >
                    {{ item.product.name }}
                  </span>
                  <span class="mt-1 flex items-center gap-2">
                    <span
                      class="shrink-0 rounded bg-surface-100 px-1.5 py-0.5 text-[11px] font-medium text-surface-600"
                    >
                      {{ item.product.category.name }}
                    </span>
                    <span class="h-1 flex-1 overflow-hidden rounded-full bg-surface-100">
                      <span
                        class="block h-full rounded-full bg-primary-400"
                        :style="{ width: `${(item.sold / topSold) * 100}%` }"
                      />
                    </span>
                  </span>
                </span>
                <span class="w-16 shrink-0 text-right">
                  <span class="block font-display text-2xl font-bold leading-none tabular-nums">
                    {{ formatNumber(item.sold) }}
                  </span>
                  <span class="text-xs text-surface-500">terjual</span>
                </span>
              </RouterLink>
            </li>
          </ol>

          <div
            v-else
            class="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center"
          >
            <span
              class="flex h-11 w-11 items-center justify-center rounded-full bg-surface-100 text-surface-500"
            >
              <i class="pi pi-chart-bar" />
            </span>
            <p class="font-medium text-surface-900">Belum ada penjualan tercatat</p>
            <p class="max-w-xs text-sm text-surface-500">
              Catat penjualan lewat <strong>Ubah Stok</strong> → alasan
              <em>Terjual via WhatsApp</em> agar produk terlaris muncul di sini.
            </p>
          </div>
        </section>
      </div>

      <section
        class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:420ms]"
      >
        <div class="flex items-center justify-between border-b border-surface-200 px-5 py-4">
          <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Produk Terbaru
          </h2>
          <RouterLink
            :to="{ name: 'admin-products' }"
            class="group inline-flex items-center gap-1.5 text-sm font-medium text-primary-600"
          >
            Lihat semua
            <i class="pi pi-arrow-right text-xs transition-transform group-hover:translate-x-1" />
          </RouterLink>
        </div>

        <DataTable :value="summary.latest_products" data-key="id" row-hover>
          <template #empty>
            <p class="py-6 text-center text-surface-500">Belum ada produk.</p>
          </template>
          <Column header="Produk">
            <template #body="{ data }">
              <RouterLink
                :to="{ name: 'admin-product-detail', params: { id: data.id } }"
                class="flex min-w-52 items-center gap-3 hover:text-primary"
              >
                <span class="h-10 w-10 shrink-0 overflow-hidden rounded-lg">
                  <ProductImage :src="data.image_url" :alt="data.name" />
                </span>
                <span class="font-medium">{{ data.name }}</span>
              </RouterLink>
            </template>
          </Column>
          <Column field="category.name" header="Kategori" />
          <Column header="Harga">
            <template #body="{ data }">{{ formatRupiah(data.price) }}</template>
          </Column>
          <Column header="Status">
            <template #body="{ data }"><StatusTag :status="data.status" /></template>
          </Column>
          <Column header="Ditambahkan">
            <template #body="{ data }">
              <span class="text-sm text-surface-500">{{ formatDateTime(data.created_at) }}</span>
            </template>
          </Column>
        </DataTable>
      </section>
    </template>
  </div>
</template>
