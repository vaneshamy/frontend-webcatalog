<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, type Directive } from 'vue'
import { useRouter } from 'vue-router'
import Accordion from 'primevue/accordion'
import AccordionContent from 'primevue/accordioncontent'
import AccordionHeader from 'primevue/accordionheader'
import AccordionPanel from 'primevue/accordionpanel'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'

import {
  CATALOG_PDF_URL,
  getBestSellers,
  getCatalogCategories,
  getCatalogProducts,
} from '@/api/catalog'
import CatalogBook from '@/components/catalog/CatalogBook.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductCard from '@/components/catalog/ProductCard.vue'
import RoofTruss from '@/components/common/RoofTruss.vue'
import SitePreloader from '@/components/catalog/SitePreloader.vue'
import { useCountUp } from '@/composables/useCountUp'
import { useScrollProgress } from '@/composables/useScrollProgress'
import { COMPANY, MAPS_URL, whatsappUrl } from '@/lib/company'
import { useUiStore } from '@/stores/ui'
import type { Category, Product } from '@/types'

const BEST_SELLER_COUNT = 4

const router = useRouter()

// ---- Data beranda: semuanya dari API katalog publik (hanya produk Published) ----
const loading = ref(true)
const categories = ref<Category[]>([])
const bestSellers = ref<Product[]>([])
const totalProducts = ref(0)

onMounted(async () => {
  const [bestSellerResult, productResult, categoryResult] = await Promise.allSettled([
    getBestSellers(BEST_SELLER_COUNT),
    getCatalogProducts(),
    getCatalogCategories(),
  ])
  if (bestSellerResult.status === 'fulfilled') {
    bestSellers.value = bestSellerResult.value
  }
  if (productResult.status === 'fulfilled') {
    totalProducts.value = productResult.value.meta.total
  }
  if (categoryResult.status === 'fulfilled') {
    categories.value = categoryResult.value
  }
  // Error jaringan/server sudah ditampilkan oleh interceptor sebagai toast.
  loading.value = false
})

/** Konten hero baru beranimasi setelah preloader selesai (agar animasinya tidak terlewat). */
const introReady = ref(false)

const shownProducts = useCountUp(totalProducts)
const shownCategories = useCountUp(computed(() => categories.value.length))

const stats = computed(() => [
  { value: COMPANY.since, suffix: '', label: 'Berdiri sejak' },
  { value: 20, suffix: ' th', label: 'Garansi hingga' },
  { value: shownProducts.value, suffix: '', label: 'Produk di katalog' },
  { value: shownCategories.value, suffix: '', label: 'Kategori produk' },
])

// ---- Pencarian cepat → halaman katalog ----
const keyword = ref('')

function searchCatalog() {
  const query: Record<string, string> = {}
  const search = keyword.value.trim()
  if (search) query.search = search
  router.push({ name: 'catalog', query })
}

/**
 * Media hero opsional di src/assets/hero/: foto (jpg/png/webp) dan/atau video (mp4/webm).
 * Bila ada video, foto dipakai sebagai poster-nya.
 */
const heroImage = Object.values(
  import.meta.glob<string>('@/assets/hero/*.{jpg,jpeg,png,webp}', {
    eager: true,
    import: 'default',
  }),
)[0]
const heroVideo = Object.values(
  import.meta.glob<string>('@/assets/hero/*.{mp4,webm}', { eager: true, import: 'default' }),
)[0]

// ---- Hero ter-pin: media tampil jernih dulu, lalu saat di-scroll overlay menggelap & konten muncul ----
/** Hanya di-pin bila ada media; tanpa media, tahap "media jernih" akan berupa layar kosong. */
const heroPinned = Boolean(heroImage || heroVideo)
const heroSection = ref<HTMLElement | null>(null)
const heroStage = ref<HTMLElement | null>(null)
const heroProgress = useScrollProgress(heroSection, heroStage)
const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1)
/** Konten muncul di rentang progres 25%–75%. */
const heroContentProgress = computed(() => clamp01((heroProgress.value - 0.25) / 0.5))
const heroOverlayOpacity = computed(() => 0.25 + heroProgress.value * 0.75)
const scrollHintOpacity = computed(() => 1 - clamp01(heroProgress.value * 4))

/** Tombol WhatsApp melayang (di layout) baru muncul bersamaan dengan konten hero. */
const ui = useUiStore()
watch(
  () => !introReady.value || heroContentProgress.value < 0.5,
  (introActive) => (ui.heroIntroActive = introActive),
  { immediate: true },
)
onUnmounted(() => (ui.heroIntroActive = false))

