<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Message from 'primevue/message'

import ImageCropper from '@/components/admin/ImageCropper.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import type { GalleryItem } from '@/lib/productGallery'
import { MAX_PRODUCT_IMAGES } from '@/types'

/** Batas file asli sebelum crop; hasil crop (JPEG ≤ 1200 px) jauh lebih kecil. */
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
/** Batas upload di backend. */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Editor galeri produk: pilih beberapa gambar sekaligus (di-crop 4:3 satu per satu), crop ulang,
 * jadikan cover (posisi pertama), dan hapus. Object URL unggahan dilepas saat tidak dipakai lagi.
 */
const { alt } = defineProps<{ alt: string }>()
const items = defineModel<GalleryItem[]>({ required: true })
const error = defineModel<string | undefined>('error')

const fileInput = ref<HTMLInputElement | null>(null)
/** File asli yang menunggu di-crop (dipilih beberapa sekaligus → di-crop satu per satu). */
const cropQueue = ref<File[]>([])
/** File yang sedang di-crop (dialog terbuka bila terisi). */
const cropSource = ref<File | null>(null)
/** Key item yang di-crop ulang; null = hasil crop ditambahkan sebagai gambar baru. */
const recropKey = ref<string | null>(null)
let keySeed = 0

const cover = computed(() => items.value[0] ?? null)
/** Sisa slot: gambar di galeri + yang masih antre/sedang di-crop ikut dihitung. */
const imageRoom = computed(
  () =>
    MAX_PRODUCT_IMAGES -
    items.value.length -
    cropQueue.value.length -
    (cropSource.value && !recropKey.value ? 1 : 0),
)

function uploadUrls(list: GalleryItem[]): string[] {
  return list.filter((item) => 'file' in item).map((item) => item.url)
}

// Lepas object URL unggahan yang sudah tidak ada di galeri (dihapus, di-crop ulang, atau galeri direset).
watch(items, (next, previous) => {
  const kept = new Set(uploadUrls(next))
  uploadUrls(previous)
    .filter((url) => !kept.has(url))
    .forEach((url) => URL.revokeObjectURL(url))
})
onBeforeUnmount(() => uploadUrls(items.value).forEach((url) => URL.revokeObjectURL(url)))

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = '' // agar file yang sama bisa dipilih ulang
  if (files.length === 0) return

  const valid = files.filter(
    (file) => IMAGE_TYPES.includes(file.type) && file.size <= MAX_SOURCE_BYTES,
  )
  const accepted = valid.slice(0, Math.max(imageRoom.value, 0))

  if (valid.length < files.length) {
    error.value = 'Sebagian file dilewati: gunakan JPG, PNG, atau WEBP maksimal 10 MB.'
  } else if (accepted.length < valid.length) {
    error.value = `Maksimal ${MAX_PRODUCT_IMAGES} gambar per produk.`
  } else {
    error.value = undefined
  }

  cropQueue.value.push(...accepted)
  if (!cropSource.value) cropNext()
}

/** Buka file berikutnya di antrean; dialog ditutup dulu agar cropper memuat ulang. */
async function cropNext() {
  cropSource.value = null
  recropKey.value = null
  await nextTick()
  cropSource.value = cropQueue.value.shift() ?? null
}

function onCropped(file: File) {
  const original = cropSource.value
  if (file.size > MAX_IMAGE_BYTES) {
    error.value = 'Hasil crop melebihi 2 MB. Coba perkecil area atau gunakan gambar lain.'
  } else if (original) {
    const url = URL.createObjectURL(file)
    const existing = items.value.find((item) => item.key === recropKey.value)
    items.value = existing
      ? items.value.map((item) =>
          item.key === existing.key ? { key: existing.key, file, original, url } : item,
        )
      : [...items.value, { key: `new-${keySeed++}`, file, original, url }]
  }
  cropNext()
}

function recrop(item: GalleryItem) {
  if (!('file' in item) || cropSource.value) return
  recropKey.value = item.key
  cropSource.value = item.original
}

