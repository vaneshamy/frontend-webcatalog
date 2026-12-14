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
    class="group flex flex-col overflow-hidden rounded-xl border border-surface-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
  >
    <div class="relative aspect-[4/3] overflow-hidden">
      <ProductImage :src="product.image_url" :alt="product.name" />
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
      <h3 class="line-clamp-2 font-semibold text-surface-900 group-hover:text-primary">
        {{ product.name }}
      </h3>
      <p class="mt-auto pt-2 text-lg font-bold text-primary">{{ formatRupiah(product.price) }}</p>
    </div>
  </RouterLink>
</template>
