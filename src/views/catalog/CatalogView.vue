<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Paginator, { type PageState } from 'primevue/paginator'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'

import { CATALOG_PDF_URL, getCatalogCategories, getCatalogProducts } from '@/api/catalog'
import CategoryHighlights from '@/components/common/CategoryHighlights.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductCard from '@/components/catalog/ProductCard.vue'
import { useDebouncedRef } from '@/composables/useDebouncedRef'
import type { Category, PaginationMeta, Product } from '@/types'

interface CatalogFilters {
  search: string
  category: string
  page: number
}

const route = useRoute()
const router = useRouter()

// URL query adalah sumber kebenaran filter: bisa di-refresh, di-share, dan tombol Back berfungsi.
const filters = computed<CatalogFilters>(() => ({
  search: typeof route.query.search === 'string' ? route.query.search : '',
  category: typeof route.query.category === 'string' ? route.query.category : '',
  page: Math.max(1, Math.floor(Number(route.query.page)) || 1),
}))
const hasFilter = computed(() => filters.value.search !== '' || filters.value.category !== '')

function setFilters(patch: Partial<CatalogFilters>, mode: 'push' | 'replace' = 'replace') {
  const next = { ...filters.value, ...patch }
  const query: LocationQueryRaw = {}
  if (next.search) query.search = next.search
  if (next.category) query.category = next.category
  if (next.page > 1) query.page = String(next.page)
  return router[mode]({ query })
}

// ---- Pencarian (debounce 400 ms) ----
const searchInput = ref(filters.value.search)
const debouncedSearch = useDebouncedRef(searchInput, 400)
watch(debouncedSearch, (value) => {
  const search = value.trim()
  if (search !== filters.value.search) setFilters({ search, page: 1 })
})
// URL berubah dari luar (Back/Forward) → samakan isi kotak pencarian.
watch(
  () => filters.value.search,
  (search) => {
    if (search !== searchInput.value.trim()) searchInput.value = search
  },
)

// ---- Kategori ----
const categories = ref<Category[]>([])
const categoryOptions = computed(() =>
  categories.value.map((c) => ({ label: `${c.name} (${c.products_count})`, value: c.slug })),
)
/** Kategori yang sedang difilter; header-nya menampilkan deskripsi & keunggulan. */
const activeCategory = computed(
  () => categories.value.find((c) => c.slug === filters.value.category) ?? null,
)
const selectedCategory = computed({
  get: () => filters.value.category || null,
  set: (slug: string | null) => setFilters({ category: slug ?? '', page: 1 }),
})

onMounted(async () => {
  try {
    categories.value = await getCatalogCategories()
  } catch {
    // Filter kategori opsional; error jaringan sudah ditampilkan oleh interceptor.
  }
})

// ---- Produk ----
const products = ref<Product[]>([])
const meta = ref<PaginationMeta | null>(null)
const loading = ref(true)
const failed = ref(false)
let latestRequest = 0

async function load() {
  const requestId = ++latestRequest
  const { search, category, page } = filters.value
  loading.value = true
  failed.value = false
  try {
    const result = await getCatalogProducts({
      search: search || undefined,
      category: category || undefined,
      page,
    })
    // Abaikan respons lama bila filter sudah berubah lagi (mengetik cepat).
    if (requestId !== latestRequest) return
    // Nomor halaman melebihi jumlah halaman (mis. link lama) → pindah ke halaman terakhir.
    if (result.meta.total > 0 && page > result.meta.last_page) {
      await setFilters({ page: result.meta.last_page })
      return
    }
    products.value = result.data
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
    if (route.name === 'catalog') load()
  },
  { immediate: true },
)

function onPage(event: PageState) {
  setFilters({ page: event.page + 1 }, 'push')
}

function resetFilters() {
  searchInput.value = ''
  router.replace({ query: {} })
}
</script>

