<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'

import { getCatalogProduct, getCatalogProducts } from '@/api/catalog'
import { isNotFound } from '@/api/http'
import CategoryHighlights from '@/components/CategoryHighlights.vue'
import EmptyState from '@/components/EmptyState.vue'
import ProductCard from '@/components/ProductCard.vue'
import ProductImage from '@/components/ProductImage.vue'
import { COMPANY, LOW_STOCK_THRESHOLD, whatsappUrl } from '@/lib/company'
import { formatRupiah } from '@/lib/format'
import { buildOrderMessage, formatQuantity } from '@/lib/orderMessage'
import { describeVariantChoice } from '@/lib/productVariants'
import { cartLineKey, useCartStore } from '@/stores/cart'
import { useUiStore } from '@/stores/ui'
import type { Product } from '@/types'

const route = useRoute()

const product = ref<Product | null>(null)
/** Indeks gambar yang tampil besar di galeri (0 = cover). */
const activeImage = ref(0)
const shownImageUrl = computed(
  () => product.value?.images[activeImage.value]?.url ?? product.value?.image_url ?? null,
)
const loading = ref(true)
/** 'not-found' = produk tidak ada / belum published; 'error' = gagal memuat. */
const problem = ref<'not-found' | 'error' | null>(null)

/** Deskripsi tampil sekali di atas; yang panjang dipotong dan bisa dibuka di tempat. */
const descriptionExpanded = ref(false)
const longDescription = computed(() => {
  const text = product.value?.description ?? ''
  return text.length > 320 || text.split('\n').length > 4
})

/** Jumlah pesanan; direset setiap pindah produk. */
const quantity = ref(1)

// ---- Varian (pilihan pembeli; stok & harga tetap per produk) ----
const models = computed(() => product.value?.variants?.filter((v) => v.type === 'model') ?? [])
const colors = computed(() => product.value?.variants?.filter((v) => v.type === 'color') ?? [])
const selectedModel = ref<string | null>(null)
const selectedColor = ref<string | null>(null)
const variantChoice = computed(() =>
  describeVariantChoice({ model: selectedModel.value, color: selectedColor.value }),
)

function imageIndexOf(imageId: number | null): number {
  if (imageId === null) return -1
  return product.value?.images.findIndex((image) => image.id === imageId) ?? -1
}

/** Geser galeri (tombol panah); berputar di ujung. */
function stepImage(delta: -1 | 1) {
  const count = product.value?.images.length ?? 0
  if (count > 1) activeImage.value = (activeImage.value + delta + count) % count
}

/** Model yang punya foto langsung ditampilkan di galeri. */
function showModelImage() {
  const model = models.value.find((v) => v.name === selectedModel.value)
  const index = imageIndexOf(model?.image_id ?? null)
  if (index >= 0) activeImage.value = index
}

function selectModel(name: string) {
  selectedModel.value = name
  showModelImage()
}

/** Sebaliknya, memilih foto milik suatu model di galeri ikut memilih model itu. */
watch(activeImage, (index) => {
  const imageId = product.value?.images[index]?.id
  const model = models.value.find((v) => v.image_id !== null && v.image_id === imageId)
  if (model) selectedModel.value = model.name
})

const RELATED_COUNT = 4
const related = ref<Product[]>([])

/** Produk lain dari kategori yang sama; opsional, jadi gagal pun halaman tetap tampil. */
async function loadRelated(current: Product) {
  try {
    const result = await getCatalogProducts({ category: current.category.slug })
    if (product.value?.id !== current.id) return
    related.value = result.data.filter((p) => p.id !== current.id).slice(0, RELATED_COUNT)
  } catch {
    related.value = []
  }
}

