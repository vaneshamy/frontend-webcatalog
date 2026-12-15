<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

const items = [
  { label: 'Dashboard', icon: 'pi pi-th-large', to: 'admin-dashboard', routes: ['admin-dashboard'] },
  { label: 'Kategori', icon: 'pi pi-tags', to: 'admin-categories', routes: ['admin-categories'] },
  {
    label: 'Produk',
    icon: 'pi pi-box',
    to: 'admin-products',
    // Halaman tambah/ubah produk tetap menyorot menu Produk.
    routes: ['admin-products', 'admin-product-create', 'admin-product-edit'],
  },
]

const isActive = (routes: string[]) => routes.includes(String(route.name))
</script>

<template>
  <div class="flex h-full flex-col">
    <RouterLink
      :to="{ name: 'admin-dashboard' }"
      class="group flex h-16 shrink-0 items-center gap-2.5 border-b border-surface-200 px-5"
    >
      <span
        class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shadow-md shadow-primary-500/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
      >
        <i class="pi pi-home" />
      </span>
      <span class="flex flex-col leading-none">
        <span class="text-xl font-extrabold tracking-wide text-primary">KENCANA</span>
        <span class="text-[10px] font-semibold uppercase tracking-[0.2em] text-surface-500">
          Admin Dashboard
        </span>
      </span>
    </RouterLink>

    <nav class="flex-1 space-y-1 p-3" aria-label="Menu admin">
      <RouterLink
        v-for="item in items"
        :key="item.to"
        :to="{ name: item.to }"
        :aria-current="isActive(item.routes) ? 'page' : undefined"
        class="group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200"
        :class="
          isActive(item.routes)
            ? 'bg-primary-50 text-primary-700'
            : 'text-surface-600 hover:translate-x-1 hover:bg-surface-100 hover:text-surface-900'
        "
      >
        <!-- Penanda menu aktif -->
        <span
          class="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-all duration-300"
          :class="isActive(item.routes) ? 'opacity-100' : 'h-0 opacity-0'"
        />
        <i :class="item.icon" class="transition-transform duration-200 group-hover:scale-110" />
        {{ item.label }}
      </RouterLink>
    </nav>

    <div class="border-t border-surface-200 p-3">
      <a
        href="/"
        target="_blank"
        rel="noopener"
        class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-surface-600 transition-all duration-200 hover:translate-x-1 hover:bg-surface-100 hover:text-primary"
      >
        <i class="pi pi-external-link" />
        Lihat Katalog
      </a>
    </div>
  </div>
</template>
