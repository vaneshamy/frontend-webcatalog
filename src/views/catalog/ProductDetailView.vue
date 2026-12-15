<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { useToast } from 'primevue/usetoast'

import { getCatalogProduct, getCatalogProducts } from '@/api/catalog'
import { isNotFound } from '@/api/http'
import EmptyState from '@/components/EmptyState.vue'
import ProductCard from '@/components/ProductCard.vue'
import ProductImage from '@/components/ProductImage.vue'
import { COMPANY, LOW_STOCK_THRESHOLD, whatsappUrl } from '@/lib/company'
import { formatRupiah } from '@/lib/format'
import { buildOrderMessage } from '@/lib/orderMessage'
import { useCartStore } from '@/stores/cart'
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

/** Jumlah pesanan; direset setiap pindah produk. */
const quantity = ref(1)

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
  try {
    product.value = await getCatalogProduct(slug)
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
    buildOrderMessage([{ name: item.name, quantity: quantity.value, price: item.price }]),
  )
})

// ---- Keranjang ----
const cart = useCartStore()
const toast = useToast()
const inCart = computed(() => cart.items.find((item) => item.productId === product.value?.id))

function addToCart() {
  if (!product.value) return
  cart.add(product.value, quantity.value)
  toast.add({
    severity: 'success',
    summary: 'Masuk keranjang',
    detail: `${product.value.name} ×${inCart.value?.quantity.toLocaleString('id-ID')}`,
    life: 2500,
  })
}

const assurances = [
  { icon: 'pi pi-verified', text: `Produk resmi KENCANA, teruji sejak ${COMPANY.since}` },
  { icon: 'pi pi-shield', text: 'Mengacu standar SNI' },
  { icon: 'pi pi-whatsapp', text: `Konsultasi lewat Halo KENCANA ${COMPANY.whatsappDisplay}` },
]
</script>

