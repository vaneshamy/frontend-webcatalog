<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { getCatalogProducts } from '@/api/catalog'
import { COMPANY } from '@/lib/company'
import { formatRupiah } from '@/lib/format'
import type { Category, Product } from '@/types'

/**
 * Buku katalog 3D (CSS saja) yang meniru katalog PDF. Sampul terbuka sendiri saat buku
 * masuk layar; setelah itu halaman bisa dibalik (klik halaman atau tombol panah) sampai
 * sampul belakang. Isi halaman kategori diambil dari API katalog (produk published).
 */
const { categories } = defineProps<{
  /** Kategori katalog publik (products_count = produk published). */
  categories: Category[]
}>()

const YEAR = new Date().getFullYear()
/** Produk per halaman kategori: daftar ringkas agar tetap terbaca di buku kecil. */
const PRODUCTS_PER_PAGE = 8

/** Sama dengan PDF: kategori tanpa produk published tidak masuk buku. */
const filledCategories = computed(() =>
  categories.filter((category) => category.products_count > 0),
)

// ---- Susunan halaman ----
type BookPage =
  | { kind: 'cover' }
  | { kind: 'about' }
  | { kind: 'toc' }
  | {
      kind: 'category'
      number: number
      category: Category
      products: Product[]
      continued: boolean
    }
  | { kind: 'notes' }

const productsByCategory = ref<Record<number, Product[]>>({})

const pages = computed<BookPage[]>(() => {
  const list: BookPage[] = [{ kind: 'cover' }, { kind: 'about' }, { kind: 'toc' }]
  filledCategories.value.forEach((category, index) => {
    const products = productsByCategory.value[category.id] ?? []
    const chunkCount = Math.max(1, Math.ceil(products.length / PRODUCTS_PER_PAGE))
    for (let chunk = 0; chunk < chunkCount; chunk++) {
      list.push({
        kind: 'category',
        number: index + 1,
        category,
        products: products.slice(chunk * PRODUCTS_PER_PAGE, (chunk + 1) * PRODUCTS_PER_PAGE),
        continued: chunk > 0,
      })
    }
  })
  // Setiap lembar punya dua sisi, jadi jumlah halaman harus genap.
  if (list.length % 2 === 1) list.push({ kind: 'notes' })
  return list
})

/** Lembar ke-i: muka = halaman kanan, punggung = halaman kiri setelah dibalik. */
const leaves = computed(() =>
  Array.from({ length: pages.value.length / 2 }, (_, index) => [
    { side: 'front' as const, page: pages.value[index * 2]! },
    { side: 'back' as const, page: pages.value[index * 2 + 1]! },
  ]),
)

// ---- Membalik halaman ----
/** Jumlah lembar yang sudah dibalik; 0 = buku tertutup. */
const flipped = ref(0)
const open = computed(() => flipped.value > 0)

const pageLabel = computed(() => {
  if (flipped.value === 0) return 'Sampul'
  if (flipped.value === leaves.value.length) return 'Sampul belakang'
  return `Hal. ${flipped.value * 2}–${flipped.value * 2 + 1} / ${pages.value.length}`
})

function next() {
  if (flipped.value < leaves.value.length) flipped.value++
}
function prev() {
  if (flipped.value > 0) flipped.value--
}
/** Klik lembar di kiri = mundur, di kanan = maju. */
function onLeafClick(index: number) {
  if (index < flipped.value) prev()
  else next()
}

/**
 * Lembar diberi jarak tipis (translateZ) agar tumpukan tidak saling tembus: di kanan yang
 * paling depan paling atas, di kiri yang terakhir dibalik paling atas.
 */
function leafStyle(index: number) {
  return index < flipped.value
    ? { transform: `rotateY(-176deg) translateZ(${-index * 0.5}px)` }
    : { transform: `translateZ(${(leaves.value.length - index) * 0.5}px)` }
}

// ---- Produk per kategori: dimuat saat buku pertama kali dibuka ----
async function loadCategoryProducts(category: Category) {
  const products: Product[] = []
  for (let page = 1; ; page++) {
    const result = await getCatalogProducts({ category: category.slug, page })
    products.push(...result.data)
    if (page >= result.meta.last_page) break
  }
  productsByCategory.value = {
    ...productsByCategory.value,
    [category.id]: products.sort((a, b) => a.name.localeCompare(b.name, 'id')),
  }
}

const requested = new Set<number>()
watch([open, filledCategories], ([isOpen, list]) => {
  if (!isOpen) return
  for (const category of list) {
    if (requested.has(category.id)) continue
    requested.add(category.id)
    // Kategori yang gagal dimuat boleh dicoba lagi pada perubahan berikutnya.
    loadCategoryProducts(category).catch(() => requested.delete(category.id))
  }
})

