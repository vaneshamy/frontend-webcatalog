<script setup lang="ts">
import Tag from 'primevue/tag'

import ProductImage from '@/components/ProductImage.vue'
import { formatRupiah } from '@/lib/format'
import type { Product } from '@/types'

defineProps<{ product: Product }>()
</script>

<template>
  <RouterLink
    :to="{ name: 'product-detail', params: { slug: product.slug } }"
    class="group relative flex flex-col overflow-hidden rounded-lg border border-surface-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-surface-300 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-primary"
  >
    <div class="relative aspect-[4/3] overflow-hidden bg-surface-100">
      <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105">
        <ProductImage :src="product.image_url" :alt="product.name" />
      </div>
      <Tag
        v-if="product.stock === 0"
        value="Stok habis"
        severity="danger"
        class="absolute left-3 top-3"
      />
    </div>

    <div class="flex flex-1 flex-col p-4">
      <span class="text-[11px] font-semibold uppercase tracking-[0.15em] text-primary-600">
        {{ product.category.name }}
      </span>
      <h3
        class="mt-1 line-clamp-2 font-semibold leading-snug text-surface-900 transition-colors duration-200 group-hover:text-primary-600"
      >
        {{ product.name }}
      </h3>
      <div class="mt-auto flex items-end justify-between gap-2 pt-4">
        <p class="font-display text-2xl font-bold text-surface-900">
          {{ formatRupiah(product.price) }}
        </p>
        <span
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-surface-200 text-surface-400 transition-all duration-300 group-hover:border-primary-500 group-hover:bg-primary-500 group-hover:text-white"
        >
          <i
            class="pi pi-arrow-right text-xs transition-transform duration-300 group-hover:-rotate-45"
          />
        </span>
      </div>
    </div>

    <!-- Garis merah yang memanjang saat disorot -->
    <span
      class="absolute bottom-0 left-0 h-0.5 w-0 bg-primary-500 transition-all duration-500 ease-out group-hover:w-full"
    />
  </RouterLink>
</template>
