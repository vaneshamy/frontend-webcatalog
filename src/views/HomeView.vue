<script setup lang="ts">
import { computed, onMounted, ref, type Directive } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Skeleton from 'primevue/skeleton'

import { getCatalogCategories, getCatalogProducts } from '@/api/catalog'
import EmptyState from '@/components/EmptyState.vue'
import ProductCard from '@/components/ProductCard.vue'
import RoofTruss from '@/components/RoofTruss.vue'
import SitePreloader from '@/components/SitePreloader.vue'
import { useCountUp } from '@/composables/useCountUp'
import type { Category, Product } from '@/types'

const LATEST_COUNT = 4

const router = useRouter()

// ---- Data beranda: semuanya dari API katalog publik (hanya produk Published) ----
const loading = ref(true)
const categories = ref<Category[]>([])
const latestProducts = ref<Product[]>([])
const totalProducts = ref(0)

onMounted(async () => {
  const [productResult, categoryResult] = await Promise.allSettled([
    getCatalogProducts(),
    getCatalogCategories(),
  ])
  if (productResult.status === 'fulfilled') {
    // Endpoint sudah mengurutkan dari yang terbaru.
    latestProducts.value = productResult.value.data.slice(0, LATEST_COUNT)
    totalProducts.value = productResult.value.meta.total
  }
  if (categoryResult.status === 'fulfilled') {
    categories.value = categoryResult.value
  }
  // Error jaringan/server sudah ditampilkan oleh interceptor sebagai toast.
  loading.value = false
})

const shownProducts = useCountUp(totalProducts)
const shownCategories = useCountUp(computed(() => categories.value.length))

// ---- Pencarian cepat → halaman katalog ----
const keyword = ref('')
function searchCatalog() {
  const search = keyword.value.trim()
  router.push({ name: 'catalog', query: search ? { search } : {} })
}

const highlights = [
  {
    icon: 'pi pi-verified',
    title: 'Info selalu terbaru',
    text: 'Produk yang tampil hanya yang sudah dipublikasikan tim kami, jadi tidak ada barang yang sudah tidak dijual.',
  },
  {
    icon: 'pi pi-tag',
    title: 'Harga & stok terbuka',
    text: 'Setiap produk mencantumkan harga dan stok, sehingga Anda bisa menghitung kebutuhan proyek sejak awal.',
  },
  {
    icon: 'pi pi-search',
    title: 'Mudah dicari',
    text: 'Cari berdasarkan nama atau saring per kategori, dari rangka atap hingga aksesoris pemasangan.',
  },
  {
    icon: 'pi pi-box',
    title: 'Satu tempat',
    text: 'Rangka, reng, penutup atap, plafon, dan perlengkapannya tersedia dalam satu katalog.',
  },
]

/** Elemen muncul halus saat masuk layar (kelas .reveal di main.css). */
const observers = new WeakMap<HTMLElement, IntersectionObserver>()
const vReveal: Directive<HTMLElement> = {
  mounted(el) {
    el.classList.add('reveal')
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        el.classList.add('is-visible')
        observer.disconnect()
      },
      { threshold: 0.15 },
    )
    observer.observe(el)
    observers.set(el, observer)
  },
  unmounted(el) {
    observers.get(el)?.disconnect()
  },
}
</script>

