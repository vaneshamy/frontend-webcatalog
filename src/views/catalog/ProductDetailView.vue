<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'

import { getCatalogProduct } from '@/api/catalog'
import { isNotFound } from '@/api/http'
import EmptyState from '@/components/EmptyState.vue'
import ProductImage from '@/components/ProductImage.vue'
import { formatRupiah } from '@/lib/format'
import type { Product } from '@/types'

const route = useRoute()

const product = ref<Product | null>(null)
const loading = ref(true)
/** 'not-found' = produk tidak ada / belum published; 'error' = gagal memuat. */
const problem = ref<'not-found' | 'error' | null>(null)

async function load(slug: string) {
  loading.value = true
  problem.value = null
  product.value = null
  try {
    product.value = await getCatalogProduct(slug)
    document.title = `${product.value.name} · ${import.meta.env.VITE_APP_NAME}`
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
      <div class="aspect-square overflow-hidden rounded-2xl">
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
      <div
        class="group aspect-square animate-scale-in overflow-hidden rounded-xl border border-surface-200 bg-white"
      >
        <div class="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105">
          <ProductImage :src="product.image_url" :alt="product.name" />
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
          <template v-if="product.stock > 0">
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
  </section>
</template>
