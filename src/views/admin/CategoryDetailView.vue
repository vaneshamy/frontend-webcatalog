<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Skeleton from 'primevue/skeleton'

import { getCategory } from '@/api/categories'
import { isNotFound } from '@/api/http'
import { getProducts } from '@/api/products'
import CategoryFormDialog from '@/components/admin/CategoryFormDialog.vue'
import CategoryHighlights from '@/components/common/CategoryHighlights.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import { formatDateTime, formatQuantity, formatRupiah } from '@/lib/format'
import { setPageTitle } from '@/lib/pageTitle'
import { STATUS_HINT, STATUS_LABEL } from '@/lib/status'
import { PRODUCT_STATUSES, type CategoryDetail, type Product } from '@/types'

/**
 * Detail kategori untuk admin: deskripsi, jumlah produk per status, keunggulan seperti
 * yang dilihat pembeli di halaman produk, dan produk terbaru di kategori ini.
 */
const PRODUCT_PREVIEW_LIMIT = 8

const route = useRoute()

const categoryId = computed(() => Number(route.params.id))
const category = ref<CategoryDetail | null>(null)
const products = ref<Product[]>([])
const loading = ref(true)
const problem = ref<'not-found' | 'error' | null>(null)
const editOpen = ref(false)

async function load() {
  loading.value = true
  problem.value = null
  try {
    const [detail, page] = await Promise.all([
      getCategory(categoryId.value),
      getProducts({ category_id: categoryId.value, per_page: PRODUCT_PREVIEW_LIMIT }),
    ])
    category.value = detail
    products.value = page.data
    setPageTitle(detail.name)
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.fullPath,
  () => {
    if (route.name === 'admin-category-detail') load()
  },
  { immediate: true },
)

const catalogUrl = computed(() =>
  category.value ? `/katalog?category=${encodeURIComponent(category.value.slug)}` : '/katalog',
)
</script>

<template>
  <div class="space-y-4">
    <RouterLink
      :to="{ name: 'admin-categories' }"
      class="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-primary"
    >
      <i class="pi pi-arrow-left text-xs" />
      Kembali ke daftar kategori
    </RouterLink>

    <div v-if="loading && !category" class="space-y-4" aria-busy="true">
      <Skeleton height="5rem" border-radius="0.75rem" />
      <Skeleton height="16rem" border-radius="0.75rem" />
    </div>

    <EmptyState
      v-else-if="problem === 'not-found'"
      icon="pi pi-search"
      title="Kategori tidak ditemukan"
      description="Kategori ini mungkin sudah dihapus."
    >
      <Button as="router-link" :to="{ name: 'admin-categories' }" label="Ke daftar kategori" />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'error' || !category"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat kategori"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="load" />
    </EmptyState>

    <template v-else>
      <!-- Judul + aksi -->
      <div class="flex animate-fade-up flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-2xl font-semibold break-words text-surface-900">{{ category.name }}</h2>
          <p class="text-sm text-surface-500">
            /{{ category.slug }} · Diperbarui {{ formatDateTime(category.updated_at) }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="category.status_counts.published > 0"
            as="a"
            :href="catalogUrl"
            target="_blank"
            rel="noopener"
            label="Lihat di katalog"
            icon="pi pi-external-link"
            severity="secondary"
            variant="outlined"
          />
          <Button
            label="Ubah Kategori"
            icon="pi pi-pencil"
            class="btn-shine btn-neon"
            @click="editOpen = true"
          />
        </div>
      </div>

      <!-- Jumlah produk per status -->
      <div class="grid animate-fade-up grid-cols-2 gap-3 [animation-delay:60ms] lg:grid-cols-4">
        <RouterLink
          :to="{ name: 'admin-products', query: { category_id: category.id } }"
          class="rounded-lg border border-surface-200 bg-white p-4 transition-colors hover:border-primary-300"
        >
          <p class="text-xs text-surface-500">Total produk</p>
          <p class="mt-1 font-display text-2xl font-bold text-surface-900 tabular-nums">
            {{ category.products_count }}
          </p>
        </RouterLink>
        <RouterLink
          v-for="status in PRODUCT_STATUSES"
          :key="status"
          :to="{ name: 'admin-products', query: { category_id: category.id, status } }"
          class="rounded-lg border border-surface-200 bg-white p-4 transition-colors hover:border-primary-300"
        >
          <p class="text-xs text-surface-500">{{ STATUS_LABEL[status] }}</p>
          <p class="mt-1 font-display text-2xl font-bold text-surface-900 tabular-nums">
            {{ category.status_counts[status] }}
          </p>
          <p class="mt-0.5 text-[11px] text-surface-400">{{ STATUS_HINT[status] }}</p>
        </RouterLink>
      </div>

      <section
        class="animate-fade-up rounded-xl border border-surface-200 bg-white p-5 [animation-delay:100ms]"
      >
        <h3 class="text-sm font-semibold text-surface-900">Deskripsi</h3>
        <p
          v-if="category.description"
          class="mt-2 text-sm leading-relaxed whitespace-pre-line text-surface-600"
        >
          {{ category.description }}
        </p>
        <p v-else class="mt-2 text-sm text-surface-400 italic">Belum ada deskripsi.</p>
      </section>

      <!-- Keunggulan: pratinjau sama dengan yang tampil di halaman produk katalog -->
      <section
        class="animate-fade-up space-y-3 rounded-xl border border-surface-200 bg-white p-5 [animation-delay:140ms]"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-surface-900">Keunggulan</h3>
            <p class="text-xs text-surface-500">
              Tampil di halaman detail setiap produk {{ category.name }} yang Published.
            </p>
          </div>
          <button
            type="button"
            class="text-sm font-medium text-primary-600 hover:underline"
            @click="editOpen = true"
          >
            Ubah
          </button>
        </div>
        <CategoryHighlights v-if="category.highlights?.length" :highlights="category.highlights" />
        <p v-else class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Belum diisi — bagian Keunggulan tidak muncul di halaman produk kategori ini.
        </p>
      </section>

      <!-- Produk terbaru di kategori ini -->
      <section
        class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:180ms]"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-3">
          <h3 class="text-sm font-semibold text-surface-900">Produk terbaru</h3>
          <RouterLink
            v-if="category.products_count > 0"
            :to="{ name: 'admin-products', query: { category_id: category.id } }"
            class="text-sm font-medium text-primary-600 hover:underline"
          >
            Lihat semua {{ category.products_count }} produk
          </RouterLink>
        </div>
        <DataTable :value="products" data-key="id" row-hover :loading="loading">
          <template #empty>
            <p class="py-6 text-center text-surface-500">Belum ada produk di kategori ini.</p>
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
          <Column header="Harga">
            <template #body="{ data }">
              <span class="whitespace-nowrap">{{ formatRupiah(data.price) }}</span>
              <span class="block text-xs text-surface-500">/ {{ data.unit }}</span>
            </template>
          </Column>
          <Column header="Stok">
            <template #body="{ data }">
              <span class="whitespace-nowrap tabular-nums">
                {{ formatQuantity(data.stock, data.unit) }}
              </span>
            </template>
          </Column>
          <Column header="Status">
            <template #body="{ data }"><StatusTag :status="data.status" /></template>
          </Column>
        </DataTable>
      </section>
    </template>

    <CategoryFormDialog v-model:visible="editOpen" :category="category" @saved="load" />
  </div>
</template>