/** Keunggulan produk KENCANA (isi mengacu situs resmi kencanaindonesia.co.id). */
const advantages = [
  {
    icon: 'pi pi-cog',
    title: 'SNI',
    lines: [
      'SNI Profil Rangka Baja Ringan No. 8399:2017',
      'SNI Baja Lembaran dan Gulungan Lapis Paduan Aluminium - Seng BjLAS No. 4096:2007/2019',
    ],
  },
  {
    icon: 'pi pi-desktop',
    title: 'TKDN',
    lines: [
      'Sebagai bentuk komitmen perusahaan dalam ekonomi Indonesia serta membangun kepercayaan dengan pemangku kepentingan dan konsumen.',
    ],
  },
  {
    icon: 'pi pi-file-check',
    title: 'MaxiCAD',
    lines: [
      'Program khusus yang dirancang untuk kuda kuda Baja Ringan KENCANA, guna menjamin keamanan dan efisiensi struktur.',
    ],
  },
  {
    icon: 'pi pi-verified',
    title: 'Garansi',
    lines: [
      'KENCANA menghadirkan produk berkualitas yang dijamin dengan garansi hingga *20 tahun.',
    ],
  },
]

const orderSteps = [
  { title: 'Pilih produk', text: 'Cari di katalog atau telusuri per kategori.' },
  { title: 'Tentukan jumlah', text: 'Atur jumlah di halaman produk dan lihat perkiraan totalnya.' },
  {
    title: 'Pesan via WhatsApp',
    text: 'Pesanan Anda otomatis tersusun dalam pesan ke Halo KENCANA.',
  },
  {
    title: 'Konfirmasi',
    text: 'Tim kami mengonfirmasi ketersediaan, ongkos kirim, dan harga akhir.',
  },
]