function setCover(index: number) {
  const item = items.value[index]
  if (item) items.value = [item, ...items.value.filter((_, i) => i !== index)]
}

function removeImage(index: number) {
  items.value = items.value.filter((_, i) => i !== index)
  error.value = undefined
}
</script>

<template>
  <section class="space-y-3 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
    <div class="flex items-baseline justify-between gap-2">
      <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
        Gambar Produk
        <span class="font-sans text-sm font-normal normal-case tracking-normal text-surface-400"
          >(opsional)</span
        >
      </h2>
      <span class="text-sm text-surface-400">{{ items.length }}/{{ MAX_PRODUCT_IMAGES }}</span>
    </div>

    <div class="aspect-[4/3] overflow-hidden rounded-lg border border-surface-200">
      <ProductImage :src="cover?.url ?? null" :alt="alt || 'Pratinjau cover'" />
    </div>

    <ul class="grid grid-cols-3 gap-2" aria-label="Galeri gambar produk">
      <li
        v-for="(item, index) in items"
        :key="item.key"
        class="group relative aspect-[4/3] overflow-hidden rounded-md border bg-surface-100"
        :class="index === 0 ? 'border-amber-400 ring-2 ring-amber-400' : 'border-surface-200'"
      >
        <img :src="item.url" :alt="`Gambar ${index + 1}`" class="h-full w-full object-cover" />
        <button
          v-tooltip.top="index === 0 ? 'Cover' : 'Jadikan cover'"
          type="button"
          class="absolute bottom-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-xs transition-colors hover:bg-black/75"
          :class="index === 0 ? 'text-amber-400' : 'text-white'"
          :aria-label="
            index === 0 ? 'Gambar ini cover' : `Jadikan gambar ${index + 1} sebagai cover`
          "
          :aria-pressed="index === 0"
          @click="setCover(index)"
        >
          <i :class="index === 0 ? 'pi pi-star-fill' : 'pi pi-star'" class="text-[11px]" />
        </button>
        <div
          class="absolute top-1 right-1 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
        >
          <button
            v-if="'file' in item"
            v-tooltip.top="'Crop ulang'"
            type="button"
            class="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
            :aria-label="`Crop ulang gambar ${index + 1}`"
            @click="recrop(item)"
          >
            <i class="pi pi-expand text-[10px]" />
          </button>
          <button
            v-tooltip.top="'Hapus'"
            type="button"
            class="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-red-600"
            :aria-label="`Hapus gambar ${index + 1}`"
            @click="removeImage(index)"
          >
            <i class="pi pi-times text-[10px]" />
          </button>
        </div>
      </li>
      <li v-if="imageRoom > 0">
        <button
          type="button"
          class="flex aspect-[4/3] w-full flex-col items-center justify-center gap-0.5 rounded-md border border-dashed border-surface-300 text-surface-500 transition-colors hover:border-primary-500 hover:text-primary-600"
          aria-label="Tambah gambar"
          @click="fileInput?.click()"
        >
          <i class="pi pi-plus text-sm" />
          <span class="text-[10px] font-medium">Tambah</span>
        </button>
      </li>
    </ul>

    <input
      ref="fileInput"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      class="hidden"
      aria-label="Pilih gambar produk"
      @change="onFileChange"
    />
    <p class="text-xs leading-relaxed text-surface-500">
      Opsional. Tekan <i class="pi pi-star-fill text-[10px] text-amber-500" /> untuk menjadikan
      gambar sebagai cover di katalog. JPG, PNG, atau WEBP maksimal 10 MB, di-crop 4:3 satu per
      satu. Maksimal {{ MAX_PRODUCT_IMAGES }} gambar.
    </p>
    <ImageCropper :file="cropSource" @crop="onCropped" @cancel="cropNext" />
    <Message v-if="error" severity="error" size="small" variant="simple">{{ error }}</Message>
  </section>
</template>
