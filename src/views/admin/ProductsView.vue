<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent, type DataTableSortEvent } from 'primevue/datatable'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'

import { getCategories } from '@/api/categories'
import { getFieldErrors } from '@/api/http'
import {
  bulkDeleteProducts,
  bulkUpdateProductStatus,
  deleteProduct,
  getProducts,
  updateProductStatus,
} from '@/api/products'
import EmptyState from '@/components/EmptyState.vue'
import ProductImage from '@/components/ProductImage.vue'
import StatusTag from '@/components/StatusTag.vue'
import StockAdjustDialog from '@/components/StockAdjustDialog.vue'
import { useDebouncedRef } from '@/composables/useDebouncedRef'
import { usePublishStockWarning } from '@/composables/usePublishStockWarning'
import { LOW_STOCK_THRESHOLD } from '@/lib/company'
import { formatDateTime, formatRupiah } from '@/lib/format'
import { STATUS_LABEL, STATUS_OPTIONS, isProductStatus } from '@/lib/status'
import {
  PRODUCT_SORT_FIELDS,
  type Category,
  type PaginationMeta,
  type Product,
  type ProductSortField,
  type ProductStatus,
  type SortDirection,
  type StockFilter,
} from '@/types'

const PER_PAGE = 10

/** Filter kondisi produk (dibuka juga dari dashboard & notifikasi stok). */
type Condition = 'stock-out' | 'stock-low' | 'no-image'
const CONDITION_OPTIONS: { label: string; value: Condition }[] = [
  { label: 'Stok habis', value: 'stock-out' },
  { label: 'Stok menipis', value: 'stock-low' },
  { label: 'Tanpa foto', value: 'no-image' },
]

interface ProductFilters {
  search: string
  categoryId: number | null
  status: ProductStatus | null
  stock: StockFilter | null
  withoutImage: boolean
  page: number
  /** null = urutan bawaan (terbaru). */
  sort: ProductSortField | null
  direction: SortDirection
}

const isSortField = (value: unknown): value is ProductSortField =>
  typeof value === 'string' && (PRODUCT_SORT_FIELDS as readonly string[]).includes(value)

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()
const warnIfPublishedWithLowStock = usePublishStockWarning()

// URL query = sumber kebenaran filter (bisa di-refresh, di-share, dan dibuka dari kartu dashboard).
const filters = computed<ProductFilters>(() => {
  const categoryId = Number(route.query.category_id)
  return {
    search: typeof route.query.search === 'string' ? route.query.search : '',
    categoryId: Number.isInteger(categoryId) && categoryId > 0 ? categoryId : null,
    status: isProductStatus(route.query.status) ? route.query.status : null,
    stock: route.query.stock === 'out' || route.query.stock === 'low' ? route.query.stock : null,
    withoutImage: route.query.image === 'none',
    page: Math.max(1, Math.floor(Number(route.query.page)) || 1),
    sort: isSortField(route.query.sort) ? route.query.sort : null,
    direction: route.query.direction === 'asc' ? 'asc' : 'desc',
  }
})
const hasFilter = computed(
  () =>
    filters.value.search !== '' ||
    filters.value.categoryId !== null ||
    filters.value.status !== null ||
    filters.value.stock !== null ||
    filters.value.withoutImage,
)

