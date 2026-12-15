<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import Button from 'primevue/button'

import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const year = new Date().getFullYear()

// Header diberi bayangan setelah halaman di-scroll.
const scrolled = ref(false)
const onScroll = () => (scrolled.value = window.scrollY > 8)
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header
      class="sticky top-0 z-20 border-b bg-white/80 backdrop-blur-md transition-shadow duration-300"
      :class="scrolled ? 'border-surface-200 shadow-sm' : 'border-transparent'"
    >
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink :to="{ name: 'catalog' }" class="group flex items-center gap-2.5">
          <span
            class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shadow-md shadow-primary-500/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
          >
            <i class="pi pi-home" />
          </span>
          <span class="flex flex-col leading-none">
            <span class="text-xl font-extrabold tracking-wide text-primary">KENCANA</span>
            <span class="text-[10px] font-semibold uppercase tracking-[0.2em] text-surface-500">
              Katalog Produk
            </span>
          </span>
        </RouterLink>

        <Button
          v-if="auth.isLoggedIn"
          as="router-link"
          :to="{ name: 'admin-dashboard' }"
          label="Dashboard"
          icon="pi pi-th-large"
          size="small"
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
        />
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <!-- Key = nama route, bukan fullPath: ganti filter (query) tidak memicu transisi ulang. -->
      <RouterView v-slot="{ Component, route }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.name" />
        </Transition>
      </RouterView>
    </main>

    <footer class="border-t border-surface-200 bg-white">
      <div
        class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-sm text-surface-500 sm:flex-row sm:px-6"
      >
        <span>© {{ year }} PT Kencana Maju Bersama</span>
        <span class="font-medium text-primary">Ahlinya Baja Ringan</span>
      </div>
    </footer>
  </div>
</template>
