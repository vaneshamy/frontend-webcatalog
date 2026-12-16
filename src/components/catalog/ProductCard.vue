<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Tag from 'primevue/tag'

import KeySpecChips from '@/components/catalog/KeySpecChips.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import { formatRupiah } from '@/lib/format'
import type { Product } from '@/types'

const props = defineProps<{ product: Product }>()

/**
 * Saat kartu disorot, gambar bergeser otomatis ke gambar lain (selain cover) lalu berulang;
 * saat kursor keluar kembali ke cover. Gambar tambahan baru dimuat setelah sorotan pertama.
 * Slide pertama digandakan di ujung track agar perulangan tidak terlihat "mundur".
 */
const FIRST_SLIDE_MS = 350
const SLIDE_INTERVAL_MS = 1600
const SLIDE_DURATION_MS = 500

/** true setelah sorotan pertama: baru saat itu gambar tambahan dirender (dan dimuat). */
const armed = ref(false)
const images = computed(() => props.product.images)
const loops = computed(() => images.value.length > 2)
const slides = computed(() => {
  if (!armed.value) return images.value.slice(0, 1)
  return loops.value ? [...images.value, images.value[1]!] : images.value
})

const position = ref(0)
const animated = ref(true)
/** Indikator aktif: salinan di ujung track sama dengan gambar ke-2. */
const activeDot = computed(() => (position.value === images.value.length ? 1 : position.value))
let timer: ReturnType<typeof setTimeout> | undefined

function schedule(callback: () => void, delay: number) {
  clearTimeout(timer)
  timer = setTimeout(callback, delay)
}

function next() {
  animated.value = true
  position.value++
  if (position.value === images.value.length) {
    // Tiba di salinan → setelah animasi selesai lompat tanpa animasi ke slide asli.
    schedule(() => {
      animated.value = false
      position.value = 1
      schedule(next, SLIDE_INTERVAL_MS - SLIDE_DURATION_MS)
    }, SLIDE_DURATION_MS)
  } else if (loops.value) {
    schedule(next, SLIDE_INTERVAL_MS)
  }
}

function start() {
  if (images.value.length < 2) return
  armed.value = true
  schedule(next, FIRST_SLIDE_MS)
}

function stop() {
  clearTimeout(timer)
  animated.value = true
  position.value = 0
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <RouterLink
    :to="{ name: 'product-detail', params: { slug: product.slug } }"
    class="group relative flex flex-col overflow-hidden rounded-lg border border-surface-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-surface-300 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-primary"
    @mouseenter="start"
    @mouseleave="stop"
    @focus="start"
    @blur="stop"
  >
    <div class="relative aspect-[4/3] overflow-hidden bg-surface-100">
      <div
        class="flex h-full w-full ease-out motion-reduce:transition-none"
        :class="animated ? 'transition-transform duration-500' : ''"
        :style="{ transform: `translateX(-${position * 100}%)` }"
      >
        <div v-if="slides.length === 0" class="h-full w-full shrink-0">
          <ProductImage :src="null" :alt="product.name" />
        </div>
        <div
          v-for="(image, index) in slides"
          :key="index"
          class="h-full w-full shrink-0"
          :aria-hidden="index !== activeDot || undefined"
        >
          <ProductImage :src="image.url" :alt="product.name" :eager="index > 0" />
        </div>
      </div>
      <div
        v-if="images.length > 1"
        class="absolute inset-x-0 bottom-2 flex justify-center gap-1 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
        aria-hidden="true"
      >
        <span
          v-for="(image, index) in images"
          :key="image.id"
          class="h-1 rounded-full shadow transition-all duration-300"
          :class="index === activeDot ? 'w-4 bg-white' : 'w-1.5 bg-white/60'"
        />
      </div>
      <span
        v-if="images.length > 1"
        class="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white transition-opacity duration-300 group-hover:opacity-0"
      >
        <i class="pi pi-images text-[10px]" />
        {{ images.length }}
      </span>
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
      <KeySpecChips :specs="product.specs" :limit="2" class="mt-2" />
      <div class="mt-auto flex items-end justify-between gap-2 pt-4">
        <p class="font-display text-2xl font-bold text-surface-900">
          {{ formatRupiah(product.price) }}
          <span class="font-sans text-xs font-normal text-surface-500">/ {{ product.unit }}</span>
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
