<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'

import { getCategories } from '@/api/categories'
import { deleteProduct, getProducts, updateProductStatus } from '@/api/products'
import EmptyState from '@/components/EmptyState.vue'
import ProductImage from '@/components/ProductImage.vue'
import StatusTag from '@/components/StatusTag.vue'
import { useDebouncedRef } from '@/composables/useDebouncedRef'
import { formatRupiah } from '@/lib/format'
import { STATUS_LABEL, STATUS_OPTIONS, isProductStatus } from '@/lib/status'
import type { Category, PaginationMeta, Product, ProductStatus } from '@/types'

const PER_PAGE = 10

interface ProductFilters {
  search: string
  categoryId: number | null
  status: ProductStatus | null
  page: number
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()

// URL query = sumber kebenaran filter (bisa di-refresh, di-share, dan dibuka dari kartu dashboard).
const filters = computed<ProductFilters>(() => {
  const categoryId = Number(route.query.category_id)
  return {
    search: typeof route.query.search === 'string' ? route.query.search : '',
    categoryId: Number.isInteger(categoryId) && categoryId > 0 ? categoryId : null,
    status: isProductStatus(route.query.status) ? route.query.status : null,
    page: Math.max(1, Math.floor(Number(route.query.page)) || 1),
  }
})
const hasFilter = computed(
  () =>
    filters.value.search !== '' ||
    filters.value.categoryId !== null ||
    filters.value.status !== null,
)

function setFilters(patch: Partial<ProductFilters>, mode: 'push' | 'replace' = 'replace') {
  const next = { ...filters.value, ...patch }
  const query: LocationQueryRaw = {}
  if (next.search) query.search = next.search
  if (next.categoryId) query.category_id = String(next.categoryId)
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
watch(
  () => filters.value.search,
  (search) => {
    if (search !== searchInput.value.trim()) searchInput.value = search
  },
)

const categories = ref<Category[]>([])
const categoryOptions = computed(() =>
  categories.value.map((c) => ({ label: c.name, value: c.id })),
)
const selectedCategory = computed({
  get: () => filters.value.categoryId,
  set: (categoryId: number | null) => setFilters({ categoryId, page: 1 }),
})
const selectedStatus = computed({
  get: () => filters.value.status,
  set: (status: ProductStatus | null) => setFilters({ status, page: 1 }),
})

onMounted(async () => {
  try {
    categories.value = await getCategories()
  } catch {
    // Filter kategori opsional; error sudah di-toast oleh interceptor.
  }
})

function resetFilters() {
  searchInput.value = ''
  router.replace({ query: {} })
}

// ---- Data ----
const products = ref<Product[]>([])
const meta = ref<PaginationMeta | null>(null)
const loading = ref(true)
const failed = ref(false)
let latestRequest = 0

async function load() {
  const requestId = ++latestRequest
  const { search, categoryId, status, page } = filters.value
  loading.value = true
  failed.value = false
  try {
    const result = await getProducts({
      search: search || undefined,
      category_id: categoryId ?? undefined,
      status: status ?? undefined,
      page,
      per_page: PER_PAGE,
    })
    if (requestId !== latestRequest) return
    // Halaman kosong karena item terakhirnya dihapus / link lama → pindah ke halaman terakhir.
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
    if (route.name === 'admin-products') load()
  },
  { immediate: true },
)

function onPage(event: DataTablePageEvent) {
  setFilters({ page: event.page + 1 }, 'push')
}

// ---- Ubah status langsung dari tabel ----
const statusSaving = ref<number | null>(null)

async function changeStatus(product: Product, status: ProductStatus) {
  if (status === product.status) return
  statusSaving.value = product.id
  try {
    const updated = await updateProductStatus(product.id, status)
    toast.add({
      severity: 'success',
      summary: 'Status diperbarui',
      detail: `"${updated.name}" sekarang ${STATUS_LABEL[status]}.`,
      life: 2500,
    })
    // Dengan filter status aktif, produk bisa keluar dari daftar → muat ulang.
    if (filters.value.status) await load()
    else products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
  } catch {
    // Error sudah di-toast oleh interceptor; nilai Select kembali ke status lama karena data tidak berubah.
  } finally {
    statusSaving.value = null
  }
}

// ---- Hapus ----
const deletingId = ref<number | null>(null)

function askDelete(product: Product) {
  confirm.require({
    header: 'Hapus produk?',
    message: `Produk "${product.name}" akan dihapus permanen beserta gambarnya.`,
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Batal', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Hapus', severity: 'danger' },
    accept: async () => {
      deletingId.value = product.id
      try {
        await deleteProduct(product.id)
        toast.add({ severity: 'success', summary: 'Produk dihapus', life: 2500 })
        await load()
      } catch {
        // Sudah di-toast oleh interceptor.
      } finally {
        deletingId.value = null
      }
    },
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <IconField class="sm:w-64">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="searchInput"
            type="search"
            placeholder="Cari nama produk…"
            aria-label="Cari nama produk"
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
          class="sm:w-52"
        />
        <Select
          v-model="selectedStatus"
          :options="STATUS_OPTIONS"
          option-label="label"
          option-value="value"
          placeholder="Semua status"
          aria-label="Filter status"
          show-clear
          class="sm:w-44"
        />
      </div>
      <Button
        as="router-link"
        :to="{ name: 'admin-product-create' }"
        label="Tambah Produk"
        icon="pi pi-plus"
        class="btn-shine btn-neon"
      />
    </div>

    <EmptyState
      v-if="failed"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat produk"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" :loading="loading" @click="load" />
    </EmptyState>

    <div
      v-else
      class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:80ms]"
    >
      <DataTable
        :value="products"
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
              <span>Tidak ada produk yang cocok dengan filter.</span>
              <Button
                label="Reset filter"
                icon="pi pi-filter-slash"
                size="small"
                severity="secondary"
                variant="outlined"
                @click="resetFilters"
              />
            </template>
            <span v-else>Belum ada produk.</span>
          </div>
        </template>

        <Column header="Produk">
          <template #body="{ data }">
            <div class="flex min-w-56 items-center gap-3">
              <span class="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-surface-200">
                <ProductImage :src="data.image_url" :alt="data.name" />
              </span>
              <div class="min-w-0">
                <RouterLink
                  :to="{ name: 'admin-product-edit', params: { id: data.id } }"
                  class="font-medium text-surface-900 hover:text-primary"
                >
                  {{ data.name }}
                </RouterLink>
                <div class="text-xs text-surface-500">{{ data.category.name }}</div>
              </div>
            </div>
          </template>
        </Column>
        <Column header="Harga">
          <template #body="{ data }">
            <span class="whitespace-nowrap">{{ formatRupiah(data.price) }}</span>
          </template>
        </Column>
        <Column header="Stok">
          <template #body="{ data }">
            <span :class="data.stock === 0 ? 'font-medium text-red-600' : ''">
              {{ data.stock.toLocaleString('id-ID') }}
            </span>
          </template>
        </Column>
        <Column header="Status">
          <template #body="{ data }">
            <Select
              :model-value="data.status"
              :options="STATUS_OPTIONS"
              option-label="label"
              option-value="value"
              size="small"
              class="w-36"
              :loading="statusSaving === data.id"
              :disabled="statusSaving === data.id"
              :aria-label="`Status ${data.name}`"
              @update:model-value="(value: ProductStatus) => changeStatus(data, value)"
            >
              <template #value="{ value }">
                <StatusTag :status="value" />
              </template>
            </Select>
          </template>
        </Column>
        <Column header="Aksi">
          <template #body="{ data }">
            <div class="flex gap-1">
              <Button
                v-tooltip.top="'Ubah'"
                as="router-link"
                :to="{ name: 'admin-product-edit', params: { id: data.id } }"
                icon="pi pi-pencil"
                text
                rounded
                severity="secondary"
                :aria-label="`Ubah ${data.name}`"
              />
              <Button
                v-tooltip.top="'Hapus'"
                icon="pi pi-trash"
                text
                rounded
                severity="danger"
                :loading="deletingId === data.id"
                :aria-label="`Hapus ${data.name}`"
                @click="askDelete(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>
  </div>
</template>
