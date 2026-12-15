<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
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
import { STATUS_HINT, STATUS_OPTIONS } from '@/lib/status'
import type { Category, ProductPayload, ProductStatus } from '@/types'

/** Batas file asli sebelum crop; hasil crop (JPEG ≤ 1200 px) jauh lebih kecil. */
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
/** Batas upload di backend. */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

type Field = 'name' | 'category_id' | 'price' | 'stock' | 'description' | 'status' | 'image'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const isEdit = computed(() => route.name === 'admin-product-edit')
const productId = computed(() => Number(route.params.id))

// ---- State ----
const categories = ref<Category[]>([])
const form = reactive({
  name: '',
  category_id: null as number | null,
  price: null as number | null,
  stock: null as number | null,
  description: '',
  status: 'draft' as ProductStatus,
})
const errors = ref<Partial<Record<Field, string>>>({})
const loading = ref(true)
const problem = ref<'not-found' | 'error' | null>(null)
const saving = ref(false)

// ---- Gambar ----
const fileInput = ref<HTMLInputElement | null>(null)
const imageFile = ref<File | null>(null)
const existingImage = ref<string | null>(null)
const removeImage = ref(false)
const newImageUrl = ref<string | null>(null)
/** File asli yang sedang di-crop (dialog terbuka bila terisi). */
const cropSource = ref<File | null>(null)
/** File asli terakhir, agar bisa di-crop ulang. */
const originalFile = ref<File | null>(null)

const previewUrl = computed(
  () => newImageUrl.value ?? (removeImage.value ? null : existingImage.value),
)

watch(imageFile, (file) => {
  if (newImageUrl.value) URL.revokeObjectURL(newImageUrl.value)
  newImageUrl.value = file ? URL.createObjectURL(file) : null
})
onBeforeUnmount(() => {
  if (newImageUrl.value) URL.revokeObjectURL(newImageUrl.value)
})

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // agar file yang sama bisa dipilih ulang
  if (!file) return
  if (!IMAGE_TYPES.includes(file.type)) {
    errors.value.image = 'Gambar harus berformat JPG, PNG, atau WEBP.'
    return
  }
  if (file.size > MAX_SOURCE_BYTES) {
    errors.value.image = 'Ukuran gambar maksimal 10 MB.'
    return
  }
  delete errors.value.image
  originalFile.value = file
  cropSource.value = file
}

function onCropped(file: File) {
  cropSource.value = null
  if (file.size > MAX_IMAGE_BYTES) {
    errors.value.image = 'Hasil crop melebihi 2 MB. Coba perkecil area atau gunakan gambar lain.'
    return
  }
  delete errors.value.image
  imageFile.value = file
  removeImage.value = false
}

function clearImage() {
  imageFile.value = null
  originalFile.value = null
  removeImage.value = true
  delete errors.value.image
}

// ---- Muat data ----
async function init() {
  loading.value = true
  problem.value = null
  errors.value = {}
  imageFile.value = null
  originalFile.value = null
  removeImage.value = false
  existingImage.value = null
  Object.assign(form, {
    name: '',
    category_id: null,
    price: null,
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
        stock: product.stock,
        description: product.description ?? '',
        status: product.status,
      })
      existingImage.value = product.image_url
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
  if (form.stock === null) e.stock = 'Stok wajib diisi.'
  else if (form.stock < 0) e.stock = 'Stok tidak boleh negatif.'
  else if (!Number.isInteger(form.stock)) e.stock = 'Stok harus berupa bilangan bulat.'
  if (errors.value.image) e.image = errors.value.image
  errors.value = e
  return Object.keys(e).length === 0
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
    stock: form.stock,
    description: form.description.trim() || null,
    status: form.status,
    image: imageFile.value,
    remove_image: removeImage.value && !imageFile.value,
  }
  try {
    if (isEdit.value) {
      await updateProduct(productId.value, payload)
      toast.add({ severity: 'success', summary: 'Produk diperbarui', life: 2500 })
    } else {
      await createProduct(payload)
      toast.add({ severity: 'success', summary: 'Produk ditambahkan', life: 2500 })
    }
    await router.push({ name: 'admin-products' })
  } catch (err) {
    // 422 → tampil per field; error lain sudah di-toast oleh interceptor.
    errors.value = getFieldErrors(err)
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

    <form v-else class="grid gap-6 lg:grid-cols-3" novalidate @submit.prevent="submit">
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
              Harga <span class="text-red-500">*</span>
            </label>
            <InputNumber
              v-model="form.price"
              input-id="price"
              mode="currency"
              currency="IDR"
              locale="id-ID"
              :max-fraction-digits="0"
              :min="0"
              fluid
              :invalid="!!errors.price"
              @update:model-value="clearError('price')"
            />
            <Message v-if="errors.price" severity="error" size="small" variant="simple">
              {{ errors.price }}
            </Message>
          </div>
          <div class="space-y-1.5">
            <label for="stock" class="block text-sm font-medium text-surface-700">
              Stok <span class="text-red-500">*</span>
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

      <div class="space-y-6">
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
            class="w-full [&>*]:flex-1"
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
          <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Gambar Produk <span class="text-sm font-normal text-surface-400">(opsional)</span>
          </h2>
          <div class="aspect-[4/3] overflow-hidden rounded-lg border border-surface-200">
            <ProductImage :src="previewUrl" :alt="form.name || 'Pratinjau gambar'" />
          </div>
          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="hidden"
            aria-label="Pilih gambar produk"
            @change="onFileChange"
          />
          <div class="flex gap-2">
            <Button
              type="button"
              :label="previewUrl ? 'Ganti gambar' : 'Pilih gambar'"
              icon="pi pi-upload"
              severity="secondary"
              variant="outlined"
              class="flex-1"
              @click="fileInput?.click()"
            />
            <Button
              v-if="imageFile && originalFile"
              v-tooltip.top="'Crop ulang'"
              type="button"
              icon="pi pi-expand"
              severity="secondary"
              variant="outlined"
              aria-label="Crop ulang gambar"
              @click="cropSource = originalFile"
            />
            <Button
              v-if="previewUrl"
              v-tooltip.top="'Hapus gambar'"
              type="button"
              icon="pi pi-trash"
              severity="danger"
              variant="outlined"
              aria-label="Hapus gambar"
              @click="clearImage"
            />
          </div>
          <p class="text-xs text-surface-500">
            JPG, PNG, atau WEBP, maksimal 10 MB. Gambar di-crop 4:3 sebelum disimpan.
          </p>
          <ImageCropper :file="cropSource" @crop="onCropped" @cancel="cropSource = null" />
          <Message v-if="errors.image" severity="error" size="small" variant="simple">
            {{ errors.image }}
          </Message>
        </section>
      </div>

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
  </div>
</template>