// ---- Sampul terbuka sekali saat buku masuk layar ----
const stage = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
  if (!stage.value) return
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      if (flipped.value === 0) flipped.value = 1
      observer?.disconnect()
    },
    { threshold: 0.45 },
  )
  observer.observe(stage.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="stage" class="book-stage">
    <div class="book" :class="{ 'is-open': open }" aria-hidden="true">
      <!-- Sampul belakang: halaman kanan setelah semua lembar dibalik -->
      <div class="page-base">
        <p class="text-[0.45rem] font-semibold uppercase tracking-[0.3em] text-primary-500">
          Hubungi kami
        </p>
        <p class="mt-1 font-display text-2xl font-bold uppercase leading-none text-white">
          Halo KENCANA
        </p>
        <dl class="mt-4 space-y-2 text-[0.55rem]">
          <div>
            <dt class="uppercase tracking-[0.25em] text-zinc-500">WhatsApp</dt>
            <dd class="font-semibold text-white">{{ COMPANY.whatsappDisplay }}</dd>
          </div>
          <div>
            <dt class="uppercase tracking-[0.25em] text-zinc-500">Sejak</dt>
            <dd class="font-semibold text-white">{{ COMPANY.since }}</dd>
          </div>
        </dl>
        <p class="mt-auto border-t border-zinc-700 pt-2 text-[0.45rem] text-zinc-400">
          Harga dapat berubah sewaktu-waktu.
        </p>
      </div>

      <div
        v-for="(leaf, index) in leaves"
        :key="index"
        class="leaf"
        :class="{ 'is-cover': index === 0 }"
        :style="leafStyle(index)"
        @click="onLeafClick(index)"
      >
        <div
          v-for="face in leaf"
          :key="face.side"
          :class="
            face.side === 'back'
              ? 'page-back'
              : face.page.kind === 'cover'
                ? 'cover-front'
                : 'page-front'
          "
        >
          <!-- Sampul depan -->
          <template v-if="face.page.kind === 'cover'">
            <span class="absolute inset-y-0 left-0 w-1.5 bg-primary-600" />
            <p class="font-display text-sm font-bold tracking-wider text-primary-500">KENCANA</p>
            <p class="text-[0.4rem] uppercase tracking-[0.35em] text-zinc-400">
              Ahlinya Baja Ringan
            </p>
            <svg viewBox="0 0 400 200" fill="none" class="mt-4 w-full">
              <g stroke="#3f3f46" stroke-width="2">
                <path d="M20 180 L200 30 L380 180 Z" />
                <path
                  d="M200 30 V180 M110 105 V180 M290 105 V180 M110 105 L200 180 M290 105 L200 180"
                />
              </g>
              <path d="M20 180 L200 30 L380 180" stroke="#dc2626" stroke-width="4" />
            </svg>
            <p class="mt-auto font-display text-3xl font-bold uppercase leading-[0.9] text-white">
              Katalog<br />Produk
            </p>
            <p class="mt-1 font-display text-lg font-bold text-primary-500">{{ YEAR }}</p>
            <p class="mt-3 border-t border-zinc-700 pt-2 text-[0.45rem] text-zinc-400">
              Sejak {{ COMPANY.since }} &middot; {{ COMPANY.whatsappDisplay }}
            </p>
          </template>

          <!-- Tentang (balik sampul) -->
          <template v-else-if="face.page.kind === 'about'">
            <p class="text-[0.45rem] font-semibold uppercase tracking-[0.3em] text-primary-600">
              Tentang kami
            </p>
            <p class="mt-1 font-display text-xl font-bold uppercase leading-none text-zinc-950">
              Kencana,
              <span class="block text-primary-600">ahlinya baja ringan</span>
            </p>
            <div class="mt-3 space-y-1.5">
              <span
                v-for="n in 6"
                :key="n"
                class="block h-1 rounded-full bg-zinc-200"
                :style="{ width: `${100 - (n % 3) * 12}%` }"
              />
            </div>
            <p
              class="mt-auto w-fit bg-zinc-950 px-1.5 py-0.5 font-display text-[0.6rem] font-bold text-white"
            >
              #TidakTipuTipu
            </p>
          </template>

          <!-- Daftar isi -->
          <template v-else-if="face.page.kind === 'toc'">
            <p class="text-[0.45rem] font-semibold uppercase tracking-[0.3em] text-primary-600">
              Isi katalog
            </p>
            <p class="mt-1 font-display text-2xl font-bold uppercase leading-none text-zinc-950">
              Daftar Isi
            </p>
            <ol class="mt-3 border-t-2 border-zinc-950">
              <li
                v-for="(category, number) in filledCategories.slice(0, 7)"
                :key="category.id"
                class="flex items-baseline gap-1.5 border-b border-zinc-200 py-1"
              >
                <span class="font-display text-[0.6rem] font-bold text-primary-600">
                  {{ String(number + 1).padStart(2, '0') }}
                </span>
                <span
                  class="truncate font-display text-[0.65rem] font-bold uppercase text-zinc-900"
                >
                  {{ category.name }}
                </span>
                <span class="flex-1 border-b border-dotted border-zinc-400" />
                <span class="text-[0.5rem] text-zinc-500">{{ category.products_count }}</span>
              </li>
            </ol>
          </template>

          <!-- Kategori: daftar produk & harga -->
          <template v-else-if="face.page.kind === 'category'">
            <p class="text-[0.45rem] font-semibold uppercase tracking-[0.3em] text-primary-600">
              Kategori {{ String(face.page.number).padStart(2, '0') }}
              <template v-if="face.page.continued">&middot; lanjutan</template>
            </p>
            <p
              class="mt-1 truncate font-display text-xl font-bold uppercase leading-none text-zinc-950"
            >
              {{ face.page.category.name }}
            </p>
            <ul class="mt-3 border-t-2 border-zinc-950">
              <li
                v-for="product in face.page.products"
                :key="product.id"
                class="flex items-baseline gap-1.5 border-b border-zinc-200 py-1"
              >
                <span class="truncate font-display text-[0.6rem] font-bold uppercase text-zinc-900">
                  {{ product.name }}
                </span>
                <span class="flex-1 border-b border-dotted border-zinc-400" />
                <span class="shrink-0 font-display text-[0.6rem] font-bold text-primary-600">
                  {{ formatRupiah(product.price) }}
                </span>
              </li>
            </ul>
            <p v-if="face.page.products.length === 0" class="mt-3 text-[0.5rem] text-zinc-400">
              Memuat produk…
            </p>
          </template>

          <!-- Pengisi agar lembar terakhir punya dua sisi -->
          <template v-else>
            <p class="text-[0.45rem] font-semibold uppercase tracking-[0.3em] text-primary-600">
              Catatan
            </p>
            <div class="mt-3 space-y-3">
              <span v-for="n in 10" :key="n" class="block border-b border-zinc-200" />
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Navigasi halaman -->
    <div class="mt-10 flex items-center justify-center gap-4 text-white">
      <button
        type="button"
        class="flex size-9 items-center justify-center rounded-full border border-white/15 transition-colors hover:border-primary-500 hover:text-primary-400 disabled:pointer-events-none disabled:opacity-30"
        aria-label="Halaman sebelumnya"
        :disabled="flipped === 0"
        @click="prev"
      >
        <i class="pi pi-chevron-left text-xs" />
      </button>
      <span class="min-w-32 text-center text-sm tabular-nums text-zinc-400" aria-live="polite">
        {{ pageLabel }}
      </span>
      <button
        type="button"
        class="flex size-9 items-center justify-center rounded-full border border-white/15 transition-colors hover:border-primary-500 hover:text-primary-400 disabled:pointer-events-none disabled:opacity-30"
        aria-label="Halaman berikutnya"
        :disabled="flipped >= leaves.length"
        @click="next"
      >
        <i class="pi pi-chevron-right text-xs" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Lebar panggung = 2 × lebar buku, agar buku yang terbuka tetap di tengah. */
.book-stage {
  /* Di HP kecil (≤ 360px) panggung 2 × 11rem lebih lebar dari layar: ikuti lebar layar. */
  --book-w: min(11rem, calc((100vw - 2rem) / 2));
  width: calc(var(--book-w) * 2);
  perspective: 1800px;
}
@media (width >= 40rem) {
  .book-stage {
    --book-w: 14rem;
  }
}
@media (width >= 64rem) {
  .book-stage {
    --book-w: 15.5rem;
  }
}

.book {
  position: relative;
  width: var(--book-w);
  aspect-ratio: 1 / 1.414;
  transform-style: preserve-3d;
  /* Tertutup: berdiri di tengah panggung, sedikit miring. */
  transform: translateX(50%) rotateY(-22deg) rotateX(6deg);
  transition: transform 1.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.book.is-open {
  transform: translateX(100%) rotateX(8deg);
}
.book-stage:hover .book.is-open {
  transform: translateX(100%) rotateX(3deg) rotateY(-4deg);
}

.page-base,
.page-front,
.cover-front,
.page-back {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 9% 9% 8%;
}

/* Sampul belakang + tumpukan halaman di tepi kanan & bawah. */
.page-base {
  border-radius: 0 4px 4px 0;
  background: #09090b;
  box-shadow:
    2px 2px 0 #f4f4f5,
    4px 4px 0 #e4e4e7,
    6px 6px 0 #d4d4d8,
    18px 26px 40px rgb(0 0 0 / 0.45);
}

.leaf {
  position: absolute;
  inset: 0;
  cursor: pointer;
  transform-origin: left center;
  transform-style: preserve-3d;
  transition: transform 1.1s cubic-bezier(0.65, 0, 0.35, 1);
}
/* Sampul membuka lebih pelan, mengikuti gerak buku. */
.leaf.is-cover {
  transition: transform 1.5s cubic-bezier(0.65, 0, 0.35, 1) 0.2s;
}

.page-front,
.cover-front,
.page-back {
  backface-visibility: hidden;
}
.page-front {
  border-radius: 0 4px 4px 0;
  background: linear-gradient(90deg, #d4d4d8 0%, #fff 7%);
}
.cover-front {
  border-radius: 2px 6px 6px 2px;
  background: #09090b;
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.08),
    18px 26px 40px rgb(0 0 0 / 0.45);
}
.page-back {
  border-radius: 6px 2px 2px 6px;
  background: linear-gradient(270deg, #d4d4d8 0%, #fafafa 7%);
  transform: rotateY(180deg);
}
</style>
