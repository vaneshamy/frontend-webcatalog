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
import StatusTag from '@/components/StatusTag.vue'
import { formatDateTime, formatRupiah } from '@/lib/format'
import type { DashboardSummary } from '@/types'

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
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="animate-fade-up">
        <p class="text-xl font-semibold text-surface-900">Selamat datang kembali</p>
        <p class="text-surface-500">Ringkasan data produk dan kategori.</p>
      </div>
      <Button
        as="router-link"
        :to="{ name: 'admin-product-create' }"
        label="Tambah Produk"
        icon="pi pi-plus"
      />
    </div>

    <div
      v-if="loading && !summary"
      class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"
      aria-busy="true"
    >
      <Skeleton v-for="n in 5" :key="n" height="5.5rem" border-radius="0.75rem" />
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
        class="animate-fade-up overflow-hidden rounded-2xl border border-surface-200 bg-white [animation-delay:320ms]"
      >
        <div class="flex items-center justify-between border-b border-surface-200 px-5 py-4">
          <h2 class="flex items-center gap-2 font-semibold text-surface-900">
            <i class="pi pi-clock text-primary" /> Produk Terbaru
          </h2>
          <RouterLink
            :to="{ name: 'admin-products' }"
            class="text-sm font-medium text-primary hover:underline"
          >
            Lihat semua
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
