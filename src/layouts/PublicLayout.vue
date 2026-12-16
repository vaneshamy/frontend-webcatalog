<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'

import BrandMark from '@/components/common/BrandMark.vue'
import WhatsAppWidget from '@/components/catalog/WhatsAppWidget.vue'
import { COMPANY, MAPS_URL, whatsappUrl } from '@/lib/company'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useUiStore } from '@/stores/ui'

interface NavItem {
  label: string
  to: RouteLocationRaw
  isActive: () => boolean
}

const auth = useAuthStore()
const cart = useCartStore()
const ui = useUiStore()
const route = useRoute()
const year = new Date().getFullYear()

const onHome = (hash = '') => route.name === 'home' && route.hash === hash
const navItems: NavItem[] = [
  { label: 'Beranda', to: { name: 'home' }, isActive: () => onHome() },
  {
    label: 'Katalog',
    to: { name: 'catalog' },
    isActive: () => route.name === 'catalog' || route.name === 'product-detail',
  },
  {
    label: 'Cara Pesan',
    to: { name: 'home', hash: '#cara-pesan' },
    isActive: () => onHome('#cara-pesan'),
  },
  { label: 'Tentang', to: { name: 'home', hash: '#tentang' }, isActive: () => onHome('#tentang') },
  { label: 'Kontak', to: { name: 'home', hash: '#kontak' }, isActive: () => onHome('#kontak') },
]

const adminLink = computed(() =>
  auth.isLoggedIn
    ? { to: { name: 'admin-dashboard' }, label: 'Dashboard admin', icon: 'pi pi-th-large' }
    : { to: { name: 'login' }, label: 'Login admin', icon: 'pi pi-user' },
)

/** Tinggi header (h-16); juga toleransi beda 100svh vs innerHeight di browser mobile. */
const HEADER_HEIGHT = 64

// Header diberi latar setelah halaman di-scroll; bila halaman punya section [data-header-over]
// (hero ter-pin di beranda), header tetap transparan selama hero masih memenuhi layar.
const scrolled = ref(false)
function onScroll() {
  const heroSection = document.querySelector('[data-header-over]')
  scrolled.value = heroSection
    ? heroSection.getBoundingClientRect().bottom < window.innerHeight - HEADER_HEIGHT
    : window.scrollY > 8
}

// Di atas hero beranda, header transparan & berteks putih; solid kembali saat di-scroll.
const overHero = computed(() => route.name === 'home' && !scrolled.value)

// ---- Garis bawah merah yang bergeser ke menu aktif / yang disorot ----
const navEl = ref<HTMLElement | null>(null)
const hoveredIndex = ref<number | null>(null)
const indicator = ref({ left: 0, width: 0, visible: false })

function placeIndicator() {
  const links = navEl.value?.querySelectorAll<HTMLElement>('[data-nav-link]')
  const index = hoveredIndex.value ?? navItems.findIndex((item) => item.isActive())
  const link = index >= 0 ? links?.[index] : undefined
  if (!link) {
    indicator.value = { ...indicator.value, visible: false }
    return
  }
  // 12px = padding horizontal tautan, agar garis selebar teksnya.
  indicator.value = { left: link.offsetLeft + 12, width: link.offsetWidth - 24, visible: true }
}

watch([hoveredIndex, () => route.fullPath], () => nextTick(placeIndicator))

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', placeIndicator)
  // Tunggu font web selesai dimuat agar lebar tautan sudah final.
  document.fonts.ready.then(placeIndicator)
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', placeIndicator)
})

