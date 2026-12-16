<script setup lang="ts">
import { useRoute } from 'vue-router'

import { CATALOG_PDF_URL } from '@/api/catalog'
import BrandMark from '@/components/common/BrandMark.vue'

const route = useRoute()

const items = [
  {
    label: 'Dashboard',
    icon: 'pi pi-th-large',
    to: 'admin-dashboard',
    routes: ['admin-dashboard'],
  },
  {
    label: 'Kategori',
    icon: 'pi pi-tags',
    to: 'admin-categories',
    routes: ['admin-categories', 'admin-category-detail'],
  },
  {
    label: 'Produk',
    icon: 'pi pi-box',
    to: 'admin-products',
    // Halaman detail/tambah/ubah produk tetap menyorot menu Produk.
    routes: [
      'admin-products',
      'admin-product-detail',
      'admin-product-create',
      'admin-product-edit',
    ],
  },
  {
    label: 'Pesanan',
    icon: 'pi pi-receipt',
    to: 'admin-orders',
    routes: ['admin-orders', 'admin-order-create', 'admin-order-detail', 'admin-order-edit'],
  },
]

const isActive = (routes: string[]) => routes.includes(String(route.name))
</script>

<template>
  <div class="relative flex h-full flex-col overflow-hidden bg-zinc-950 text-zinc-400">
    <RouterLink
      :to="{ name: 'admin-dashboard' }"
      class="flex h-16 shrink-0 items-center border-b border-white/10 px-6"
    >
      <BrandMark dark caption="Admin Dashboard" />
    </RouterLink>

    <nav class="relative z-10 flex-1 space-y-1 p-3" aria-label="Menu admin">
      <p class="px-3 pb-2 pt-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-zinc-600">
        Menu
      </p>
      <RouterLink
        v-for="item in items"
        :key="item.to"
        :to="{ name: item.to }"
        :aria-current="isActive(item.routes) ? 'page' : undefined"
        class="group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200"
        :class="
          isActive(item.routes)
            ? 'bg-white/[0.06] text-white'
            : 'hover:translate-x-1 hover:bg-white/[0.04] hover:text-zinc-100'
        "
      >
        <!-- Penanda menu aktif -->
        <span
          class="absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-primary-500 shadow-[0_0_10px_var(--p-primary-500)] transition-all duration-300"
          :class="isActive(item.routes) ? 'h-6 opacity-100' : 'h-0 opacity-0'"
        />
        <i
          :class="[item.icon, isActive(item.routes) ? 'text-primary-500' : '']"
          class="transition-transform duration-200 group-hover:scale-110"
        />
        {{ item.label }}
      </RouterLink>
    </nav>

    <!-- Siluet rangka atap sebagai aksen -->
    <svg
      class="pointer-events-none absolute -bottom-2 left-1/2 w-[140%] -translate-x-1/2 text-white/[0.06]"
      viewBox="0 0 600 300"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      aria-hidden="true"
    >
      <path d="M20 260 L300 60 L580 260 Z M160 160 V260 M300 60 V260 M440 160 V260" />
      <path d="M160 260 L230 110 M440 260 L370 110 M230 260 L300 60 M370 260 L300 60" />
    </svg>

    <div class="relative z-10 border-t border-white/10 p-3">
      <a
        href="/katalog"
        target="_blank"
        rel="noopener"
        class="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200 hover:translate-x-1 hover:bg-white/[0.04] hover:text-primary-400"
      >
        <i class="pi pi-external-link" />
        Lihat Katalog
      </a>
      <a
        :href="CATALOG_PDF_URL"
        class="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200 hover:translate-x-1 hover:bg-white/[0.04] hover:text-primary-400"
      >
        <i class="pi pi-file-pdf" />
        Unduh Katalog PDF
      </a>
    </div>
  </div>
</template>
