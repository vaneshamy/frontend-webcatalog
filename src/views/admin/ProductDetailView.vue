<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'

import { isNotFound } from '@/api/http'
import { getProduct } from '@/api/products'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import StatusTag from '@/components/admin/StatusTag.vue'
import StockAdjustDialog from '@/components/admin/StockAdjustDialog.vue'
import StockHistory from '@/components/admin/StockHistory.vue'
import { formatDateTime, formatNumber, formatRupiah } from '@/lib/format'
import { setPageTitle } from '@/lib/pageTitle'
import { STATUS_HINT } from '@/lib/status'
import { STOCK_LEVEL_LABEL, stockLevel, type StockLevel } from '@/lib/stock'
import type { Product } from '@/types'

/**
 * Detail produk untuk admin (semua status): galeri, harga & stok, deskripsi, dan riwayat stok.
 * Dibuka dengan `?ubah-stok=1` (mis. dari notifikasi stok) → dialog Ubah Stok langsung terbuka.
 */
const route = useRoute()
const router = useRouter()

const productId = computed(() => Number(route.params.id))
const product = ref<Product | null>(null)
const loading = ref(true)
const problem = ref<'not-found' | 'error' | null>(null)
const activeImage = ref(0)

const stockDialogOpen = ref(false)
/** Naik setiap stok berubah → riwayat dimuat ulang ke halaman pertama. */
const stockHistoryVersion = ref(0)