// Drawer mobile tertutup otomatis setiap pindah halaman/section.
const menuOpen = ref(false)
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
)
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header
      class="sticky top-0 z-30 border-b font-jakarta transition-[background-color,box-shadow,border-color] duration-500"
      :class="
        overHero
          ? 'border-transparent bg-transparent text-white'
          : 'border-surface-200 bg-white/90 text-surface-800 shadow-sm backdrop-blur-md'
      "
    >
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink :to="{ name: 'home' }" aria-label="KENCANA, ke beranda">
          <BrandMark :white="overHero" />
        </RouterLink>

        <nav
          ref="navEl"
          class="relative hidden items-center lg:flex"
          aria-label="Navigasi utama"
          @mouseleave="hoveredIndex = null"
        >
          <RouterLink
            v-for="(item, index) in navItems"
            :key="item.label"
            :to="item.to"
            data-nav-link
            class="px-3 py-2 text-sm font-medium transition-colors duration-300"
            :class="
              item.isActive() || hoveredIndex === index
                ? overHero
                  ? 'text-white'
                  : 'text-surface-900'
                : overHero
                  ? 'text-white/70'
                  : 'text-surface-500'
            "
            :aria-current="item.isActive() ? 'page' : undefined"
            @mouseenter="hoveredIndex = index"
          >
            {{ item.label }}
          </RouterLink>
          <span
            class="nav-indicator absolute bottom-0 h-0.5 rounded-full bg-primary-600"
            :style="{
              transform: `translateX(${indicator.left}px)`,
              width: `${indicator.width}px`,
              opacity: indicator.visible ? 1 : 0,
            }"
            aria-hidden="true"
          />
        </nav>

        <div class="flex items-center gap-1">
          <RouterLink
            v-tooltip.bottom="'Cari produk'"
            :to="{ name: 'catalog' }"
            class="flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200"
            :class="overHero ? 'hover:bg-white/10' : 'hover:bg-surface-100'"
            aria-label="Cari produk"
          >
            <i class="pi pi-search" />
          </RouterLink>
          <RouterLink
            v-tooltip.bottom="'Keranjang'"
            :to="{ name: 'cart' }"
            class="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200"
            :class="overHero ? 'hover:bg-white/10' : 'hover:bg-surface-100'"
            :aria-label="cart.count > 0 ? `Keranjang, ${cart.count} produk` : 'Keranjang'"
          >
            <i class="pi pi-shopping-cart" />
            <span
              v-if="cart.count > 0"
              class="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold leading-none text-white"
              aria-hidden="true"
            >
              {{ cart.count > 99 ? '99+' : cart.count }}
            </span>
          </RouterLink>
          <RouterLink
            v-tooltip.bottom="adminLink.label"
            :to="adminLink.to"
            class="hidden h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 sm:flex"
            :class="overHero ? 'hover:bg-white/10' : 'hover:bg-surface-100'"
            :aria-label="adminLink.label"
          >
            <i :class="adminLink.icon" />
          </RouterLink>
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 lg:!hidden"
            :class="overHero ? 'hover:bg-white/10' : 'hover:bg-surface-100'"
            aria-label="Buka menu"
            :aria-expanded="menuOpen"
            @click="menuOpen = true"
          >
            <i class="pi pi-bars" />
          </button>
        </div>
      </div>
    </header>

    <Drawer v-model:visible="menuOpen" position="right" class="!w-80 font-jakarta" header=" ">
      <template #header>
        <BrandMark />
      </template>
      <nav class="flex flex-col" aria-label="Navigasi utama">
        <RouterLink
          v-for="(item, index) in navItems"
          :key="item.label"
          :to="item.to"
          class="stagger flex animate-fade-up items-center justify-between rounded-lg px-3 py-3 text-base font-medium transition-colors hover:bg-surface-100"
          :class="item.isActive() ? 'text-primary-600' : 'text-surface-700'"
          :style="{ '--i': index }"
        >
          {{ item.label }}
          <i class="pi pi-angle-right text-sm" />
        </RouterLink>
      </nav>
      <div class="mt-6 space-y-2 border-t border-surface-200 pt-6">
        <Button
          as="a"
          :href="whatsappUrl()"
          target="_blank"
          rel="noopener"
          label="Chat Halo KENCANA"
          icon="pi pi-whatsapp"
          class="w-full !rounded-xl !border-[#25D366] !bg-[#25D366]"
        />
        <Button
          as="router-link"
          :to="adminLink.to"
          :label="adminLink.label"
          :icon="adminLink.icon"
          severity="secondary"
          variant="outlined"
          class="w-full !rounded-xl"
        />
      </div>
    </Drawer>

    <main
      class="w-full flex-1"
      :class="{ 'mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8': !route.meta.fullBleed }"
    >
      <!-- Key = nama route, bukan fullPath: ganti filter (query) tidak memicu transisi ulang. -->
      <RouterView v-slot="{ Component, route: viewRoute }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="viewRoute.name" />
        </Transition>
      </RouterView>
    </main>

    <footer class="bg-zinc-950 text-zinc-400">
      <div
        class="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.2fr_1fr_auto]"
      >
        <div>
          <BrandMark dark />
          <p class="mt-4 max-w-sm text-sm leading-relaxed">
            Katalog produk baja ringan dan perlengkapan atap {{ COMPANY.name }}.
          </p>
        </div>
        <address class="space-y-2 text-sm not-italic">
          <a
            :href="whatsappUrl()"
            target="_blank"
            rel="noopener"
            class="flex items-center gap-2 transition-colors hover:text-primary-400"
          >
            <i class="pi pi-whatsapp" /> Halo KENCANA {{ COMPANY.whatsappDisplay }}
          </a>
          <a
            :href="MAPS_URL"
            target="_blank"
            rel="noopener"
            class="flex items-start gap-2 transition-colors hover:text-primary-400"
          >
            <i class="pi pi-map-marker mt-0.5" /> {{ COMPANY.address }}
          </a>
          <span class="flex gap-3 pt-2">
            <a
              v-for="social in COMPANY.socials"
              :key="social.label"
              :href="social.url"
              target="_blank"
              rel="noopener"
              :aria-label="social.label"
              class="transition-colors hover:text-primary-400"
            >
              <i :class="social.icon" />
            </a>
          </span>
        </address>
        <nav class="grid grid-cols-2 gap-x-10 gap-y-2 text-sm" aria-label="Navigasi footer">
          <RouterLink
            v-for="item in navItems"
            :key="item.label"
            :to="item.to"
            class="transition-colors hover:text-primary-400"
          >
            {{ item.label }}
          </RouterLink>
        </nav>
      </div>
      <div class="border-t border-white/10">
        <p class="mx-auto max-w-7xl px-4 py-5 text-xs sm:px-6">© {{ year }} {{ COMPANY.name }}</p>
      </div>
    </footer>

    <WhatsAppWidget :visible="!ui.heroIntroActive && !ui.buyBarActive" />
  </div>
</template>

<style scoped>
.nav-indicator {
  left: 0;
  transition:
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.45s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.3s ease;
}
</style>
