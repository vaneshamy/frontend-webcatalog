<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'

import { getCategories } from '@/api/categories'
import { getFieldErrors, isNotFound } from '@/api/http'
import { createProduct, getProduct, updateProduct } from '@/api/products'
import EmptyState from '@/components/EmptyState.vue'
import ImageCropper from '@/components/ImageCropper.vue'
import ProductImage from '@/components/ProductImage.vue'
import ProductSpecsEditor from '@/components/ProductSpecsEditor.vue'
import ProductVariantsEditor from '@/components/ProductVariantsEditor.vue'
import StockAdjustDialog from '@/components/StockAdjustDialog.vue'
import StockHistory from '@/components/StockHistory.vue'
import { usePublishStockWarning } from '@/composables/usePublishStockWarning'
import {
  createSpecRow,
  hasSpecErrors,
  specErrorsFromServer,
  validateSpecRows,
  type SpecErrors,
  type SpecRow,
} from '@/lib/productSpecs'
import {
  hasVariantErrors,
  toVariantPayload,
  validateVariantRows,
  variantErrorsFromServer,
  variantRowsFromProduct,
  type VariantErrors,
  type VariantRow,
} from '@/lib/productVariants'
import { STATUS_HINT, STATUS_OPTIONS } from '@/lib/status'
import { DEFAULT_UNIT, MAX_PRODUCT_IMAGES, UNIT_SUGGESTIONS } from '@/types'
import type { Category, Product, ProductPayload, ProductStatus } from '@/types'

/** Batas file asli sebelum crop; hasil crop (JPEG ≤ 1200 px) jauh lebih kecil. */
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
/** Batas upload di backend. */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

type Field =
  'name' | 'category_id' | 'price' | 'unit' | 'stock' | 'description' | 'status' | 'image'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const warnIfPublishedWithLowStock = usePublishStockWarning()

const isEdit = computed(() => route.name === 'admin-product-edit')
const productId = computed(() => Number(route.params.id))

// ---- State ----
const categories = ref<Category[]>([])
const form = reactive({
  name: '',
  category_id: null as number | null,
  price: null as number | null,
  unit: DEFAULT_UNIT,
  stock: null as number | null,
  description: '',
  status: 'draft' as ProductStatus,
})
const errors = ref<Partial<Record<Field, string>>>({})
const loading = ref(true)
const problem = ref<'not-found' | 'error' | null>(null)
const saving = ref(false)

// ---- Spesifikasi ----
const specRows = ref<SpecRow[]>([])
const specErrors = ref<SpecErrors>({ rows: {} })
const variantRows = ref<VariantRow[]>([])
const variantErrors = ref<VariantErrors>({ rows: {} })

// ---- Stok (mode ubah): diubah lewat dialog agar tercatat di riwayat ----
const stockDialogOpen = ref(false)
/** Naik setiap stok berubah → riwayat dimuat ulang. */
const stockHistoryVersion = ref(0)
const stockTarget = computed(() =>
  stockDialogOpen.value && form.stock !== null
    ? { id: productId.value, name: form.name, stock: form.stock }
    : null,
)

function onStockSaved(product: Product) {
  form.stock = product.stock
  stockDialogOpen.value = false
  stockHistoryVersion.value++
}

// ---- Galeri gambar ----
/** Gambar lama (punya id) atau unggahan baru (punya file + file asli untuk crop ulang). */
type GalleryItem =
  | { key: string; id: number; url: string }
  | { key: string; file: File; original: File; url: string }

const fileInput = ref<HTMLInputElement | null>(null)
/** Urutan = urutan simpan; indeks 0 adalah cover. */
const gallery = ref<GalleryItem[]>([])
/** File asli yang menunggu di-crop (dipilih beberapa sekaligus → di-crop satu per satu). */
const cropQueue = ref<File[]>([])
/** File yang sedang di-crop (dialog terbuka bila terisi). */
const cropSource = ref<File | null>(null)
/** Key item yang di-crop ulang; null = hasil crop ditambahkan sebagai gambar baru. */
const recropKey = ref<string | null>(null)
let keySeed = 0