<template>
  <section class="space-y-6">
    <!-- Judul + pencarian & filter kategori -->
    <div
      class="flex animate-fade-up flex-col gap-4 border-b border-surface-200 pb-4 md:flex-row md:items-end md:justify-between"
    >
      <div>
        <h1 class="font-display text-3xl font-bold uppercase text-surface-900">Katalog Produk</h1>
        <p class="mt-1 text-sm text-surface-500">
          <template v-if="meta && meta.total > 0">
            {{ meta.from }}–{{ meta.to }} dari {{ meta.total }} produk
          </template>
          <template v-else>Baja ringan dan perlengkapan atap Kencana</template>
        </p>
        <a
          :href="CATALOG_PDF_URL"
          class="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-primary-600 transition-colors hover:text-primary-700"
        >
          <i class="pi pi-file-pdf" /> Unduh katalog PDF
        </a>
      </div>
      <div class="flex flex-col gap-2 sm:flex-row">
        <IconField class="sm:w-72">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="searchInput"
            type="search"
            placeholder="Cari produk…"
            aria-label="Cari produk"
            fluid
          />
        </IconField>
        <Select
          v-model="selectedCategory"
          :options="categoryOptions"
          option-label="label"
          option-value="value"
          placeholder="Semua kategori"
          aria-label="Filter kategori"
          show-clear
          class="sm:w-56"
        />
      </div>
    </div>

    <!-- Header kategori: deskripsi + keunggulan singkat -->
    <div
      v-if="activeCategory && (activeCategory.description || activeCategory.highlights?.length)"
      :key="activeCategory.slug"
      class="animate-fade-up space-y-3 rounded-xl border border-surface-200 bg-white p-5 sm:p-6"
    >
      <div>
        <h2 class="font-display text-2xl font-bold uppercase text-surface-900">
          {{ activeCategory.name }}
        </h2>
        <p v-if="activeCategory.description" class="mt-1 text-surface-600">
          {{ activeCategory.description }}
        </p>
      </div>
      <CategoryHighlights
        v-if="activeCategory.highlights?.length"
        :highlights="activeCategory.highlights"
        compact
        class="border-t border-surface-100 pt-3"
      />
    </div>

    <!-- Muat pertama: skeleton -->
    <div
      v-if="loading && !meta"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-busy="true"
      aria-label="Memuat produk"
    >
      <div
        v-for="n in 8"
        :key="n"
        class="overflow-hidden rounded-lg border border-surface-200 bg-white"
      >
        <div class="aspect-[4/3]">
          <Skeleton width="100%" height="100%" border-radius="0" />
        </div>
        <div class="space-y-2 p-4">
          <Skeleton width="40%" height="0.75rem" />
          <Skeleton width="85%" />
          <Skeleton width="50%" height="1.5rem" class="!mt-4" />
        </div>
      </div>
    </div>

    <EmptyState
      v-else-if="failed"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat produk"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" :loading="loading" @click="load" />
    </EmptyState>

    <div
      v-else
      class="space-y-6 transition-opacity"
      :class="{ 'pointer-events-none opacity-50': loading }"
      :aria-busy="loading"
    >
      <EmptyState
        v-if="products.length === 0 && hasFilter"
        icon="pi pi-search"
        title="Produk tidak ditemukan"
        description="Coba kata kunci lain atau pilih kategori yang berbeda."
      >
        <Button
          label="Reset filter"
          icon="pi pi-filter-slash"
          severity="secondary"
          variant="outlined"
          @click="resetFilters"
        />
      </EmptyState>

      <EmptyState
        v-else-if="products.length === 0"
        title="Belum ada produk"
        description="Produk akan tampil di sini setelah dipublikasikan."
      />

      <template v-else>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <ProductCard
            v-for="(product, index) in products"
            :key="product.id"
            :product="product"
            class="stagger animate-fade-up"
            :style="{ '--i': index }"
          />
        </div>
        <Paginator
          v-if="meta && meta.last_page > 1"
          :rows="meta.per_page"
          :total-records="meta.total"
          :first="(meta.current_page - 1) * meta.per_page"
          class="!bg-transparent"
          @page="onPage"
        />
      </template>
    </div>
  </section>
</template>
