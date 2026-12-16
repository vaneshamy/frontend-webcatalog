<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import Popover from 'primevue/popover'
import { useToast } from 'primevue/usetoast'

import AdminNav from '@/components/admin/AdminNav.vue'
import PageLoadingOverlay from '@/components/admin/PageLoadingOverlay.vue'
import { useAuthStore } from '@/stores/auth'
import { useStockAlertsStore } from '@/stores/stockAlerts'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const toast = useToast()

const stockAlerts = useStockAlertsStore()

const drawerOpen = ref(false)
const loggingOut = ref(false)
const alertPanel = ref<InstanceType<typeof Popover> | null>(null)

// Setiap pindah halaman: tutup menu mobile & panel notifikasi, lalu perbarui notifikasi stok.
watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false
    alertPanel.value?.hide()
    stockAlerts.refresh()
  },
)

onMounted(() => {
  // 401 ditangani interceptor (redirect ke login); error lain sudah ditampilkan sebagai toast.
  auth.fetchUser().catch(() => {})
  stockAlerts.refresh()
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
          <button
            type="button"
            class="relative flex h-9 w-9 items-center justify-center rounded-full text-surface-600 transition-colors hover:bg-surface-100 hover:text-surface-900"
            :aria-label="`Notifikasi stok: ${stockAlerts.alerts?.meta.total ?? 0} produk`"
            aria-haspopup="true"
            @click="alertPanel?.toggle($event)"
          >
            <i class="pi pi-bell text-lg" />
            <span
              v-if="stockAlerts.alerts?.meta.total"
              class="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-white"
              :class="stockAlerts.alerts.meta.out_of_stock ? 'bg-red-600' : 'bg-amber-500'"
            >
              {{ stockAlerts.alerts.meta.total > 99 ? '99+' : stockAlerts.alerts.meta.total }}
            </span>
          </button>
          <Popover ref="alertPanel" :pt="{ content: { class: '!p-0' } }">
            <div class="w-80 max-w-[calc(100vw-2rem)]">
              <div class="border-b border-surface-200 px-4 py-3">
                <p class="font-semibold text-surface-900">Notifikasi stok</p>
                <p class="text-xs text-surface-500">
                  Produk Published dengan stok habis atau ≤
                  {{ stockAlerts.alerts?.meta.threshold ?? 10 }}
                </p>
              </div>
              <p
                v-if="!stockAlerts.alerts?.data.length"
                class="flex items-center gap-2 px-4 py-6 text-sm text-surface-500"
              >
                <i class="pi pi-check-circle text-green-600" />
                Semua produk di katalog stoknya aman.
              </p>
              <ul v-else class="max-h-80 divide-y divide-surface-100 overflow-y-auto">
                <li v-for="item in stockAlerts.alerts.data" :key="item.id">
                  <RouterLink
                    :to="{
                      name: 'admin-product-detail',
                      params: { id: item.id },
                      query: { 'ubah-stok': '1' },
                    }"
                    class="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-50"
                  >
                    <i
                      class="pi text-sm"
                      :class="
                        item.stock === 0
                          ? 'pi-times-circle text-red-600'
                          : 'pi-exclamation-triangle text-amber-500'
                      "
                    />
                    <span class="min-w-0 flex-1 truncate text-sm text-surface-800">
                      {{ item.name }}
                    </span>
                    <span
                      class="shrink-0 text-xs font-semibold"
                      :class="item.stock === 0 ? 'text-red-600' : 'text-amber-600'"
                    >
                      {{ item.stock === 0 ? 'Habis' : `Sisa ${item.stock}` }}
                    </span>
                  </RouterLink>
                </li>
              </ul>
              <div
                v-if="stockAlerts.alerts?.data.length"
                class="flex gap-4 border-t border-surface-200 px-4 py-2.5 text-xs font-medium"
              >
                <RouterLink
                  :to="{ name: 'admin-products', query: { status: 'published', stock: 'out' } }"
                  class="text-red-600 hover:underline"
                >
                  Semua stok habis
                </RouterLink>
                <RouterLink
                  :to="{ name: 'admin-products', query: { status: 'published', stock: 'low' } }"
                  class="text-amber-600 hover:underline"
                >
                  Semua stok menipis
                </RouterLink>
              </div>
            </div>
          </Popover>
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
            aria-label="Logout"
            icon="pi pi-sign-out"
            :pt="{ label: { class: 'hidden sm:inline' } }"
            size="small"
            severity="secondary"
            variant="outlined"
            class="!rounded-full"
            :loading="loggingOut"
            @click="logout"
          />
        </div>
      </header>

      <main class="relative flex-1 p-4 sm:p-6">
        <PageLoadingOverlay />
        <RouterView v-slot="{ Component, route: current }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="current.name" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>