<template>
  <div>
    <SitePreloader />

    <!-- ---- Hero ---- -->
    <section class="relative overflow-hidden bg-zinc-950 text-white">
      <div
        class="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-24"
      >
        <div>
          <p
            class="flex animate-fade-up items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-primary-400"
          >
            <span class="h-px w-10 bg-primary-500" />
            PT Kencana Maju Bersama
          </p>
          <h1
            class="mt-5 animate-fade-up font-display text-5xl font-bold uppercase leading-[0.95] [animation-delay:120ms] sm:text-6xl lg:text-7xl"
          >
            Atap kokoh
            <span class="block text-primary-500">dimulai dari rangkanya</span>
          </h1>
          <p
            class="mt-6 max-w-xl animate-fade-up text-base leading-relaxed text-zinc-400 [animation-delay:240ms] sm:text-lg"
          >
            Jelajahi produk baja ringan dan perlengkapan atap kami, lengkap dengan harga dan stok
            terkini.
          </p>

          <form
            class="mt-8 flex max-w-xl animate-fade-up flex-col gap-3 [animation-delay:360ms] sm:flex-row"
            role="search"
            @submit.prevent="searchCatalog"
          >
            <IconField class="flex-1">
              <InputIcon class="pi pi-search" />
              <InputText
                v-model="keyword"
                placeholder="Cari produk, mis. kanal C 75"
                aria-label="Cari produk"
                class="w-full"
              />
            </IconField>
            <Button
              type="submit"
              label="Cari di Katalog"
              icon="pi pi-arrow-right"
              icon-pos="right"
              class="btn-shine btn-neon"
            />
          </form>

          <dl class="mt-12 flex animate-fade-up gap-10 [animation-delay:480ms]">
            <div>
              <dt class="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Produk tersedia
              </dt>
              <dd class="mt-1 font-display text-4xl font-bold">{{ shownProducts }}</dd>
            </div>
            <div class="border-l border-zinc-800 pl-10">
              <dt class="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Kategori
              </dt>
              <dd class="mt-1 font-display text-4xl font-bold">{{ shownCategories }}</dd>
            </div>
          </dl>
        </div>

        <RoofTruss class="hidden w-full lg:block" />
      </div>
    </section>

    <!-- ---- Kategori ---- -->
    <section id="kategori" class="scroll-mt-20 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <header v-reveal class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">
              Kategori
            </p>
            <h2 class="mt-2 font-display text-4xl font-bold uppercase text-surface-900">
              Pilih sesuai kebutuhan
            </h2>
          </div>
          <RouterLink
            :to="{ name: 'catalog' }"
            class="text-sm font-semibold text-surface-600 transition-colors hover:text-primary-500"
          >
            Semua produk <i class="pi pi-arrow-right ml-1 text-xs" />
          </RouterLink>
        </header>

        <div v-if="loading" class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton v-for="n in 6" :key="n" height="8.5rem" />
        </div>
        <p v-else-if="categories.length === 0" class="mt-10 text-sm text-surface-500">
          Kategori belum tersedia.
        </p>
        <div v-else class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <RouterLink
            v-for="(category, index) in categories"
            :key="category.id"
            v-reveal
            :style="{ '--i': index }"
            :to="{ name: 'catalog', query: { category: category.slug } }"
            class="group relative flex flex-col overflow-hidden rounded-lg border border-surface-200 p-6 transition-colors duration-300 hover:border-zinc-950 hover:bg-zinc-950"
          >
            <span
              class="font-display text-sm font-bold text-primary-500 transition-colors group-hover:text-primary-400"
            >
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <h3
              class="mt-2 font-display text-2xl font-bold uppercase text-surface-900 transition-colors group-hover:text-white"
            >
              {{ category.name }}
            </h3>
            <p
              v-if="category.description"
              class="mt-1 line-clamp-2 text-sm text-surface-500 transition-colors group-hover:text-zinc-400"
            >
              {{ category.description }}
            </p>
            <span
              class="mt-4 flex items-center justify-between text-sm font-semibold text-surface-700 transition-colors group-hover:text-white"
            >
              {{ category.products_count }} produk
              <i
                class="pi pi-arrow-right text-xs transition-transform duration-300 group-hover:translate-x-1"
              />
            </span>
            <span
              class="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-primary-500 transition-transform duration-300 group-hover:scale-x-100"
            />
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- ---- Produk terbaru ---- -->
    <section id="produk-terbaru" class="scroll-mt-20">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <header v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">Terbaru</p>
          <h2 class="mt-2 font-display text-4xl font-bold uppercase text-surface-900">
            Produk terbaru
          </h2>
        </header>

        <div v-if="loading" class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton v-for="n in LATEST_COUNT" :key="n" height="20rem" />
        </div>
        <EmptyState
          v-else-if="latestProducts.length === 0"
          class="mt-10"
          icon="pi pi-box"
          title="Belum ada produk"
          description="Produk yang sudah dipublikasikan akan tampil di sini."
        />
        <div v-else class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard
            v-for="(product, index) in latestProducts"
            :key="product.id"
            v-reveal
            :style="{ '--i': index }"
            :product="product"
          />
        </div>

        <div v-reveal class="mt-10 flex justify-center">
          <Button
            as="router-link"
            :to="{ name: 'catalog' }"
            label="Lihat Semua Produk"
            icon="pi pi-arrow-right"
            icon-pos="right"
            class="btn-shine btn-neon"
          />
        </div>
      </div>
    </section>

    <!-- ---- Tentang ---- -->
    <section id="tentang" class="scroll-mt-20 bg-zinc-950 text-white">
      <div
        class="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:py-20"
      >
        <div v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-400">Tentang</p>
          <h2 class="mt-2 font-display text-4xl font-bold uppercase">
            Kencana,
            <span class="text-primary-500">ahlinya baja ringan</span>
          </h2>
          <p class="mt-5 leading-relaxed text-zinc-400">
            PT Kencana Maju Bersama menyediakan produk baja ringan dan perlengkapan atap untuk rumah
            maupun bangunan komersial. Katalog ini membantu Anda melihat pilihan produk kami kapan
            saja.
          </p>
          <Button
            as="router-link"
            :to="{ name: 'catalog' }"
            label="Buka Katalog"
            severity="secondary"
            variant="outlined"
            class="!mt-8 !rounded-full !border-zinc-700 !text-white hover:!border-primary-500"
          />
        </div>

        <ul class="grid gap-4 sm:grid-cols-2">
          <li
            v-for="(item, index) in highlights"
            :key="item.title"
            v-reveal
            :style="{ '--i': index }"
            class="rounded-lg border border-white/10 bg-white/[0.02] p-6 transition-colors duration-300 hover:border-primary-500/60"
          >
            <span
              class="flex h-11 w-11 items-center justify-center rounded-md bg-primary-500/10 text-primary-400"
            >
              <i :class="item.icon" class="text-lg" />
            </span>
            <h3 class="mt-4 font-display text-xl font-bold uppercase">{{ item.title }}</h3>
            <p class="mt-1 text-sm leading-relaxed text-zinc-400">{{ item.text }}</p>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
