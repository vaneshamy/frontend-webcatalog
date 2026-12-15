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
    class="group flex flex-col overflow-hidden rounded-2xl border border-surface-200 bg-white transition-all duration-300 hover:-translate-y-1.5 hover:border-primary-200 hover:shadow-xl hover:shadow-primary-500/10 focus-visible:outline-2 focus-visible:outline-primary"
  >
    <div class="relative aspect-[4/3] overflow-hidden">
      <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-110">
        <ProductImage :src="product.image_url" :alt="product.name" />
      </div>
      <!-- Overlay saat hover -->
      <div
        class="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/50 via-black/0 to-transparent p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      >
        <span
          class="flex translate-y-3 items-center gap-2 rounded-full bg-white/95 px-4 py-1.5 text-sm font-semibold text-primary shadow transition-transform duration-300 group-hover:translate-y-0"
        >
          Lihat detail <i class="pi pi-arrow-right text-xs" />
        </span>
      </div>
      <Tag
        v-if="product.stock === 0"
        value="Stok habis"
        severity="danger"
        class="absolute left-3 top-3"
      />
    </div>
    <div class="flex flex-1 flex-col gap-1 p-4">
      <span class="text-xs font-medium uppercase tracking-wide text-surface-500">
        {{ product.category.name }}
      </span>
      <h3
        class="line-clamp-2 font-semibold text-surface-900 transition-colors duration-200 group-hover:text-primary"
      >
        {{ product.name }}
      </h3>
      <p class="mt-auto pt-2 text-lg font-bold text-primary">{{ formatRupiah(product.price) }}</p>
    </div>
  </RouterLink>
</template>
