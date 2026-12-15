<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import Button from 'primevue/button'

import BrandMark from '@/components/BrandMark.vue'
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
      class="sticky top-0 z-20 border-b bg-white/90 backdrop-blur-md transition-shadow duration-300"
      :class="scrolled ? 'border-surface-200 shadow-sm' : 'border-transparent'"
    >
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink :to="{ name: 'catalog' }">
          <BrandMark />
        </RouterLink>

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

    <footer class="bg-zinc-950 text-zinc-400">
      <div
        class="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6"
      >
        <BrandMark dark />
        <span class="text-sm">© {{ year }} PT Kencana Maju Bersama</span>
      </div>
    </footer>
  </div>
</template>