const faqs = [
  {
    question: 'Bagaimana cara memesan produk?',
    answer:
      'Buka halaman produk, tentukan jumlah, lalu tekan "Pesan via WhatsApp". Detail pesanan akan terisi otomatis dan tim kami akan membalas untuk konfirmasi.',
  },
  {
    question: 'Apakah harga di katalog sudah final?',
    answer:
      'Harga yang tercantum adalah harga satuan dan belum termasuk ongkos kirim. Harga akhir dan ketersediaan dikonfirmasi tim KENCANA saat Anda memesan.',
  },
  {
    question: 'Apakah produk KENCANA sudah ber-SNI?',
    answer:
      'Ya. Profil rangka baja ringan mengacu SNI 8399:2017 dan baja lapisnya mengacu SNI 4096.',
  },
  {
    question: 'Bagaimana menghubungi cabang terdekat?',
    answer: `Hubungi Halo KENCANA di ${COMPANY.whatsappDisplay}; tim kami akan mengarahkan Anda ke cabang terdekat.`,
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
    <SitePreloader @done="introReady = true" />

    <!-- ---- Hero ---- -->
    <!-- -mt-16: hero naik ke belakang header yang transparan di beranda. -->
    <!-- Di desktop (dan tanpa reduced-motion) section 200svh menahan layar hero selama 100svh scroll. -->
    <section
      ref="heroSection"
      data-header-over
      class="relative -mt-16"
      :class="{ 'lg:h-[200svh] lg:motion-reduce:h-auto': heroPinned }"
    >
      <div
        ref="heroStage"
        class="hero relative flex min-h-[100svh] flex-col overflow-hidden pt-16 font-jakarta text-white"
        :class="{
          'lg:sticky lg:top-0 lg:h-svh lg:motion-reduce:static lg:motion-reduce:h-auto': heroPinned,
        }"
      >
        <div
          v-if="heroImage || heroVideo"
          class="absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <video
            v-if="heroVideo"
            :src="heroVideo"
            :poster="heroImage"
            class="absolute inset-0 h-full w-full object-cover"
            autoplay
            muted
            loop
            playsinline
          />
          <div
            v-else
            class="hero-photo absolute inset-0"
            :style="{ backgroundImage: `url(${heroImage})` }"
          />
        </div>
        <div
          class="hero-overlay absolute inset-0"
          :style="{ opacity: heroOverlayOpacity }"
          aria-hidden="true"
        />

        <!-- Konten belum terlihat = tidak bisa diklik/difokus (inert). -->
        <div
          v-if="introReady"
          class="relative flex flex-1 flex-col"
          :style="{
            opacity: heroContentProgress,
            transform: `translateY(${(1 - heroContentProgress) * 40}px)`,
          }"
          :inert="heroContentProgress < 0.5 || undefined"
        >
          <div
            class="relative mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-4 py-12 sm:px-6 lg:py-16"
          >
            <div>
              <p class="animate-fade-up text-sm text-white/50">
                {{ COMPANY.name }} &middot; sejak {{ COMPANY.since }}
              </p>
              <h1
                class="mt-4 max-w-xl animate-fade-up text-4xl font-semibold leading-[1.1] tracking-tight [animation-delay:80ms] md:text-5xl lg:text-[3.5rem]"
              >
                Atap kokoh dimulai dari rangkanya.
              </h1>
              <p
                class="mt-5 max-w-md animate-fade-up text-base leading-relaxed text-white/60 [animation-delay:160ms]"
              >
                Rangka, reng, penutup atap, dan plafon baja ringan. Lihat harga dan stoknya, lalu
                pesan lewat WhatsApp.
              </p>

              <form
                class="search-bar mt-8 flex max-w-md animate-fade-up items-center rounded-lg bg-white p-1 text-surface-800 [animation-delay:240ms]"
                role="search"
                @submit.prevent="searchCatalog()"
              >
                <input
                  v-model="keyword"
                  type="search"
                  placeholder="Cari produk"
                  aria-label="Cari produk"
                  class="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-surface-400"
                />
                <button
                  type="submit"
                  class="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-primary-700"
                >
                  Cari
                </button>
              </form>
            </div>
          </div>

          <!-- Angka kepercayaan -->
          <dl
            class="relative mx-auto grid w-full max-w-7xl animate-fade-up grid-cols-2 border-t border-white/10 [animation-delay:480ms] lg:grid-cols-4"
          >
            <div
              v-for="stat in stats"
              :key="stat.label"
              class="stat flex flex-col-reverse px-4 py-6 sm:px-6"
            >
              <dt class="mt-1 text-sm text-white/55">{{ stat.label }}</dt>
              <dd class="text-3xl font-semibold tracking-tight sm:text-4xl">
                {{ stat.value }}<span class="text-primary-500">{{ stat.suffix }}</span>
              </dd>
            </div>
          </dl>
        </div>

        <!-- Petunjuk scroll: hanya saat hero ter-pin & belum di-scroll. -->
        <div
          v-if="heroPinned && scrollHintOpacity > 0"
          class="pointer-events-none absolute inset-x-0 bottom-8 hidden flex-col items-center gap-3 text-white motion-reduce:!hidden lg:flex"
          :style="{ opacity: scrollHintOpacity }"
          aria-hidden="true"
        >
          <span class="text-xs font-semibold tracking-[0.25em]">SCROLL KE BAWAH</span>
          <span class="flex h-9 w-5 justify-center rounded-full border-2 border-white/70 pt-1.5">
            <span class="h-2 w-1 animate-bounce rounded-full bg-white" />
          </span>
        </div>
      </div>
    </section>

    <!-- ---- Tentang & keunggulan ---- -->
    <section id="tentang" class="scroll-mt-20 bg-white">
      <div
        class="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[2fr_3fr] lg:gap-20 lg:py-24"
      >
        <!-- Kolom kiri tertahan saat daftar keunggulan di kanan di-scroll. -->
        <header v-reveal class="lg:sticky lg:top-28 lg:self-start">
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">Tentang</p>
          <h2
            class="mt-3 font-display text-5xl font-bold uppercase leading-[0.95] text-surface-900"
          >
            Kencana,
            <span class="block text-primary-600">ahlinya baja ringan</span>
          </h2>
          <p class="mt-6 max-w-md leading-relaxed text-surface-500">
            Sejak {{ COMPANY.since }}, {{ COMPANY.name }} memproduksi dan mendistribusikan baja
            ringan serta perlengkapan atap untuk rumah hingga bangunan komersial, dengan kantor
            pusat di Surabaya.
          </p>
          <p
            class="mt-8 inline-block bg-zinc-950 px-4 py-2 font-display text-xl font-bold uppercase tracking-wide text-white"
          >
            #TidakTipuTipu
          </p>
        </header>

        <ol class="border-t border-surface-200">
          <li
            v-for="(item, index) in advantages"
            :key="item.title"
            v-reveal
            :style="{ '--i': index }"
            class="group relative grid grid-cols-[auto_1fr] gap-x-6 border-b border-surface-200 py-8 sm:grid-cols-[auto_1fr_auto]"
          >
            <span
              class="absolute inset-y-0 left-0 w-0.5 origin-top scale-y-0 bg-primary-600 transition-transform duration-500 group-hover:scale-y-100"
              aria-hidden="true"
            />
            <span
              class="pl-4 font-display text-lg font-bold text-surface-300 transition-colors duration-300 group-hover:text-primary-600"
            >
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <div>
              <h3 class="font-display text-3xl font-bold uppercase text-surface-900">
                {{ item.title }}
              </h3>
              <p
                v-for="line in item.lines"
                :key="line"
                class="mt-2 max-w-lg text-sm leading-relaxed text-surface-500"
              >
                {{ line }}
              </p>
            </div>
            <span
              class="hidden h-12 w-12 items-center justify-center rounded-full border border-surface-200 text-surface-500 transition-colors duration-300 group-hover:border-primary-600 group-hover:bg-primary-600 group-hover:text-white sm:flex"
              aria-hidden="true"
            >
              <i :class="item.icon" class="text-lg" />
            </span>
          </li>
        </ol>
      </div>
    </section>

    <!-- ---- Produk terlaris ---- -->
    <section id="produk-terlaris" class="scroll-mt-20">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <header v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">Terlaris</p>
          <h2 class="mt-2 font-display text-4xl font-bold uppercase text-surface-900">
            Produk terlaris
          </h2>
        </header>

        <div v-if="loading" class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton v-for="n in BEST_SELLER_COUNT" :key="n" height="20rem" />
        </div>
        <EmptyState
          v-else-if="bestSellers.length === 0"
          class="mt-10"
          icon="pi pi-box"
          title="Belum ada produk"
          description="Produk yang sudah dipublikasikan akan tampil di sini."
        />
        <div v-else class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <ProductCard
            v-for="(product, index) in bestSellers"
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

    <!-- ---- Katalog PDF (buku) ---- -->
    <section id="katalog-pdf" class="scroll-mt-20 overflow-hidden bg-zinc-950 text-white">
      <div
        class="mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_auto] lg:py-24"
      >
        <div v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-400">
            Katalog {{ new Date().getFullYear() }}
          </p>
          <h2 class="mt-3 font-display text-5xl font-bold uppercase leading-[0.95]">
            Semua produk,
            <span class="block text-primary-500">dalam satu buku</span>
          </h2>
          <p class="mt-6 max-w-md leading-relaxed text-zinc-400">
            Unduh katalog PDF berisi seluruh produk beserta harganya, tersusun per kategori. Mudah
            dibagikan ke tukang, mandor, atau rekan proyek lewat WhatsApp.
          </p>
          <dl class="mt-8 flex gap-10">
            <div class="flex flex-col-reverse">
              <dt class="text-sm text-zinc-500">Produk</dt>
              <dd class="font-display text-4xl font-bold">{{ shownProducts }}</dd>
            </div>
            <div class="flex flex-col-reverse">
              <dt class="text-sm text-zinc-500">Kategori</dt>
              <dd class="font-display text-4xl font-bold">{{ shownCategories }}</dd>
            </div>
          </dl>
          <div class="mt-10 flex flex-wrap items-center gap-6">
            <Button
              as="a"
              :href="CATALOG_PDF_URL"
              label="Unduh Katalog PDF"
              icon="pi pi-download"
              class="btn-shine btn-neon"
            />
            <RouterLink
              :to="{ name: 'catalog' }"
              class="text-sm font-semibold text-zinc-300 transition-colors hover:text-white"
            >
              Lihat katalog online <i class="pi pi-arrow-right ml-1 text-xs" />
            </RouterLink>
          </div>
        </div>

        <CatalogBook class="mx-auto" :categories="categories" />
      </div>
    </section>

    <!-- ---- Cara pesan ---- -->
    <section id="cara-pesan" class="scroll-mt-20 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <header v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">
            Cara pesan
          </p>
          <h2 class="mt-2 font-display text-4xl font-bold uppercase text-surface-900">
            Pesan dalam 4 langkah
          </h2>
        </header>
        <ol class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <li
            v-for="(step, index) in orderSteps"
            :key="step.title"
            v-reveal
            :style="{ '--i': index }"
            class="relative border-t-2 border-surface-200 pt-5"
          >
            <span
              class="absolute -top-px left-0 h-0.5 w-12 -translate-y-px bg-primary-500"
              aria-hidden="true"
            />
            <span class="font-display text-4xl font-bold text-primary-500">
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <h3 class="mt-2 font-display text-xl font-bold uppercase text-surface-900">
              {{ step.title }}
            </h3>
            <p class="mt-1 text-sm leading-relaxed text-surface-500">{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ---- FAQ ---- -->
    <section id="faq" class="scroll-mt-20">
      <div
        class="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:py-20"
      >
        <header v-reveal>
          <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-500">FAQ</p>
          <h2 class="mt-2 font-display text-4xl font-bold uppercase text-surface-900">
            Pertanyaan yang sering diajukan
          </h2>
          <p class="mt-4 text-surface-500">Belum terjawab? Tanyakan langsung ke Halo KENCANA.</p>
          <Button
            as="a"
            :href="whatsappUrl()"
            target="_blank"
            rel="noopener"
            label="Tanya via WhatsApp"
            icon="pi pi-whatsapp"
            severity="secondary"
            variant="outlined"
            class="!mt-6 !rounded-full"
          />
        </header>
        <Accordion v-reveal :value="['0']" multiple>
          <AccordionPanel v-for="(item, index) in faqs" :key="item.question" :value="String(index)">
            <AccordionHeader class="!font-semibold">{{ item.question }}</AccordionHeader>
            <AccordionContent>
              <p class="leading-relaxed text-surface-600">{{ item.answer }}</p>
            </AccordionContent>
          </AccordionPanel>
        </Accordion>
      </div>
    </section>

    <!-- ---- Kontak ---- -->
    <section id="kontak" class="scroll-mt-20 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div
          v-reveal
          class="relative grid gap-10 overflow-hidden rounded-2xl bg-zinc-950 p-8 text-white sm:p-12 lg:grid-cols-[1.3fr_1fr]"
        >
          <RoofTruss
            class="pointer-events-none absolute -right-16 -bottom-10 hidden w-[28rem] opacity-20 lg:block"
          />
          <div class="relative">
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-400">Kontak</p>
            <h2 class="mt-2 font-display text-4xl font-bold uppercase sm:text-5xl">
              Siap memulai proyek Anda?
            </h2>
            <p class="mt-4 max-w-lg text-zinc-400">
              Konsultasikan kebutuhan atap dan dapatkan penawaran dari tim KENCANA lewat WhatsApp.
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <Button
                as="a"
                :href="whatsappUrl()"
                target="_blank"
                rel="noopener"
                label="Chat Halo KENCANA"
                icon="pi pi-whatsapp"
                class="btn-shine btn-neon"
              />
              <Button
                as="router-link"
                :to="{ name: 'catalog' }"
                label="Lihat Katalog"
                severity="secondary"
                variant="outlined"
                class="!rounded-full !border-zinc-700 !text-white hover:!border-primary-500"
              />
            </div>
          </div>

          <dl class="relative space-y-5 text-sm">
            <div class="flex gap-3">
              <i class="pi pi-whatsapp mt-0.5 text-primary-400" />
              <div>
                <dt class="text-xs uppercase tracking-[0.2em] text-zinc-500">Halo KENCANA</dt>
                <dd class="mt-1 text-base font-semibold">
                  <a
                    :href="whatsappUrl()"
                    target="_blank"
                    rel="noopener"
                    class="hover:text-primary-400"
                  >
                    {{ COMPANY.whatsappDisplay }}
                  </a>
                </dd>
              </div>
            </div>
            <div class="flex gap-3">
              <i class="pi pi-map-marker mt-0.5 text-primary-400" />
              <div>
                <dt class="text-xs uppercase tracking-[0.2em] text-zinc-500">Kantor pusat</dt>
                <dd class="mt-1">
                  <a :href="MAPS_URL" target="_blank" rel="noopener" class="hover:text-primary-400">
                    {{ COMPANY.name }}<br />{{ COMPANY.address }}
                  </a>
                </dd>
              </div>
            </div>
            <div class="flex gap-3">
              <i class="pi pi-share-alt mt-0.5 text-primary-400" />
              <div>
                <dt class="text-xs uppercase tracking-[0.2em] text-zinc-500">Media sosial</dt>
                <dd class="mt-2 flex gap-2">
                  <a
                    v-for="social in COMPANY.socials"
                    :key="social.label"
                    :href="social.url"
                    target="_blank"
                    rel="noopener"
                    :aria-label="social.label"
                    class="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 transition-colors hover:border-primary-500 hover:text-primary-400"
                  >
                    <i :class="social.icon" />
                  </a>
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.search-bar {
  transition: box-shadow 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.search-bar:focus-within {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--p-primary-500) 60%, transparent);
}
</style>
