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
      class="flex h-16 shrink-0 flex-col justify-center border-b border-surface-200 px-6 leading-none"
    >
      <span class="text-xl font-extrabold tracking-wide text-primary">KENCANA</span>
      <span class="text-[10px] font-semibold uppercase tracking-[0.2em] text-surface-500">
        Admin Dashboard
      </span>
    </RouterLink>

    <nav class="flex-1 space-y-1 p-3" aria-label="Menu admin">
      <RouterLink
        v-for="item in items"
        :key="item.to"
        :to="{ name: item.to }"
        :aria-current="isActive(item.routes) ? 'page' : undefined"
        class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
        :class="
          isActive(item.routes)
            ? 'bg-primary-50 text-primary-700'
            : 'text-surface-600 hover:bg-surface-100 hover:text-surface-900'
        "
      >
        <i :class="item.icon" />
        {{ item.label }}
      </RouterLink>
    </nav>

    <div class="border-t border-surface-200 p-3">
      <a
        href="/"
        target="_blank"
        rel="noopener"
        class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-surface-600 hover:bg-surface-100"
      >
        <i class="pi pi-external-link" />
        Lihat Katalog
      </a>
    </div>
  </div>
</template>
