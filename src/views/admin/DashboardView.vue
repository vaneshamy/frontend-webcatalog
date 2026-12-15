<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Skeleton from 'primevue/skeleton'

import { getDashboard } from '@/api/dashboard'
import EmptyState from '@/components/EmptyState.vue'
import ProductImage from '@/components/ProductImage.vue'
import StatCard from '@/components/StatCard.vue'
import StatusTag from '@/components/StatusTag.vue'
import { formatDateTime, formatRupiah } from '@/lib/format'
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
      key: 'image',
      count: attention.without_image,
      label: 'Published tanpa foto',
      hint: 'Kartu katalog tampil kosong tanpa gambar produk.',
      icon: 'pi pi-image',
      tone: 'bg-sky-50 text-sky-600',
      to: { name: 'admin-products', query: { status: 'published', image: 'none' } },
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

    <div
      v-if="loading && !summary"
      class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"
      aria-busy="true"
    >
      <Skeleton v-for="n in 5" :key="n" height="7rem" border-radius="0.5rem" />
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
      <div class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          class="stagger animate-fade-up"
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

      <div class="grid gap-4 lg:grid-cols-3">
        <!-- Perlu tindakan -->
        <section
          class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:240ms] lg:col-span-2"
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
          <ul class="divide-y divide-surface-100">
            <li v-for="item in attentionItems" :key="item.key">
              <RouterLink
                :to="item.to"
                class="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-50"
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

        <div class="flex flex-col gap-4">
          <!-- Nilai stok katalog -->
          <section
            class="animate-fade-up rounded-xl border border-surface-200 bg-white p-5 [animation-delay:300ms]"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.15em] text-surface-500">
              Nilai Stok Katalog
            </p>
            <p class="mt-3 font-display text-3xl font-bold text-surface-900">
              {{ formatRupiah(summary.inventory_value) }}
            </p>
            <p class="mt-1 text-sm text-surface-500">
              Harga × stok dari {{ summary.status_counts.published }} produk Published.
            </p>
          </section>

          <!-- Kategori kosong -->
          <section
            class="flex-1 animate-fade-up rounded-xl border border-surface-200 bg-white p-5 [animation-delay:360ms]"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.15em] text-surface-500">
              Kategori Kosong di Katalog
            </p>
            <p
              v-if="summary.empty_categories.length === 0"
              class="mt-3 flex items-center gap-2 text-sm text-surface-600"
            >
              <i class="pi pi-check-circle text-green-600" /> Semua kategori punya produk Published.
            </p>
            <template v-else>
              <ul class="mt-3 flex flex-wrap gap-2">
                <li v-for="category in summary.empty_categories" :key="category.id">
                  <RouterLink
                    :to="{ name: 'admin-products', query: { category_id: category.id } }"
                    class="inline-flex items-center gap-1.5 rounded-full border border-surface-200 px-3 py-1 text-sm text-surface-700 transition-colors hover:border-primary-500 hover:text-primary-600"
                  >
                    <i class="pi pi-tag text-xs" />
                    {{ category.name }}
                  </RouterLink>
                </li>
              </ul>
              <p class="mt-2 text-xs text-surface-500">
                Belum ada produk Published, jadi kategori ini tampil kosong bagi pembeli.
              </p>
            </template>
          </section>
        </div>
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
                :to="{ name: 'admin-product-edit', params: { id: data.id } }"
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