<template>
  <section class="space-y-6">
    <RouterLink
      :to="{ name: 'catalog' }"
      class="group inline-flex items-center gap-2 text-sm font-medium text-surface-600 transition-colors hover:text-primary"
    >
      <i
        class="pi pi-arrow-left text-xs transition-transform duration-200 group-hover:-translate-x-1"
      />
      Kembali ke katalog
    </RouterLink>

    <div
      v-if="loading"
      class="grid gap-8 md:grid-cols-2"
      aria-busy="true"
      aria-label="Memuat produk"
    >
      <div class="aspect-[4/3] overflow-hidden rounded-2xl">
        <Skeleton width="100%" height="100%" border-radius="0" />
      </div>
      <div class="space-y-4">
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

    <article v-else class="grid gap-8 md:grid-cols-2">
      <div class="animate-scale-in space-y-3">
        <div
          class="group aspect-[4/3] overflow-hidden rounded-xl border border-surface-200 bg-white"
        >
          <div
            class="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
          >
            <ProductImage :key="shownImageUrl ?? ''" :src="shownImageUrl" :alt="product.name" />
          </div>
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
            class="aspect-[4/3] overflow-hidden rounded-md border-2 bg-white transition-colors"
            :class="
              index === activeImage
                ? 'border-primary-500'
                : 'border-transparent opacity-70 hover:opacity-100'
            "
            :aria-label="`Gambar ${index + 1} dari ${product.images.length}`"
            :aria-pressed="index === activeImage"
            @click="activeImage = index"
          >
            <ProductImage :src="image.url" :alt="''" />
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-5">
        <div class="animate-fade-up space-y-3 [animation-delay:100ms]">
          <RouterLink :to="{ name: 'catalog', query: { category: product.category.slug } }">
            <Tag :value="product.category.name" severity="secondary" />
          </RouterLink>
          <h1
            class="font-display text-4xl font-bold uppercase leading-tight text-surface-900 sm:text-5xl"
          >
            {{ product.name }}
          </h1>
          <p class="font-display text-4xl font-bold text-primary-600">
            {{ formatRupiah(product.price) }}
          </p>
        </div>

        <div
          class="flex w-fit animate-fade-up items-center gap-2 rounded-full bg-surface-100 px-3 py-1.5 text-sm [animation-delay:200ms]"
        >
          <template v-if="lowStock">
            <i class="pi pi-exclamation-circle text-amber-600" />
            <span class="font-medium text-amber-700">
              Stok terbatas, tersisa {{ product.stock.toLocaleString('id-ID') }}
            </span>
          </template>
          <template v-else-if="inStock">
            <i class="pi pi-check-circle text-green-600" />
            <span class="text-surface-700">
              Stok tersedia: <strong>{{ product.stock.toLocaleString('id-ID') }}</strong>
            </span>
          </template>
          <template v-else>
            <i class="pi pi-times-circle text-red-600" />
            <span class="font-medium text-red-600">Stok habis</span>
          </template>
        </div>

        <!-- Kotak pemesanan -->
        <div
          class="animate-fade-up rounded-xl border border-surface-200 bg-white p-5 [animation-delay:250ms]"
        >
          <template v-if="inStock">
            <div class="flex flex-wrap items-end gap-4">
              <div>
                <label for="quantity" class="mb-1.5 block text-sm font-medium text-surface-700">
                  Jumlah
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
                  input-class="w-16 text-center"
                />
              </div>
              <div class="ml-auto text-right">
                <span class="block text-xs uppercase tracking-wide text-surface-500">
                  Perkiraan total
                </span>
                <span class="font-display text-3xl font-bold text-surface-900">
                  {{ formatRupiah(estimatedTotal) }}
                </span>
              </div>
            </div>
            <div class="mt-5 grid gap-2 sm:grid-cols-2">
              <Button
                label="Tambah ke Keranjang"
                icon="pi pi-cart-plus"
                severity="secondary"
                variant="outlined"
                class="w-full"
                @click="addToCart"
              />
              <Button
                as="a"
                :href="orderUrl"
                target="_blank"
                rel="noopener"
                label="Pesan via WhatsApp"
                icon="pi pi-whatsapp"
                class="btn-shine btn-neon w-full"
              />
            </div>
            <RouterLink
              v-if="inCart"
              :to="{ name: 'cart' }"
              class="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-primary-600 hover:underline"
            >
              <i class="pi pi-shopping-cart text-xs" />
              {{ inCart.quantity.toLocaleString('id-ID') }} di keranjang · Lihat keranjang
            </RouterLink>
            <p class="mt-3 text-xs leading-relaxed text-surface-500">
              Belum termasuk ongkos kirim. Ketersediaan dan harga akhir dikonfirmasi tim KENCANA
              lewat WhatsApp.
            </p>
          </template>
          <template v-else>
            <p class="text-sm text-surface-600">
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
              class="!mt-4 w-full !rounded-full"
            />
          </template>

          <ul class="mt-5 space-y-2 border-t border-surface-100 pt-4">
            <li
              v-for="item in assurances"
              :key="item.text"
              class="flex items-center gap-2 text-sm text-surface-600"
            >
              <i :class="item.icon" class="text-primary-500" />
              {{ item.text }}
            </li>
          </ul>
        </div>

        <div class="animate-fade-up border-t border-surface-200 pt-5 [animation-delay:300ms]">
          <h2 class="mb-3 font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Deskripsi
          </h2>
          <p
            v-if="product.description"
            class="whitespace-pre-line leading-relaxed text-surface-600"
          >
            {{ product.description }}
          </p>
          <p v-else class="italic text-surface-400">Belum ada deskripsi.</p>
        </div>
      </div>
    </article>

    <section
      v-if="product && related.length > 0"
      class="space-y-5 border-t border-surface-200 pt-8"
    >
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="font-display text-3xl font-bold uppercase text-surface-900">
          Produk lain di {{ product.category.name }}
        </h2>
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
  </section>
</template>
