<script setup lang="ts">
import Button from 'primevue/button'

import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const year = new Date().getFullYear()
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="sticky top-0 z-20 border-b border-surface-200 bg-white/90 backdrop-blur">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink :to="{ name: 'catalog' }" class="flex flex-col leading-none">
          <span class="text-2xl font-extrabold tracking-wide text-primary">KENCANA</span>
          <span class="text-[10px] font-semibold uppercase tracking-[0.2em] text-surface-500">
            Katalog Produk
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
      <RouterView />
    </main>

    <footer class="border-t border-surface-200 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-5 text-center text-sm text-surface-500 sm:px-6">
        © {{ year }} PT Kencana Maju Bersama
      </div>
    </footer>
  </div>
</template>
