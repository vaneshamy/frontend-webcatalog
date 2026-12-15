<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import { useToast } from 'primevue/usetoast'

import AdminNav from '@/components/AdminNav.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const toast = useToast()

const drawerOpen = ref(false)
const loggingOut = ref(false)

// Tutup menu mobile setiap pindah halaman.
watch(
  () => route.fullPath,
  () => (drawerOpen.value = false),
)

onMounted(() => {
  // 401 ditangani interceptor (redirect ke login); error lain sudah ditampilkan sebagai toast.
  auth.fetchUser().catch(() => {})
})

async function logout() {
  loggingOut.value = true
  await auth.logout()
  loggingOut.value = false
  toast.add({ severity: 'success', summary: 'Berhasil logout', life: 2500 })
  await router.push({ name: 'login' })
}
</script>

<template>
  <div class="min-h-screen bg-surface-50 lg:pl-64">
    <aside class="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
      <AdminNav />
    </aside>

    <Drawer
      v-model:visible="drawerOpen"
      class="!w-64"
      :pt="{
        root: { class: '!border-0' },
        header: { class: '!hidden' },
        content: { class: '!p-0' },
      }"
    >
      <AdminNav />
    </Drawer>

    <div class="flex min-h-screen flex-col">
      <header
        class="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-surface-200 bg-white/90 px-4 backdrop-blur-md sm:px-6"
      >
        <Button
          class="lg:!hidden"
          icon="pi pi-bars"
          text
          rounded
          severity="secondary"
          aria-label="Buka menu"
          @click="drawerOpen = true"
        />
        <Transition name="page" mode="out-in">
          <h1
            :key="String(route.meta.title)"
            class="truncate font-display text-2xl font-bold uppercase tracking-wide text-surface-900"
          >
            {{ route.meta.title }}
          </h1>
        </Transition>

        <div class="ml-auto flex items-center gap-3">
          <span class="hidden items-center gap-2 text-sm text-surface-600 sm:flex">
            <span
              class="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950 font-display text-base font-bold text-primary-500"
            >
              {{ (auth.user?.name ?? 'Admin').charAt(0).toUpperCase() }}
            </span>
            {{ auth.user?.name ?? 'Admin' }}
          </span>
          <Button
            label="Logout"
            icon="pi pi-sign-out"
            size="small"
            severity="secondary"
            variant="outlined"
            class="!rounded-full"
            :loading="loggingOut"
            @click="logout"
          />
        </div>
      </header>

      <main class="flex-1 p-4 sm:p-6">
        <RouterView v-slot="{ Component, route: current }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="current.name" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>
