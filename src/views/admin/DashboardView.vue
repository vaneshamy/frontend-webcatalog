<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Skeleton from 'primevue/skeleton'

import { getDashboard } from '@/api/dashboard'
import EmptyState from '@/components/EmptyState.vue'
import ProductImage from '@/components/ProductImage.vue'
import StatCard from '@/components/StatCard.vue'
import RoofTruss from '@/components/RoofTruss.vue'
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
</script>

<template>
  <div class="space-y-6">
    <!-- Sambutan: panel gelap dengan gambar rangka -->
    <div class="relative overflow-hidden rounded-xl bg-zinc-950 text-white">
      <RoofTruss
        class="pointer-events-none absolute -bottom-6 right-0 hidden w-[26rem] opacity-80 md:block"
      />
      <div class="relative flex flex-col gap-5 p-6 sm:p-8 md:max-w-[55%]">
        <div>
          <span class="block h-1 w-10 animate-fade-in bg-primary-500" />
          <h2
            class="mt-4 animate-fade-up font-display text-3xl font-bold uppercase leading-none sm:text-4xl"
          >
            Selamat datang, {{ auth.user?.name ?? 'Admin' }}
          </h2>
          <p class="mt-2 animate-fade-up text-zinc-400 [animation-delay:80ms]">
            Ringkasan data produk dan kategori. Produk berstatus Published tampil di katalog.
          </p>
        </div>
        <Button
          as="router-link"
          :to="{ name: 'admin-product-create' }"
          label="Tambah Produk"
          icon="pi pi-plus"
          class="btn-shine btn-neon w-fit animate-fade-up [animation-delay:160ms]"
        />
      </div>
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

      <section
        class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:320ms]"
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