const cover = computed(() => gallery.value[0] ?? null)
/** Sisa slot: gambar di galeri + yang masih antre/sedang di-crop ikut dihitung. */
const imageRoom = computed(
  () =>
    MAX_PRODUCT_IMAGES -
    gallery.value.length -
    cropQueue.value.length -
    (cropSource.value && !recropKey.value ? 1 : 0),
)

function revoke(item: GalleryItem) {
  if ('file' in item) URL.revokeObjectURL(item.url)
}
function resetGallery() {
  gallery.value.forEach(revoke)
  gallery.value = []
  cropQueue.value = []
  cropSource.value = null
  recropKey.value = null
}
onBeforeUnmount(resetGallery)

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = '' // agar file yang sama bisa dipilih ulang
  if (files.length === 0) return

  const valid = files.filter(
    (file) => IMAGE_TYPES.includes(file.type) && file.size <= MAX_SOURCE_BYTES,
  )
  const accepted = valid.slice(0, Math.max(imageRoom.value, 0))

  if (valid.length < files.length) {
    errors.value.image = 'Sebagian file dilewati: gunakan JPG, PNG, atau WEBP maksimal 10 MB.'
  } else if (accepted.length < valid.length) {
    errors.value.image = `Maksimal ${MAX_PRODUCT_IMAGES} gambar per produk.`
  } else {
    delete errors.value.image
  }

  cropQueue.value.push(...accepted)
  if (!cropSource.value) cropNext()
}

/** Buka file berikutnya di antrean; dialog ditutup dulu agar cropper memuat ulang. */
async function cropNext() {
  cropSource.value = null
  recropKey.value = null
  await nextTick()
  cropSource.value = cropQueue.value.shift() ?? null
}

function onCropped(file: File) {
  const original = cropSource.value
  if (file.size > MAX_IMAGE_BYTES) {
    errors.value.image = 'Hasil crop melebihi 2 MB. Coba perkecil area atau gunakan gambar lain.'
  } else if (original) {
    const url = URL.createObjectURL(file)
    const index = gallery.value.findIndex((item) => item.key === recropKey.value)
    const existing = gallery.value[index]
    if (existing) {
      revoke(existing)
      gallery.value[index] = { key: existing.key, file, original, url }
    } else {
      gallery.value.push({ key: `new-${keySeed++}`, file, original, url })
    }
  }
  cropNext()
}

function recrop(item: GalleryItem) {
  if (!('file' in item) || cropSource.value) return
  recropKey.value = item.key
  cropSource.value = item.original
}

function setCover(index: number) {
  const [item] = gallery.value.splice(index, 1)
  if (item) gallery.value.unshift(item)
}

function removeImage(index: number) {
  const [item] = gallery.value.splice(index, 1)
  if (item) revoke(item)
  delete errors.value.image
}

