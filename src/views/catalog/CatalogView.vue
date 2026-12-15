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

import { getCatalogCategories, getCatalogProducts } from '@/api/catalog'
import EmptyState from '@/components/EmptyState.vue'
import ProductCard from '@/components/ProductCard.vue'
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
    <!-- Hero -->
    <div
      class="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-primary-700 via-primary-600 to-primary-500 bg-[length:200%_200%] px-6 py-10 text-white shadow-xl shadow-primary-500/20 animate-gradient sm:px-10 sm:py-14"
    >
      <!-- Ornamen latar -->
      <div
        class="pointer-events-none absolute -right-16 -top-20 -z-10 h-72 w-72 rounded-full bg-white/10 blur-2xl animate-float"
      />
      <div
        class="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-64 w-64 rounded-full bg-primary-300/30 blur-3xl animate-float [animation-delay:-4s]"
      />
      <div
        class="pointer-events-none absolute inset-0 -z-10 opacity-10 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:32px_32px]"
      />

      <div class="max-w-2xl">
        <span
          class="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest backdrop-blur"
        >
          <i class="pi pi-shield text-xs" /> Ahlinya Baja Ringan
        </span>
        <h1
          class="mt-4 animate-fade-up text-3xl font-extrabold leading-tight [animation-delay:80ms] sm:text-5xl"
        >
          Katalog Produk Kencana
        </h1>
        <p class="mt-3 animate-fade-up text-primary-50 [animation-delay:160ms] sm:text-lg">
          Baja ringan dan perlengkapan atap berkualitas untuk setiap kebutuhan konstruksi Anda.
        </p>
      </div>

      <div
        class="mt-8 flex animate-fade-up flex-col gap-3 rounded-2xl bg-white/95 p-3 shadow-lg [animation-delay:240ms] sm:flex-row lg:max-w-3xl"
      >
        <IconField class="flex-1">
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
          class="sm:w-60"
        />
      </div>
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
        class="overflow-hidden rounded-2xl border border-surface-200 bg-white"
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
        <p v-if="meta" class="text-sm text-surface-500">
          Menampilkan {{ meta.from }}–{{ meta.to }} dari {{ meta.total }} produk
        </p>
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
