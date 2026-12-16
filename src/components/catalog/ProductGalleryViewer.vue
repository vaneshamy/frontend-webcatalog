<script setup lang="ts">
import { computed } from 'vue'

import ProductImage from '@/components/common/ProductImage.vue'
import type { ProductImage as ProductImageData } from '@/types'

/**
 * Galeri produk di katalog: gambar besar dengan tombol geser (berputar di ujung), penghitung,
 * dan thumbnail. Indeks aktif memakai v-model agar halaman bisa menampilkan foto varian.
 */
const { images, fallbackUrl, alt } = defineProps<{
  images: ProductImageData[]
  /** Dipakai bila produk tanpa galeri (null → placeholder). */
  fallbackUrl: string | null
  alt: string
}>()
const active = defineModel<number>({ required: true })

const shownUrl = computed(() => images[active.value]?.url ?? fallbackUrl)

function step(delta: -1 | 1) {
  const count = images.length
  if (count > 1) active.value = (active.value + delta + count) % count
}
</script>

<template>
  <div>
    <div
      class="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-surface-200 bg-white"
    >
      <ProductImage :key="shownUrl ?? ''" :src="shownUrl" :alt="alt" />
      <template v-if="images.length > 1">
        <button
          type="button"
          class="absolute top-1/2 left-4 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-surface-800 shadow-sm ring-1 ring-black/5 transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
          aria-label="Gambar sebelumnya"
          @click="step(-1)"
        >
          <i class="pi pi-chevron-left text-sm" />
        </button>
        <button
          type="button"
          class="absolute top-1/2 right-4 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-surface-800 shadow-sm ring-1 ring-black/5 transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
          aria-label="Gambar berikutnya"
          @click="step(1)"
        >
          <i class="pi pi-chevron-right text-sm" />
        </button>
        <span
          class="absolute right-4 bottom-4 rounded-full bg-surface-900/75 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm"
          aria-live="polite"
        >
          {{ active + 1 }} / {{ images.length }}
        </span>
      </template>
    </div>
    <div
      v-if="images.length > 1"
      class="-mx-1 mt-3 flex gap-3 overflow-x-auto p-1"
      role="group"
      aria-label="Pilih gambar produk"
    >
      <button
        v-for="(image, index) in images"
        :key="image.id"
        type="button"
        class="aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-white ring-offset-2 ring-offset-surface-50 transition sm:w-28"
        :class="
          index === active
            ? 'ring-2 ring-surface-900'
            : 'opacity-60 ring-1 ring-surface-200 hover:opacity-100'
        "
        :aria-label="`Gambar ${index + 1} dari ${images.length}`"
        :aria-pressed="index === active"
        @click="active = index"
      >
        <ProductImage :src="image.url" alt="" />
      </button>
    </div>
  </div>
</template>
