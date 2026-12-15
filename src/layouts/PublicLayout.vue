<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'

import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'

interface NavItem {
  label: string
  to: RouteLocationRaw
  isActive: () => boolean
}

const auth = useAuthStore()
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
    label: 'Kategori',
    to: { name: 'home', hash: '#kategori' },
    isActive: () => onHome('#kategori'),
  },
  {
    label: 'Produk Terbaru',
    to: { name: 'home', hash: '#produk-terbaru' },
    isActive: () => onHome('#produk-terbaru'),
  },
  { label: 'Tentang', to: { name: 'home', hash: '#tentang' }, isActive: () => onHome('#tentang') },
]

// Header diberi bayangan setelah halaman di-scroll.
const scrolled = ref(false)
const onScroll = () => (scrolled.value = window.scrollY > 8)
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))

// Menu mobile tertutup otomatis setiap pindah halaman/section.
const menuOpen = ref(false)
watch(
  () => route.fullPath,
  () => (menuOpen.value = false),
)
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header
      class="sticky top-0 z-30 border-b bg-white/90 backdrop-blur-md transition-shadow duration-300"
      :class="scrolled || menuOpen ? 'border-surface-200 shadow-sm' : 'border-transparent'"
    >
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink :to="{ name: 'home' }">
          <BrandMark />
        </RouterLink>

        <nav class="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
          <RouterLink
            v-for="item in navItems"
            :key="item.label"
            :to="item.to"
            class="nav-link"
            :class="{ 'is-active': item.isActive() }"
            :aria-current="item.isActive() ? 'page' : undefined"
          >
            {{ item.label }}
          </RouterLink>
        </nav>

        <div class="flex items-center gap-2">
          <Button
            v-if="auth.isLoggedIn"
            as="router-link"
            :to="{ name: 'admin-dashboard' }"
            label="Dashboard"
            icon="pi pi-th-large"
            size="small"
            class="btn-shine btn-neon"
          />
          <Button
            v-else
            as="router-link"
            :to="{ name: 'login' }"
            label="Login Admin"
            icon="pi pi-sign-in"
            size="small"
            severity="secondary"
            variant="outlined"
            class="!rounded-full"
          />
          <Button
            :icon="menuOpen ? 'pi pi-times' : 'pi pi-bars'"
            severity="secondary"
            text
            rounded
            class="lg:!hidden"
            :aria-label="menuOpen ? 'Tutup menu' : 'Buka menu'"
            :aria-expanded="menuOpen"
            aria-controls="mobile-nav"
            @click="menuOpen = !menuOpen"
          />
        </div>
      </div>

      <Transition name="menu">
        <nav
          v-if="menuOpen"
          id="mobile-nav"
          class="border-t border-surface-200 bg-white lg:hidden"
          aria-label="Navigasi utama"
        >
          <div class="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6">
            <RouterLink
              v-for="(item, index) in navItems"
              :key="item.label"
              :to="item.to"
              class="stagger flex animate-fade-up items-center justify-between rounded-md px-3 py-3 font-display text-lg font-semibold uppercase tracking-wide transition-colors hover:bg-surface-100"
              :class="item.isActive() ? 'text-primary-500' : 'text-surface-700'"
              :style="{ '--i': index }"
            >
              {{ item.label }}
              <i class="pi pi-angle-right text-sm" />
            </RouterLink>
          </div>
        </nav>
      </Transition>
    </header>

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
      <div class="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-[1fr_auto] sm:px-6">
        <div>
          <BrandMark dark />
          <p class="mt-4 max-w-sm text-sm leading-relaxed">
            Katalog produk baja ringan dan perlengkapan atap PT Kencana Maju Bersama.
          </p>
        </div>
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
        <p class="mx-auto max-w-7xl px-4 py-5 text-xs sm:px-6">
          © {{ year }} PT Kencana Maju Bersama
        </p>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.nav-link {
  position: relative;
  padding: 0.5rem 0.85rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--p-surface-600);
  transition: color 0.2s ease;
}
.nav-link::after {
  content: '';
  position: absolute;
  inset-inline: 0.85rem;
  bottom: 0.15rem;
  height: 2px;
  background: var(--p-primary-500);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.25s ease;
}
.nav-link:hover,
.nav-link.is-active {
  color: var(--p-surface-900);
}
.nav-link:hover::after,
.nav-link.is-active::after {
  transform: scaleX(1);
}

.menu-enter-active,
.menu-leave-active {
  transition: opacity 0.2s ease;
}
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
}
</style>