function setFilters(patch: Partial<ProductFilters>, mode: 'push' | 'replace' = 'replace') {
  const next = { ...filters.value, ...patch }
  const query: LocationQueryRaw = {}
  if (next.search) query.search = next.search
  if (next.categoryId) query.category_id = String(next.categoryId)
  if (next.status) query.status = next.status
  if (next.stock) query.stock = next.stock
  if (next.withoutImage) query.image = 'none'
  if (next.page > 1) query.page = String(next.page)
  if (next.sort) {
    query.sort = next.sort
    query.direction = next.direction
  }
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
const selectedCondition = computed<Condition | null>({
  get: () => {
    if (filters.value.stock === 'out') return 'stock-out'
    if (filters.value.stock === 'low') return 'stock-low'
    return filters.value.withoutImage ? 'no-image' : null
  },
  set: (condition: Condition | null) =>
    setFilters({
      stock: condition === 'stock-out' ? 'out' : condition === 'stock-low' ? 'low' : null,
      withoutImage: condition === 'no-image',
      page: 1,
    }),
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
  const { search, categoryId, status, stock, withoutImage, page, sort, direction } = filters.value
  loading.value = true
  failed.value = false
  try {
    const result = await getProducts({
      search: search || undefined,
      category_id: categoryId ?? undefined,
      status: status ?? undefined,
      stock: stock ?? undefined,
      image: withoutImage ? 'none' : undefined,
      page,
      per_page: PER_PAGE,
      sort: sort ?? undefined,
      direction: sort ? direction : undefined,
    })
    if (requestId !== latestRequest) return
    // Halaman kosong karena item terakhirnya dihapus / link lama → pindah ke halaman terakhir.
    if (result.meta.total > 0 && page > result.meta.last_page) {
      await setFilters({ page: result.meta.last_page })
      return
    }
    products.value = result.data
    meta.value = result.meta
    // Pilihan hanya berlaku untuk baris yang sedang tampil.
    selected.value = []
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

// ---- Urutan kolom (klik ke-3 kembali ke urutan terbaru) ----
const sortOrder = computed(() => {
  if (!filters.value.sort) return 0
  return filters.value.direction === 'asc' ? 1 : -1
})

function onSort(event: DataTableSortEvent) {
  const sort = isSortField(event.sortField) && event.sortOrder ? event.sortField : null
  setFilters({ sort, direction: event.sortOrder === 1 ? 'asc' : 'desc', page: 1 })
}

/** URL halaman detail di katalog publik (dibuka di tab baru). */
const catalogUrl = (product: Product) =>
  router.resolve({ name: 'product-detail', params: { slug: product.slug } }).href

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
    warnIfPublishedWithLowStock([updated])
    // Dengan filter status aktif, produk bisa keluar dari daftar → muat ulang.
    if (filters.value.status) await load()
    else products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
  } catch (error) {
    // 422 (mis. dipublikasikan tanpa foto) tidak di-toast interceptor → tampilkan di sini.
    const fieldError = Object.values(getFieldErrors(error))[0]
    if (fieldError) {
      toast.add({
        severity: 'error',
        summary: 'Status tidak diubah',
        detail: fieldError,
        life: 5000,
      })
    }
  } finally {
    statusSaving.value = null
  }
}

// ---- Menu aksi (titik tiga) per baris; satu Menu popup dipakai bersama ----
const rowMenu = ref<InstanceType<typeof Menu> | null>(null)
const rowMenuItems = ref<MenuItem[]>([])

/** Label aksi untuk mengubah produk ke status tersebut. */
const STATUS_ACTION: Record<ProductStatus, { label: string; icon: string }> = {
  published: { label: 'Publikasikan', icon: 'pi pi-check-circle' },
  draft: { label: 'Jadikan Draft', icon: 'pi pi-file-edit' },
  archived: { label: 'Arsipkan', icon: 'pi pi-inbox' },
}

function openRowMenu(event: Event, product: Product) {
  const statusItems: MenuItem[] = STATUS_OPTIONS.filter(
    (option) => option.value !== product.status,
  ).map((option) => {
    const needsImage = option.value === 'published' && product.images.length === 0
    return {
      ...STATUS_ACTION[option.value],
      // Tanpa foto tidak bisa dipublikasikan (aturan yang sama ditegakkan di backend).
      disabled: needsImage,
      hint: needsImage ? 'Butuh minimal 1 foto' : undefined,
      command: () => changeStatus(product, option.value),
    }
  })

  rowMenuItems.value = [
    ...(product.status === 'published'
      ? [
          {
            label: 'Lihat di katalog',
            icon: 'pi pi-external-link',
            url: catalogUrl(product),
            target: '_blank',
          },
        ]
      : []),
    {
      label: 'Lihat detail',
      icon: 'pi pi-eye',
      command: () => router.push({ name: 'admin-product-detail', params: { id: product.id } }),
    },
    {
      label: 'Ubah',
      icon: 'pi pi-pencil',
      command: () => router.push({ name: 'admin-product-edit', params: { id: product.id } }),
    },
    { label: 'Ubah stok', icon: 'pi pi-sort-alt', command: () => (stockTarget.value = product) },
    { separator: true },
    ...statusItems,
    { separator: true },
    { label: 'Hapus', icon: 'pi pi-trash', danger: true, command: () => askDelete(product) },
  ]
  rowMenu.value?.toggle(event)
}

// ---- Ubah stok dari tabel ----
const stockTarget = ref<Product | null>(null)

async function onStockSaved(updated: Product) {
  stockTarget.value = null
  // Filter stok aktif → produk bisa keluar dari daftar; muat ulang. Selain itu cukup ganti barisnya.
  if (filters.value.stock) await load()
  else products.value = products.value.map((p) => (p.id === updated.id ? updated : p))
}

// ---- Aksi massal pada baris terpilih ----
const selected = ref<Product[]>([])
const bulkBusy = ref(false)
const bulkStatus = ref<ProductStatus | null>(null)

async function runBulk(
  action: () => Promise<{ message: string }>,
  summary: string,
  onSuccess?: () => void,
) {
  bulkBusy.value = true
  try {
    const result = await action()
    toast.add({ severity: 'success', summary, detail: result.message, life: 3000 })
    onSuccess?.()
    await load()
  } catch (error) {
    // 422 (mis. produk sudah dihapus admin lain) tidak di-toast interceptor → tampilkan di sini.
    const fieldError = Object.values(getFieldErrors(error))[0]
    if (fieldError) {
      toast.add({
        severity: 'error',
        summary: 'Gagal memproses',
        detail: fieldError,
        life: 5000,
      })
    }
  } finally {
    bulkBusy.value = false
    bulkStatus.value = null
  }
}

function applyBulkStatus(status: ProductStatus | null) {
  if (!status) return
  const targets = [...selected.value]
  runBulk(
    () =>
      bulkUpdateProductStatus(
        targets.map((p) => p.id),
        status,
      ),
    'Status diperbarui',
    () => warnIfPublishedWithLowStock(targets.map((p) => ({ ...p, status }))),
  )
}

function askBulkDelete() {
  const ids = selected.value.map((p) => p.id)
  confirm.require({
    header: `Hapus ${ids.length} produk?`,
    message: `${ids.length} produk terpilih akan dihapus permanen beserta gambarnya.`,
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Batal', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Hapus semua', severity: 'danger' },
    accept: () =>
      runBulk(
        () => bulkDeleteProducts(ids),
        'Produk dihapus',
        () => warnIfPublishedWithLowStock([]),
      ),
  })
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
        warnIfPublishedWithLowStock([])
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
        <Select
          v-model="selectedCondition"
          :options="CONDITION_OPTIONS"
          option-label="label"
          option-value="value"
          placeholder="Semua kondisi"
          aria-label="Filter kondisi stok dan foto"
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
      <Transition name="bulk">
        <div
          v-if="selected.length > 0"
          class="flex flex-wrap items-center gap-3 border-b border-surface-200 bg-zinc-950 px-4 py-3 text-white"
          role="region"
          aria-label="Aksi untuk produk terpilih"
        >
          <span class="flex items-center gap-2 text-sm font-semibold">
            <span
              class="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-500 px-1.5 text-xs"
            >
              {{ selected.length }}
            </span>
            produk dipilih
          </span>
          <div class="ml-auto flex flex-wrap items-center gap-2">
            <Select
              v-model="bulkStatus"
              :options="STATUS_OPTIONS"
              option-label="label"
              option-value="value"
              placeholder="Ubah status…"
              aria-label="Ubah status produk terpilih"
              size="small"
              class="w-44"
              :loading="bulkBusy"
              :disabled="bulkBusy"
              @update:model-value="applyBulkStatus"
            />
            <Button
              label="Hapus"
              icon="pi pi-trash"
              size="small"
              severity="danger"
              :disabled="bulkBusy"
              @click="askBulkDelete"
            />
            <Button
              label="Batal pilih"
              size="small"
              text
              class="!text-zinc-300 hover:!bg-white/10"
              :disabled="bulkBusy"
              @click="selected = []"
            />
          </div>
        </div>
      </Transition>

      <DataTable
        v-model:selection="selected"
        :value="products"
        :loading="loading || bulkBusy"
        data-key="id"
        lazy
        paginator
        :rows="PER_PAGE"
        :total-records="meta?.total ?? 0"
        :first="((meta?.current_page ?? 1) - 1) * PER_PAGE"
        :sort-field="filters.sort ?? undefined"
        :sort-order="sortOrder"
        removable-sort
        row-hover
        @page="onPage"
        @sort="onSort"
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

        <Column selection-mode="multiple" header-class="w-12" />
        <Column header="Produk" field="name" sortable>
          <template #body="{ data }">
            <div class="flex min-w-56 items-center gap-3">
              <span class="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-surface-200">
                <ProductImage :src="data.image_url" :alt="data.name" />
              </span>
              <div class="min-w-0">
                <RouterLink
                  :to="{ name: 'admin-product-detail', params: { id: data.id } }"
                  class="font-medium text-surface-900 hover:text-primary"
                >
                  {{ data.name }}
                </RouterLink>
                <div class="text-xs text-surface-500">{{ data.category.name }}</div>
              </div>
            </div>
          </template>
        </Column>
        <Column header="Harga" field="price" sortable>
          <template #body="{ data }">
            <span class="whitespace-nowrap">{{ formatRupiah(data.price) }}</span>
          </template>
        </Column>
        <Column header="Stok" field="stock" sortable>
          <template #body="{ data }">
            <span
              :class="
                data.stock === 0
                  ? 'font-medium text-red-600'
                  : data.stock <= LOW_STOCK_THRESHOLD
                    ? 'font-medium text-amber-600'
                    : ''
              "
            >
              {{ data.stock.toLocaleString('id-ID') }}
            </span>
          </template>
        </Column>
        <Column header="Ditambahkan" field="created_at" sortable>
          <template #body="{ data }">
            <span class="whitespace-nowrap text-sm text-surface-500">
              {{ formatDateTime(data.created_at) }}
            </span>
          </template>
        </Column>
        <Column header="Status">
          <template #body="{ data }">
            <span class="inline-flex items-center gap-2">
              <StatusTag :status="data.status" />
              <i
                v-if="statusSaving === data.id"
                class="pi pi-spin pi-spinner text-xs text-surface-400"
                aria-label="Menyimpan status"
              />
            </span>
          </template>
        </Column>
        <Column header-class="w-14" body-class="text-right">
          <template #header><span class="sr-only">Aksi</span></template>
          <template #body="{ data }">
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              aria-haspopup="true"
              :loading="deletingId === data.id || statusSaving === data.id"
              :aria-label="`Aksi untuk ${data.name}`"
              @click="openRowMenu($event, data)"
            />
          </template>
        </Column>
      </DataTable>

      <Menu ref="rowMenu" :model="rowMenuItems" popup>
        <template #item="{ item, props }">
          <a
            v-bind="props.action"
            :href="item.url"
            :target="item.target"
            :class="{ '!text-red-600': item.danger }"
          >
            <i :class="[item.icon, { '!text-red-600': item.danger }]" />
            <span>
              {{ item.label }}
              <span v-if="item.hint" class="block text-xs text-surface-400">{{ item.hint }}</span>
            </span>
          </a>
        </template>
      </Menu>
    </div>

    <StockAdjustDialog :product="stockTarget" @close="stockTarget = null" @saved="onStockSaved" />
  </div>
</template>

<style scoped>
.bulk-enter-active,
.bulk-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.bulk-enter-from,
.bulk-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