// ---- Muat data ----
async function init() {
  loading.value = true
  problem.value = null
  errors.value = {}
  specRows.value = []
  specErrors.value = { rows: {} }
  variantRows.value = []
  variantErrors.value = { rows: {} }
  resetGallery()
  Object.assign(form, {
    name: '',
    category_id: null,
    price: null,
    unit: DEFAULT_UNIT,
    stock: null,
    description: '',
    status: 'draft',
  })

  try {
    const [categoryList, product] = await Promise.all([
      getCategories(),
      isEdit.value ? getProduct(productId.value) : Promise.resolve(null),
    ])
    categories.value = categoryList
    if (product) {
      Object.assign(form, {
        name: product.name,
        category_id: product.category.id,
        price: product.price,
        unit: product.unit,
        stock: product.stock,
        description: product.description ?? '',
        status: product.status,
      })
      specRows.value = (product.specs ?? []).map(createSpecRow)
      gallery.value = product.images.map((image) => ({
        key: `id-${image.id}`,
        id: image.id,
        url: image.url,
      }))
      variantRows.value = variantRowsFromProduct(product.variants ?? [], (imageId) =>
        product.images.some((image) => image.id === imageId) ? `id-${imageId}` : null,
      )
      document.title = `Ubah ${product.name} · ${import.meta.env.VITE_APP_NAME}`
    }
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

// Komponen yang sama dipakai untuk /create dan /:id/edit → muat ulang saat route berganti.
watch(
  () => route.fullPath,
  () => {
    if (route.name === 'admin-product-create' || route.name === 'admin-product-edit') init()
  },
  { immediate: true },
)

// ---- Validasi & simpan ----
function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  const name = form.name.trim()
  if (!name) e.name = 'Nama produk wajib diisi.'
  else if (name.length > 150) e.name = 'Nama produk maksimal 150 karakter.'
  if (form.category_id === null) e.category_id = 'Kategori wajib dipilih.'
  if (form.price === null) e.price = 'Harga wajib diisi.'
  else if (form.price < 0) e.price = 'Harga tidak boleh negatif.'
  const unit = form.unit.trim()
  if (!unit) e.unit = 'Satuan wajib diisi.'
  else if (unit.length > 20) e.unit = 'Satuan maksimal 20 karakter.'
  if (!isEdit.value) {
    if (form.stock === null) e.stock = 'Stok wajib diisi.'
    else if (form.stock < 0) e.stock = 'Stok tidak boleh negatif.'
    else if (!Number.isInteger(form.stock)) e.stock = 'Stok harus berupa bilangan bulat.'
  }
  errors.value = e
  specErrors.value = validateSpecRows(specRows.value)
  variantErrors.value = validateVariantRows(variantRows.value)
  return (
    Object.keys(e).length === 0 &&
    !hasSpecErrors(specErrors.value) &&
    !hasVariantErrors(variantErrors.value)
  )
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    toast.add({ severity: 'warn', summary: 'Periksa kembali isian form', life: 3000 })
    return
  }
  saving.value = true
  const payload: ProductPayload = {
    name: form.name.trim(),
    category_id: form.category_id,
    price: form.price,
    unit: form.unit.trim(),
    // Stok hanya dikirim saat menambah produk (tercatat sebagai stok awal).
    ...(isEdit.value ? {} : { stock: form.stock }),
    description: form.description.trim() || null,
    status: form.status,
    images: gallery.value.map((item) => ('file' in item ? { file: item.file } : { id: item.id })),
    specs: specRows.value.map(({ label, value, is_key }) => ({
      label: label.trim(),
      value: value.trim(),
      is_key,
    })),
    variants: toVariantPayload(
      variantRows.value,
      gallery.value.map((item) => item.key),
    ),
  }
  try {
    if (isEdit.value) {
      const saved = await updateProduct(productId.value, payload)
      toast.add({ severity: 'success', summary: 'Produk diperbarui', life: 2500 })
      warnIfPublishedWithLowStock([saved])
    } else {
      const saved = await createProduct(payload)
      toast.add({ severity: 'success', summary: 'Produk ditambahkan', life: 2500 })
      warnIfPublishedWithLowStock([saved])
    }
    await router.push({ name: 'admin-products' })
  } catch (err) {
    // 422 → tampil per field; error lain sudah di-toast oleh interceptor.
    const fieldErrors = getFieldErrors(err)
    // Error gambar dari server (images, images.N, image_order) ditampilkan di satu tempat.
    const imageKey = Object.keys(fieldErrors).find((key) => key.startsWith('image'))
    errors.value = { ...fieldErrors, ...(imageKey ? { image: fieldErrors[imageKey] } : {}) }
    specErrors.value = specErrorsFromServer(fieldErrors, specRows.value)
    variantErrors.value = variantErrorsFromServer(fieldErrors, variantRows.value)
  } finally {
    saving.value = false
  }
}

function clearError(field: Field) {
  delete errors.value[field]
}
</script>