async function load() {
  loading.value = true
  problem.value = null
  activeImage.value = 0
  try {
    product.value = await getProduct(productId.value)
    setPageTitle(product.value.name)
    stockDialogOpen.value = route.query['ubah-stok'] === '1'
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.fullPath,
  () => {
    if (route.name === 'admin-product-detail') load()
  },
  { immediate: true },
)

const shownImage = computed(() => product.value?.images[activeImage.value]?.url ?? null)

const variantModels = computed(
  () => product.value?.variants?.filter((variant) => variant.type === 'model') ?? [],
)
const variantColors = computed(
  () => product.value?.variants?.filter((variant) => variant.type === 'color') ?? [],
)

/** Posisi foto model di galeri; -1 bila tanpa foto. */
function variantImageIndex(imageId: number | null): number {
  if (imageId === null || !product.value) return -1
  return product.value.images.findIndex((image) => image.id === imageId)
}

const STOCK_LEVEL_CLASS: Record<StockLevel, string> = {
  out: 'bg-red-50 text-red-700',
  low: 'bg-amber-50 text-amber-700',
  ok: 'bg-green-50 text-green-700',
}
const stockState = computed(() => {
  const level = stockLevel(product.value?.stock ?? 0)
  return { label: STOCK_LEVEL_LABEL[level], class: STOCK_LEVEL_CLASS[level] }
})

const catalogUrl = computed(() =>
  product.value
    ? router.resolve({ name: 'product-detail', params: { slug: product.value.slug } }).href
    : '',
)

function onStockSaved(updated: Product) {
  product.value = updated
  stockDialogOpen.value = false
  stockHistoryVersion.value++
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

    <div v-if="loading && !product" class="grid gap-6 lg:grid-cols-5" aria-busy="true">
      <Skeleton class="lg:col-span-2" height="22rem" border-radius="0.75rem" />
      <Skeleton class="lg:col-span-3" height="22rem" border-radius="0.75rem" />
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
      v-else-if="problem === 'error' || !product"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat produk"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="load" />
    </EmptyState>

    <template v-else>
      <!-- Judul + aksi -->
      <div class="flex animate-fade-up flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <StatusTag :status="product.status" />
            <span class="text-sm text-surface-500">{{ STATUS_HINT[product.status] }}</span>
          </div>
          <h2 class="mt-2 text-2xl font-semibold break-words text-surface-900">
            {{ product.name }}
          </h2>
          <p class="text-sm text-surface-500">{{ product.category.name }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="product.status === 'published'"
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
            label="Ubah Stok"
            icon="pi pi-sort-alt"
            severity="secondary"
            variant="outlined"
            @click="stockDialogOpen = true"
          />
          <Button
            as="router-link"
            :to="{ name: 'admin-product-edit', params: { id: product.id } }"
            label="Ubah Produk"
            icon="pi pi-pencil"
            class="btn-shine btn-neon"
          />
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-5">
        <!-- Galeri -->
        <section class="animate-fade-up space-y-3 lg:col-span-2">
          <div class="aspect-[4/3] overflow-hidden rounded-xl border border-surface-200 bg-white">
            <ProductImage :key="shownImage ?? ''" :src="shownImage" :alt="product.name" />
          </div>
          <div
            v-if="product.images.length > 1"
            class="grid grid-cols-5 gap-2"
            role="group"
            aria-label="Pilih gambar produk"
          >
            <button
              v-for="(image, index) in product.images"
              :key="image.id"
              type="button"
              class="relative aspect-[4/3] overflow-hidden rounded-md border-2 bg-white transition-colors"
              :class="
                index === activeImage
                  ? 'border-primary-500'
                  : 'border-transparent opacity-70 hover:opacity-100'
              "
              :aria-label="`Gambar ${index + 1} dari ${product.images.length}${index === 0 ? ' (cover)' : ''}`"
              :aria-pressed="index === activeImage"
              @click="activeImage = index"
            >
              <ProductImage :src="image.url" alt="" />
              <i
                v-if="index === 0"
                class="pi pi-star-fill absolute bottom-1 left-1 text-[10px] text-amber-400 drop-shadow"
              />
            </button>
          </div>
        </section>

        <!-- Ringkasan -->
        <div class="animate-fade-up space-y-6 [animation-delay:80ms] lg:col-span-3">
          <dl class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div class="rounded-lg border border-surface-200 bg-white p-4">
              <dt class="text-xs text-surface-500">Harga</dt>
              <dd class="mt-1 font-display text-2xl font-bold text-surface-900">
                {{ formatRupiah(product.price) }}
                <span class="font-sans text-xs font-normal text-surface-500">
                  / {{ product.unit }}
                </span>
              </dd>
            </div>
            <div class="rounded-lg border border-surface-200 bg-white p-4">
              <dt class="text-xs text-surface-500">Stok</dt>
              <dd class="mt-1 flex flex-wrap items-baseline gap-2">
                <span class="font-display text-2xl font-bold text-surface-900 tabular-nums">
                  {{ formatNumber(product.stock) }}
                  <span class="font-sans text-xs font-normal text-surface-500">
                    {{ product.unit }}
                  </span>
                </span>
                <span
                  class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="stockState.class"
                >
                  {{ stockState.label }}
                </span>
              </dd>
            </div>
            <div class="col-span-2 rounded-lg border border-surface-200 bg-white p-4 sm:col-span-1">
              <dt class="text-xs text-surface-500">Nilai stok</dt>
              <dd class="mt-1 font-display text-2xl font-bold text-surface-900">
                {{ formatRupiah(product.price * product.stock) }}
              </dd>
            </div>
          </dl>

          <section class="rounded-xl border border-surface-200 bg-white p-5">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-surface-900">Spesifikasi</h3>
              <RouterLink
                :to="{ name: 'admin-product-edit', params: { id: product.id } }"
                class="text-sm font-medium text-primary-600 hover:underline"
              >
                Ubah
              </RouterLink>
            </div>
            <dl v-if="product.specs?.length" class="mt-2 divide-y divide-surface-100 text-sm">
              <div
                v-for="spec in product.specs"
                :key="spec.label"
                class="flex items-baseline justify-between gap-4 py-2"
              >
                <dt class="flex items-center gap-2 text-surface-500">
                  {{ spec.label }}
                  <span
                    v-if="spec.is_key"
                    class="rounded bg-primary-50 px-1.5 text-[10px] font-semibold text-primary-700"
                  >
                    Kunci
                  </span>
                </dt>
                <dd class="text-right font-medium break-words text-surface-900">
                  {{ spec.value }}
                </dd>
              </div>
            </dl>
            <p v-else class="mt-2 text-sm text-surface-400">
              Belum ada spesifikasi. Bagian spesifikasi baru tampil di katalog setelah diisi.
            </p>
          </section>

          <section class="rounded-xl border border-surface-200 bg-white p-5">
            <h3 class="text-sm font-semibold text-surface-900">Varian</h3>
            <div v-if="product.variants?.length" class="mt-3 space-y-3 text-sm">
              <div v-if="variantModels.length > 0" class="flex flex-wrap items-center gap-2">
                <span class="w-14 text-surface-500">Model</span>
                <button
                  v-for="variant in variantModels"
                  :key="variant.name"
                  type="button"
                  class="inline-flex items-center gap-2 rounded-md border border-surface-200 py-1 pr-2.5 pl-1 font-medium text-surface-800 transition-colors hover:border-primary-400 disabled:cursor-default disabled:pl-2.5 disabled:hover:border-surface-200"
                  :disabled="variantImageIndex(variant.image_id) < 0"
                  :title="variantImageIndex(variant.image_id) >= 0 ? 'Lihat fotonya' : undefined"
                  @click="activeImage = variantImageIndex(variant.image_id)"
                >
                  <img
                    v-if="variantImageIndex(variant.image_id) >= 0"
                    :src="product.images[variantImageIndex(variant.image_id)]?.url"
                    alt=""
                    class="size-7 rounded object-cover"
                  />
                  {{ variant.name }}
                </button>
              </div>
              <div v-if="variantColors.length > 0" class="flex flex-wrap items-center gap-2">
                <span class="w-14 text-surface-500">Warna</span>
                <span
                  v-for="variant in variantColors"
                  :key="variant.name"
                  class="inline-flex items-center gap-1.5 rounded-md border border-surface-200 px-2.5 py-1 font-medium text-surface-800"
                >
                  <span
                    class="size-3.5 rounded-full ring-1 ring-black/10"
                    :style="{ backgroundColor: variant.color_hex ?? undefined }"
                  />
                  {{ variant.name }}
                </span>
              </div>
            </div>
            <p v-else class="mt-2 text-sm text-surface-400">
              Belum ada varian. Tambahkan model atau warna lewat Ubah bila produk punya pilihan.
            </p>
          </section>

          <section class="rounded-xl border border-surface-200 bg-white p-5">
            <h3 class="text-sm font-semibold text-surface-900">Deskripsi</h3>
            <p
              v-if="product.description"
              class="mt-2 whitespace-pre-line break-words text-surface-700"
            >
              {{ product.description }}
            </p>
            <p v-else class="mt-2 text-sm text-surface-400">Belum ada deskripsi.</p>
            <dl
              class="mt-4 grid gap-x-6 gap-y-2 border-t border-surface-100 pt-4 text-sm sm:grid-cols-2"
            >
              <div>
                <dt class="text-surface-500">Ditambahkan</dt>
                <dd class="text-surface-800">{{ formatDateTime(product.created_at) }}</dd>
              </div>
              <div>
                <dt class="text-surface-500">Terakhir diperbarui</dt>
                <dd class="text-surface-800">{{ formatDateTime(product.updated_at) }}</dd>
              </div>
              <div>
                <dt class="text-surface-500">Jumlah foto</dt>
                <dd class="text-surface-800">{{ product.images.length }}</dd>
              </div>
              <div>
                <dt class="text-surface-500">Slug</dt>
                <dd class="break-all text-surface-800">{{ product.slug }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <!-- Riwayat stok -->
      <section
        class="animate-fade-up space-y-3 rounded-xl border border-surface-200 bg-white p-5 [animation-delay:160ms] sm:p-6"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Riwayat Stok
          </h2>
          <Button
            label="Ubah Stok"
            icon="pi pi-sort-alt"
            size="small"
            text
            @click="stockDialogOpen = true"
          />
        </div>
        <StockHistory :product-id="product.id" :version="stockHistoryVersion" />
      </section>
    </template>

    <StockAdjustDialog
      :product="stockDialogOpen ? product : null"
      @close="stockDialogOpen = false"
      @saved="onStockSaved"
    />
  </div>
</template>