async function load(slug: string) {
  loading.value = true
  problem.value = null
  product.value = null
  activeImage.value = 0
  related.value = []
  quantity.value = 1
  descriptionExpanded.value = false
  try {
    product.value = await getCatalogProduct(slug)
    selectedModel.value = models.value[0]?.name ?? null
    selectedColor.value = colors.value[0]?.name ?? null
    showModelImage()
    document.title = `${product.value.name} · ${import.meta.env.VITE_APP_NAME}`
    loadRelated(product.value)
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.params.slug,
  (slug) => {
    if (typeof slug === 'string') load(slug)
  },
  { immediate: true },
)

function retry() {
  load(String(route.params.slug))
}

// ---- Pemesanan lewat WhatsApp ----
const inStock = computed(() => (product.value?.stock ?? 0) > 0)
const lowStock = computed(() => inStock.value && product.value!.stock <= LOW_STOCK_THRESHOLD)
const estimatedTotal = computed(() => (product.value?.price ?? 0) * quantity.value)

const orderUrl = computed(() => {
  const item = product.value
  if (!item) return whatsappUrl()
  const link = window.location.href
  if (!inStock.value) {
    return whatsappUrl(
      `Halo KENCANA, saya tertarik dengan produk "${item.name}" yang stoknya sedang habis. Kapan tersedia lagi?\n${link}`,
    )
  }
  // Format sama dengan keranjang agar admin bisa menempelkannya di form Catat Pesanan.
  return whatsappUrl(
    buildOrderMessage([
      {
        name: item.name,
        quantity: quantity.value,
        price: item.price,
        unit: item.unit,
        variant: variantChoice.value,
      },
    ]),
  )
})

// ---- Keranjang ----
const cart = useCartStore()
const toast = useToast()
/** Total produk ini di keranjang, dijumlah dari semua pilihan varian. */
const inCartQuantity = computed(() =>
  cart.items
    .filter((item) => item.productId === product.value?.id)
    .reduce((sum, item) => sum + item.quantity, 0),
)

function addToCart() {
  if (!product.value) return
  const variant = variantChoice.value
  cart.add(product.value, quantity.value, variant)
  const key = cartLineKey({ productId: product.value.id, variant })
  const line = cart.items.find((item) => cartLineKey(item) === key)
  toast.add({
    severity: 'success',
    summary: 'Masuk keranjang',
    detail: `${product.value.name}${variant ? ` (${variant})` : ''} ×${line?.quantity.toLocaleString('id-ID')}`,
    life: 2500,
  })
}

// ---- Spesifikasi ----
const specs = computed(() => product.value?.specs ?? [])
const keySpecs = computed(() => specs.value.filter((spec) => spec.is_key))
/** Nilai kunci yang lebih panjang (mis. "Potong sesuai pesanan") dikecilkan agar tetap satu baris. */
const LONG_KEY_SPEC = 12
const otherSpecs = computed(() => specs.value.filter((spec) => !spec.is_key))
/** Kolom grid angka besar di layar lebar mengikuti jumlah spesifikasi kunci (maks. 4). */
const KEY_SPEC_COLUMNS = [
  '',
  'lg:grid-cols-1',
  'lg:grid-cols-2',
  'lg:grid-cols-3',
  'lg:grid-cols-4',
]

/** Keunggulan diatur per kategori, berlaku untuk semua produknya. */
const highlights = computed(() => product.value?.category.highlights ?? [])

// ---- Bar beli (mobile): muncul setelah kotak beli terlewati ----
const orderBox = ref<HTMLElement | null>(null)
const orderBoxPassed = ref(false)
const footerInView = ref(false)
const isMobile = ref(false)

watch(orderBox, (el, _old, onCleanup) => {
  orderBoxPassed.value = false
  if (!el) return
  // Margin atas = tinggi header sticky, agar kotak yang tertutup header dianggap sudah lewat.
  const observer = new IntersectionObserver(
    ([entry]) => {
      orderBoxPassed.value = !entry!.isIntersecting && entry!.boundingClientRect.top < 0
    },
    { rootMargin: '-64px 0px 0px 0px' },
  )
  observer.observe(el)
  onCleanup(() => observer.disconnect())
})

const mobileQuery = window.matchMedia('(max-width: 767px)')
const syncMobile = () => (isMobile.value = mobileQuery.matches)
let footerObserver: IntersectionObserver | null = null

onMounted(() => {
  syncMobile()
  mobileQuery.addEventListener('change', syncMobile)
  // Bar bawah disembunyikan saat footer terlihat agar tidak menutupi isinya.
  const footer = document.querySelector('footer')
  if (footer) {
    footerObserver = new IntersectionObserver(([entry]) => {
      footerInView.value = entry!.isIntersecting
    })
    footerObserver.observe(footer)
  }
})

/** Bar beli di bawah layar khusus mobile. */
const mobileBuyBar = computed(
  () => !!product.value && isMobile.value && orderBoxPassed.value && !footerInView.value,
)
const ui = useUiStore()
watch(mobileBuyBar, (shown) => (ui.buyBarActive = shown))

onUnmounted(() => {
  mobileQuery.removeEventListener('change', syncMobile)
  footerObserver?.disconnect()
  ui.buyBarActive = false
})

const assurances = [
  { icon: 'pi pi-verified', title: 'Produk resmi', text: `Teruji sejak ${COMPANY.since}` },
  { icon: 'pi pi-shield', title: 'Standar SNI', text: 'Mutu terukur' },
  { icon: 'pi pi-whatsapp', title: 'Konsultasi', text: COMPANY.whatsappDisplay },
]
</script>

<template>
  <section class="space-y-6">
    <nav aria-label="Breadcrumb" class="text-sm">
      <ol class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-surface-500">
        <li>
          <RouterLink :to="{ name: 'catalog' }" class="transition-colors hover:text-primary">
            Katalog
          </RouterLink>
        </li>
        <template v-if="product">
          <li class="flex items-center gap-2">
            <i class="pi pi-angle-right text-xs text-surface-400" aria-hidden="true" />
            <RouterLink
              :to="{ name: 'catalog', query: { category: product.category.slug } }"
              class="transition-colors hover:text-primary"
            >
              {{ product.category.name }}
            </RouterLink>
          </li>
          <li class="flex min-w-0 items-center gap-2">
            <i class="pi pi-angle-right text-xs text-surface-400" aria-hidden="true" />
            <span aria-current="page" class="max-w-64 truncate font-medium text-surface-900">
              {{ product.name }}
            </span>
          </li>
        </template>
      </ol>
    </nav>

    <div
      v-if="loading"
      class="grid gap-10 lg:grid-cols-12 lg:gap-14"
      aria-busy="true"
      aria-label="Memuat produk"
    >
      <div class="aspect-[4/3] overflow-hidden rounded-2xl lg:col-span-7">
        <Skeleton width="100%" height="100%" border-radius="0" />
      </div>
      <div class="space-y-4 lg:col-span-5">
        <Skeleton width="30%" height="1.5rem" />
        <Skeleton width="80%" height="2.25rem" />
        <Skeleton width="40%" height="2rem" />
        <Skeleton height="6rem" />
      </div>
    </div>

    <EmptyState
      v-else-if="problem === 'not-found'"
      icon="pi pi-search"
      title="Produk tidak ditemukan"
      description="Produk ini tidak tersedia atau sudah tidak ditampilkan di katalog."
    >
      <Button
        as="router-link"
        :to="{ name: 'catalog' }"
        label="Lihat katalog"
        icon="pi pi-th-large"
      />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'error' || !product"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat produk"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="retry" />
    </EmptyState>

    <article v-else class="grid gap-10 lg:grid-cols-12 lg:gap-14">
      <!-- Galeri -->
      <div class="animate-scale-in lg:col-span-7">
        <div
          class="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-surface-200 bg-white"
        >
          <ProductImage :key="shownImageUrl ?? ''" :src="shownImageUrl" :alt="product.name" />
          <template v-if="product.images.length > 1">
            <button
              type="button"
              class="absolute top-1/2 left-4 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-surface-800 shadow-sm ring-1 ring-black/5 transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
              aria-label="Gambar sebelumnya"
              @click="stepImage(-1)"
            >
              <i class="pi pi-chevron-left text-sm" />
            </button>
            <button
              type="button"
              class="absolute top-1/2 right-4 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-surface-800 shadow-sm ring-1 ring-black/5 transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
              aria-label="Gambar berikutnya"
              @click="stepImage(1)"
            >
              <i class="pi pi-chevron-right text-sm" />
            </button>
            <span
              class="absolute right-4 bottom-4 rounded-full bg-surface-900/75 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm"
              aria-live="polite"
            >
              {{ activeImage + 1 }} / {{ product.images.length }}
            </span>
          </template>
        </div>
        <div
          v-if="product.images.length > 1"
          class="-mx-1 mt-3 flex gap-3 overflow-x-auto p-1"
          role="group"
          aria-label="Pilih gambar produk"
        >
          <button
            v-for="(image, index) in product.images"
            :key="image.id"
            type="button"
            class="aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-white ring-offset-2 ring-offset-surface-50 transition sm:w-28"
            :class="
              index === activeImage
                ? 'ring-2 ring-surface-900'
                : 'opacity-60 ring-1 ring-surface-200 hover:opacity-100'
            "
            :aria-label="`Gambar ${index + 1} dari ${product.images.length}`"
            :aria-pressed="index === activeImage"
            @click="activeImage = index"
          >
            <ProductImage :src="image.url" :alt="''" />
          </button>
        </div>
      </div>

      <!-- Info & pemesanan: menempel saat galeri di-scroll (desktop) -->
      <div class="lg:col-span-5">
        <div class="animate-fade-up space-y-7 [animation-delay:100ms] lg:sticky lg:top-24">
          <header class="space-y-4">
            <RouterLink
              :to="{ name: 'catalog', query: { category: product.category.slug } }"
              class="inline-block text-xs font-semibold uppercase tracking-[0.25em] text-primary-600 transition-colors hover:text-primary-700"
            >
              {{ product.category.name }}
            </RouterLink>
            <h1
              class="font-display text-4xl font-bold uppercase leading-[1.05] tracking-tight text-surface-900 sm:text-5xl"
            >
              {{ product.name }}
            </h1>
            <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <p class="flex items-baseline gap-2">
                <span class="font-display text-4xl font-bold text-surface-900">
                  {{ formatRupiah(product.price) }}
                </span>
                <span class="text-sm text-surface-500">/ {{ product.unit }}</span>
              </p>
              <p class="flex items-center gap-2 text-sm">
                <span
                  class="size-2 rounded-full"
                  :class="lowStock ? 'bg-amber-500' : inStock ? 'bg-green-500' : 'bg-red-500'"
                  aria-hidden="true"
                />
                <span v-if="lowStock" class="font-medium text-amber-700">
                  Stok terbatas · tersisa {{ formatQuantity(product.stock, product.unit) }}
                </span>
                <span v-else-if="inStock" class="text-surface-600">
                  Tersedia · {{ formatQuantity(product.stock, product.unit) }}
                </span>
                <span v-else class="font-medium text-red-600">Stok habis</span>
              </p>
            </div>
          </header>

          <div v-if="product.description" class="border-t border-surface-200 pt-6">
            <p
              id="product-description"
              class="whitespace-pre-line leading-7 text-surface-600"
              :class="{ 'line-clamp-4': longDescription && !descriptionExpanded }"
            >
              {{ product.description }}
            </p>
            <button
              v-if="longDescription"
              type="button"
              class="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-surface-900 underline-offset-4 hover:underline"
              aria-controls="product-description"
              :aria-expanded="descriptionExpanded"
              @click="descriptionExpanded = !descriptionExpanded"
            >
              {{ descriptionExpanded ? 'Tampilkan lebih sedikit' : 'Baca selengkapnya' }}
              <i
                class="pi pi-chevron-down text-xs transition-transform"
                :class="{ 'rotate-180': descriptionExpanded }"
              />
            </button>
          </div>

          <!-- Pemesanan -->
          <div ref="orderBox" class="space-y-6 border-t border-surface-200 pt-6">
            <template v-if="inStock">
              <div v-if="models.length > 0">
                <p id="model-label" class="mb-3 text-sm text-surface-500">
                  Model
                  <span class="ml-1 font-semibold text-surface-900">{{ selectedModel }}</span>
                </p>
                <div role="radiogroup" aria-labelledby="model-label" class="flex flex-wrap gap-2">
                  <button
                    v-for="model in models"
                    :key="model.name"
                    type="button"
                    role="radio"
                    :aria-checked="selectedModel === model.name"
                    class="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-white py-1 pr-3.5 text-sm font-medium transition-colors"
                    :class="[
                      imageIndexOf(model.image_id) >= 0 ? 'pl-1' : 'pl-3.5',
                      selectedModel === model.name
                        ? 'border-surface-900 text-surface-900 ring-1 ring-surface-900'
                        : 'border-surface-200 text-surface-600 hover:border-surface-400',
                    ]"
                    @click="selectModel(model.name)"
                  >
                    <img
                      v-if="imageIndexOf(model.image_id) >= 0"
                      :src="product.images[imageIndexOf(model.image_id)]?.url"
                      alt=""
                      class="size-9 rounded-md object-cover"
                    />
                    {{ model.name }}
                  </button>
                </div>
              </div>
              <div v-if="colors.length > 0">
                <p id="color-label" class="mb-3 text-sm text-surface-500">
                  Warna
                  <span class="ml-1 font-semibold text-surface-900">{{ selectedColor }}</span>
                </p>
                <div role="radiogroup" aria-labelledby="color-label" class="flex flex-wrap gap-3">
                  <button
                    v-for="color in colors"
                    :key="color.name"
                    v-tooltip.top="color.name"
                    type="button"
                    role="radio"
                    :aria-checked="selectedColor === color.name"
                    :aria-label="color.name"
                    class="size-9 rounded-full ring-offset-2 ring-offset-surface-50 transition-shadow"
                    :class="
                      selectedColor === color.name
                        ? 'ring-2 ring-surface-900'
                        : 'ring-1 ring-black/15 hover:ring-2 hover:ring-surface-400'
                    "
                    :style="{ backgroundColor: color.color_hex ?? undefined }"
                    @click="selectedColor = color.name"
                  />
                </div>
              </div>

              <div class="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <label for="quantity" class="mb-3 block text-sm text-surface-500">
                    Jumlah <span class="text-surface-400">({{ product.unit }})</span>
                  </label>
                  <InputNumber
                    v-model="quantity"
                    input-id="quantity"
                    :min="1"
                    :max="product.stock"
                    :allow-empty="false"
                    show-buttons
                    button-layout="horizontal"
                    increment-button-icon="pi pi-plus"
                    decrement-button-icon="pi pi-minus"
                    input-class="w-14 text-center"
                  />
                </div>
                <div class="text-right">
                  <span class="block text-sm text-surface-500">Perkiraan total</span>
                  <span class="font-display text-3xl font-bold text-surface-900">
                    {{ formatRupiah(estimatedTotal) }}
                  </span>
                </div>
              </div>

              <div class="space-y-3">
                <Button
                  as="a"
                  :href="orderUrl"
                  target="_blank"
                  rel="noopener"
                  label="Pesan via WhatsApp"
                  icon="pi pi-whatsapp"
                  size="large"
                  class="btn-shine btn-neon w-full"
                />
                <Button
                  label="Tambah ke Keranjang"
                  icon="pi pi-cart-plus"
                  severity="secondary"
                  variant="outlined"
                  size="large"
                  class="w-full"
                  @click="addToCart"
                />
                <RouterLink
                  v-if="inCartQuantity > 0"
                  :to="{ name: 'cart' }"
                  class="flex items-center justify-center gap-2 pt-1 text-sm font-medium text-surface-700 underline-offset-4 hover:underline"
                >
                  <i class="pi pi-shopping-cart text-xs" />
                  {{ inCartQuantity.toLocaleString('id-ID') }} di keranjang · Lihat keranjang
                </RouterLink>
              </div>
              <p class="text-xs leading-relaxed text-surface-500">
                Harga belum termasuk ongkos kirim. Ketersediaan dan harga akhir dikonfirmasi tim
                KENCANA lewat WhatsApp.
              </p>
            </template>
            <template v-else>
              <p class="text-sm leading-relaxed text-surface-600">
                Stok produk ini sedang habis. Tanyakan kapan produk tersedia kembali.
              </p>
              <Button
                as="a"
                :href="orderUrl"
                target="_blank"
                rel="noopener"
                label="Tanyakan Ketersediaan"
                icon="pi pi-whatsapp"
                severity="secondary"
                variant="outlined"
                size="large"
                class="w-full"
              />
            </template>
          </div>

          <!-- Jaminan -->
          <ul class="grid grid-cols-3 gap-3 border-t border-surface-200 pt-6">
            <li
              v-for="item in assurances"
              :key="item.title"
              class="flex flex-col items-center gap-2 text-center"
            >
              <span
                class="flex size-10 items-center justify-center rounded-full bg-white text-primary-600 ring-1 ring-surface-200"
              >
                <i :class="item.icon" />
              </span>
              <span class="text-xs leading-snug text-surface-600">
                <strong class="block font-semibold text-surface-900">{{ item.title }}</strong>
                {{ item.text }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </article>

    <!-- Bagian bawah: spesifikasi, keunggulan, produk serupa -->
    <div v-if="product && !loading" class="space-y-16 pt-6 sm:space-y-20">
      <section v-if="specs.length > 0" id="spesifikasi" class="space-y-6">
        <header>
          <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary-600">
            Detail teknis
          </p>
          <h2
            class="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-surface-900 sm:text-4xl"
          >
            Spesifikasi
          </h2>
        </header>
        <div class="overflow-hidden rounded-2xl border border-surface-200 bg-white">
          <!-- Spesifikasi kunci: angka besar; garis pemisah dari gap-px di atas latar abu -->
          <dl
            v-if="keySpecs.length > 0"
            class="grid gap-px bg-surface-100"
            :class="[
              keySpecs.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
              KEY_SPEC_COLUMNS[keySpecs.length],
              { 'border-b border-surface-200': otherSpecs.length > 0 },
            ]"
          >
            <div
              v-for="(spec, index) in keySpecs"
              :key="spec.label"
              class="flex flex-col gap-3 bg-white px-5 py-8 sm:px-8"
              :class="{
                'col-span-2 lg:col-span-1':
                  keySpecs.length > 1 && index === keySpecs.length - 1 && index % 2 === 0,
              }"
            >
              <dt
                class="border-l-2 border-primary-500 pl-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-surface-500"
              >
                {{ spec.label }}
              </dt>
              <dd
                class="font-display font-bold leading-tight break-words text-surface-900"
                :class="
                  spec.value.length > LONG_KEY_SPEC
                    ? 'text-2xl sm:text-[1.75rem]'
                    : 'text-3xl sm:text-4xl'
                "
              >
                {{ spec.value }}
              </dd>
            </div>
          </dl>
          <!-- Spesifikasi lain (yang kunci sudah tampil di atas); dua kolom di layar lebar -->
          <dl
            v-if="otherSpecs.length > 0"
            class="grid px-5 py-2 sm:px-8 md:grid-cols-2 md:gap-x-12"
          >
            <div
              v-for="spec in otherSpecs"
              :key="spec.label"
              class="flex items-baseline justify-between gap-6 border-t border-surface-100 py-3.5 first:border-t-0 md:nth-2:border-t-0"
            >
              <dt class="shrink-0 text-sm text-surface-500">{{ spec.label }}</dt>
              <dd class="text-right font-medium break-words text-surface-900">{{ spec.value }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section v-if="highlights.length > 0" id="keunggulan" class="space-y-6">
        <header>
          <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary-600">
            Mengapa {{ product.category.name }}
          </p>
          <h2
            class="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-surface-900 sm:text-4xl"
          >
            Keunggulan
          </h2>
          <p class="mt-2 text-sm text-surface-500">
            Berlaku untuk semua produk {{ product.category.name }}.
          </p>
        </header>
        <CategoryHighlights :highlights="highlights" />
      </section>

      <section v-if="related.length > 0" id="produk-serupa" class="space-y-6">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <header>
            <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary-600">
              Lengkapi kebutuhan
            </p>
            <h2
              class="mt-2 font-display text-3xl font-bold uppercase tracking-tight text-surface-900 sm:text-4xl"
            >
              Produk lain di {{ product.category.name }}
            </h2>
          </header>
          <RouterLink
            :to="{ name: 'catalog', query: { category: product.category.slug } }"
            class="text-sm font-semibold text-surface-600 transition-colors hover:text-primary-500"
          >
            Lihat semua <i class="pi pi-arrow-right ml-1 text-xs" />
          </RouterLink>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard
            v-for="(item, index) in related"
            :key="item.id"
            :product="item"
            class="stagger animate-fade-up"
            :style="{ '--i': index }"
          />
        </div>
      </section>
    </div>

    <!-- Bar beli di bawah layar (mobile) setelah kotak beli ter-scroll lewat -->
    <Teleport to="body">
      <div
        v-if="product"
        class="fixed inset-x-0 bottom-0 z-30 border-t border-surface-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur-md transition-transform duration-300 ease-out md:hidden"
        :class="mobileBuyBar ? 'translate-y-0' : 'translate-y-full'"
        :inert="!mobileBuyBar || undefined"
      >
        <div class="flex items-center gap-3">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs text-surface-500">
              {{ variantChoice && inStock ? variantChoice : product.name }}
            </p>
            <p class="font-display text-xl font-bold leading-tight text-surface-900">
              {{ formatRupiah(product.price) }}
              <span class="font-sans text-xs font-normal text-surface-500">
                / {{ product.unit }}
              </span>
            </p>
          </div>
          <Button
            v-if="inStock"
            icon="pi pi-cart-plus"
            severity="secondary"
            variant="outlined"
            aria-label="Tambah ke keranjang"
            @click="addToCart"
          />
          <Button
            as="a"
            :href="orderUrl"
            target="_blank"
            rel="noopener"
            :label="inStock ? 'Pesan' : 'Tanya Stok'"
            icon="pi pi-whatsapp"
            class="btn-shine btn-neon"
          />
        </div>
      </div>
    </Teleport>
  </section>
</template>