<template>
  <div class="space-y-4">
    <RouterLink
      :to="{ name: 'admin-products' }"
      class="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-primary"
    >
      <i class="pi pi-arrow-left text-xs" />
      Kembali ke daftar produk
    </RouterLink>

    <div v-if="loading" class="grid gap-6 lg:grid-cols-3" aria-busy="true">
      <Skeleton class="lg:col-span-2" height="26rem" border-radius="0.75rem" />
      <Skeleton height="26rem" border-radius="0.75rem" />
    </div>

    <EmptyState
      v-else-if="problem === 'not-found'"
      icon="pi pi-search"
      title="Produk tidak ditemukan"
      description="Produk ini mungkin sudah dihapus."
    >
      <Button as="router-link" :to="{ name: 'admin-products' }" label="Ke daftar produk" />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'error'"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat data"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="init" />
    </EmptyState>

    <EmptyState
      v-else-if="categories.length === 0"
      icon="pi pi-tags"
      title="Belum ada kategori"
      description="Produk wajib memiliki kategori. Tambahkan kategori terlebih dahulu."
    >
      <Button as="router-link" :to="{ name: 'admin-categories' }" label="Kelola kategori" />
    </EmptyState>

    <form v-else class="grid grid-cols-1 gap-6 lg:grid-cols-3" novalidate @submit.prevent="submit">
      <!-- Informasi utama -->
      <section
        class="animate-fade-up space-y-5 rounded-xl border border-surface-200 bg-white p-5 sm:p-6 lg:col-span-2"
      >
        <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
          Informasi Produk
        </h2>

        <div class="space-y-1.5">
          <label for="name" class="block text-sm font-medium text-surface-700">
            Nama produk <span class="text-red-500">*</span>
          </label>
          <InputText
            id="name"
            v-model="form.name"
            maxlength="150"
            fluid
            :invalid="!!errors.name"
            @update:model-value="clearError('name')"
          />
          <Message v-if="errors.name" severity="error" size="small" variant="simple">
            {{ errors.name }}
          </Message>
        </div>

        <div class="space-y-1.5">
          <label for="category" class="block text-sm font-medium text-surface-700">
            Kategori <span class="text-red-500">*</span>
          </label>
          <Select
            v-model="form.category_id"
            input-id="category"
            :options="categories"
            option-label="name"
            option-value="id"
            placeholder="Pilih kategori"
            filter
            fluid
            :invalid="!!errors.category_id"
            @update:model-value="clearError('category_id')"
          />
          <Message v-if="errors.category_id" severity="error" size="small" variant="simple">
            {{ errors.category_id }}
          </Message>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
          <div class="space-y-1.5">
            <label for="price" class="block text-sm font-medium text-surface-700">
              Harga per satuan <span class="text-red-500">*</span>
            </label>
            <div class="flex items-center gap-2">
              <InputNumber
                v-model="form.price"
                input-id="price"
                mode="currency"
                currency="IDR"
                locale="id-ID"
                :max-fraction-digits="0"
                :min="0"
                class="min-w-0 flex-1"
                fluid
                :invalid="!!errors.price"
                @update:model-value="clearError('price')"
              />
              <span class="text-surface-400" aria-hidden="true">/</span>
              <label for="unit" class="sr-only">Satuan</label>
              <InputText
                id="unit"
                v-model="form.unit"
                list="unit-suggestions"
                maxlength="20"
                placeholder="batang"
                class="w-28"
                :invalid="!!errors.unit"
                @update:model-value="clearError('unit')"
              />
              <datalist id="unit-suggestions">
                <option v-for="unit in UNIT_SUGGESTIONS" :key="unit" :value="unit" />
              </datalist>
            </div>
            <Message v-if="errors.price" severity="error" size="small" variant="simple">
              {{ errors.price }}
            </Message>
            <Message v-if="errors.unit" severity="error" size="small" variant="simple">
              {{ errors.unit }}
            </Message>
          </div>
          <div class="space-y-1.5">
            <template v-if="isEdit">
              <span class="block text-sm font-medium text-surface-700">Stok</span>
              <div
                class="flex items-center justify-between gap-2 rounded-md border border-surface-200 bg-surface-50 py-1.5 pr-1.5 pl-3"
              >
                <span class="font-semibold text-surface-900 tabular-nums">
                  {{ (form.stock ?? 0).toLocaleString('id-ID') }}
                </span>
                <Button
                  type="button"
                  label="Ubah Stok"
                  icon="pi pi-sort-alt"
                  size="small"
                  severity="secondary"
                  variant="outlined"
                  @click="stockDialogOpen = true"
                />
              </div>
              <p class="text-xs text-surface-500">Setiap perubahan stok tercatat di riwayat.</p>
            </template>
            <template v-else>
              <label for="stock" class="block text-sm font-medium text-surface-700">
                Stok awal <span class="text-red-500">*</span>
              </label>
              <InputNumber
                v-model="form.stock"
                input-id="stock"
                locale="id-ID"
                :min="0"
                :max-fraction-digits="0"
                fluid
                :invalid="!!errors.stock"
                @update:model-value="clearError('stock')"
              />
              <Message v-if="errors.stock" severity="error" size="small" variant="simple">
                {{ errors.stock }}
              </Message>
            </template>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="description" class="block text-sm font-medium text-surface-700"
            >Deskripsi</label
          >
          <Textarea
            id="description"
            v-model="form.description"
            rows="5"
            auto-resize
            fluid
            :invalid="!!errors.description"
          />
          <Message v-if="errors.description" severity="error" size="small" variant="simple">
            {{ errors.description }}
          </Message>
        </div>
      </section>

      <ProductSpecsEditor
        v-model="specRows"
        v-model:errors="specErrors"
        class="animate-fade-up [animation-delay:60ms] lg:col-span-2"
      />

      <ProductVariantsEditor
        v-model="variantRows"
        v-model:errors="variantErrors"
        class="animate-fade-up [animation-delay:90ms] lg:col-span-2"
      />

      <!-- Kolom kanan: mulai dari baris pertama (di samping Informasi Produk) & ikut menempel
           saat digulir, agar tidak ada ruang kosong di samping kartu-kartu kiri. -->
      <div
        class="space-y-6 lg:sticky lg:top-20 lg:col-start-3 lg:row-start-1 lg:self-start"
        :class="isEdit ? 'lg:row-span-4' : 'lg:row-span-3'"
      >
        <!-- Status publikasi -->
        <section class="space-y-3 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
          <h2
            id="status-label"
            class="font-display text-xl font-bold uppercase tracking-wide text-surface-900"
          >
            Status Publikasi
          </h2>
          <SelectButton
            v-model="form.status"
            :options="STATUS_OPTIONS"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            aria-labelledby="status-label"
            class="w-full [&>*]:flex-1 max-sm:[&_.p-togglebutton-content]:px-1.5"
            :invalid="!!errors.status"
          />
          <p class="flex items-center gap-2 text-sm text-surface-500">
            <i class="pi pi-info-circle" />
            {{ STATUS_HINT[form.status] }}
          </p>
          <Message v-if="errors.status" severity="error" size="small" variant="simple">
            {{ errors.status }}
          </Message>
        </section>

        <!-- Gambar -->
        <section class="space-y-3 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
          <div class="flex items-baseline justify-between gap-2">
            <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
              Gambar Produk
              <span
                class="font-sans text-sm font-normal normal-case tracking-normal text-surface-400"
                >(opsional)</span
              >
            </h2>
            <span class="text-sm text-surface-400">
              {{ gallery.length }}/{{ MAX_PRODUCT_IMAGES }}
            </span>
          </div>

          <div class="aspect-[4/3] overflow-hidden rounded-lg border border-surface-200">
            <ProductImage :src="cover?.url ?? null" :alt="form.name || 'Pratinjau cover'" />
          </div>

          <ul class="grid grid-cols-3 gap-2" aria-label="Galeri gambar produk">
            <li
              v-for="(item, index) in gallery"
              :key="item.key"
              class="group relative aspect-[4/3] overflow-hidden rounded-md border bg-surface-100"
              :class="index === 0 ? 'border-amber-400 ring-2 ring-amber-400' : 'border-surface-200'"
            >
              <img
                :src="item.url"
                :alt="`Gambar ${index + 1}`"
                class="h-full w-full object-cover"
              />
              <button
                v-tooltip.top="index === 0 ? 'Cover' : 'Jadikan cover'"
                type="button"
                class="absolute bottom-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-xs transition-colors hover:bg-black/75"
                :class="index === 0 ? 'text-amber-400' : 'text-white'"
                :aria-label="
                  index === 0 ? 'Gambar ini cover' : `Jadikan gambar ${index + 1} sebagai cover`
                "
                :aria-pressed="index === 0"
                @click="setCover(index)"
              >
                <i :class="index === 0 ? 'pi pi-star-fill' : 'pi pi-star'" class="text-[11px]" />
              </button>
              <div
                class="absolute top-1 right-1 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
              >
                <button
                  v-if="'file' in item"
                  v-tooltip.top="'Crop ulang'"
                  type="button"
                  class="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
                  :aria-label="`Crop ulang gambar ${index + 1}`"
                  @click="recrop(item)"
                >
                  <i class="pi pi-expand text-[10px]" />
                </button>
                <button
                  v-tooltip.top="'Hapus'"
                  type="button"
                  class="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-red-600"
                  :aria-label="`Hapus gambar ${index + 1}`"
                  @click="removeImage(index)"
                >
                  <i class="pi pi-times text-[10px]" />
                </button>
              </div>
            </li>
            <li v-if="imageRoom > 0">
              <button
                type="button"
                class="flex aspect-[4/3] w-full flex-col items-center justify-center gap-0.5 rounded-md border border-dashed border-surface-300 text-surface-500 transition-colors hover:border-primary-500 hover:text-primary-600"
                aria-label="Tambah gambar"
                @click="fileInput?.click()"
              >
                <i class="pi pi-plus text-sm" />
                <span class="text-[10px] font-medium">Tambah</span>
              </button>
            </li>
          </ul>

          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            class="hidden"
            aria-label="Pilih gambar produk"
            @change="onFileChange"
          />
          <p class="text-xs leading-relaxed text-surface-500">
            Opsional. Tekan <i class="pi pi-star-fill text-[10px] text-amber-500" /> untuk
            menjadikan gambar sebagai cover di katalog. JPG, PNG, atau WEBP maksimal 10 MB, di-crop
            4:3 satu per satu. Maksimal {{ MAX_PRODUCT_IMAGES }} gambar.
          </p>
          <ImageCropper :file="cropSource" @crop="onCropped" @cancel="cropNext" />
          <Message v-if="errors.image" severity="error" size="small" variant="simple">
            {{ errors.image }}
          </Message>
        </section>
      </div>

      <!-- Riwayat stok (mode ubah) -->
      <section
        v-if="isEdit"
        class="space-y-3 rounded-xl border border-surface-200 bg-white p-5 sm:p-6 lg:col-span-2"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Riwayat Stok
          </h2>
          <Button
            type="button"
            label="Ubah Stok"
            icon="pi pi-sort-alt"
            size="small"
            text
            @click="stockDialogOpen = true"
          />
        </div>
        <StockHistory :product-id="productId" :version="stockHistoryVersion" />
      </section>

      <div class="flex justify-end gap-2 lg:col-span-3">
        <Button
          as="router-link"
          :to="{ name: 'admin-products' }"
          label="Batal"
          severity="secondary"
          variant="outlined"
        />
        <Button
          type="submit"
          :label="isEdit ? 'Simpan Perubahan' : 'Simpan Produk'"
          icon="pi pi-check"
          :loading="saving"
          class="btn-shine btn-neon"
        />
      </div>
    </form>

    <StockAdjustDialog
      :product="stockTarget"
      @close="stockDialogOpen = false"
      @saved="onStockSaved"
    />
  </div>
</template>
