<script setup lang="ts">
import RoofTruss from '@/components/RoofTruss.vue'

const year = new Date().getFullYear()
</script>

<template>
  <!-- Layout halaman tamu admin: login, lupa kata sandi, reset kata sandi. -->
  <main class="grid min-h-dvh bg-white lg:grid-cols-[1.1fr_1fr]">
    <!-- Panel kiri: identitas + gambar kerja rangka atap -->
    <aside
      class="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-12 text-white lg:flex"
    >
      <RouterLink :to="{ name: 'catalog' }" class="w-fit animate-fade-in leading-none">
        <span class="block font-display text-3xl font-bold tracking-wide text-primary-500">
          KENCANA
        </span>
        <span class="mt-1 block text-[11px] font-semibold uppercase tracking-[0.3em] text-zinc-400">
          Ahlinya Baja Ringan
        </span>
      </RouterLink>

      <!-- Rangka kuda-kuda: garis tergambar satu per satu -->
      <RoofTruss class="w-full max-w-xl self-center" />

      <div class="max-w-md">
        <h2
          class="animate-fade-up font-display text-5xl font-bold uppercase leading-[0.95] [animation-delay:300ms]"
        >
          Panel Admin<br />Katalog Produk
        </h2>
        <p class="mt-4 animate-fade-up text-zinc-400 [animation-delay:400ms]">
          Kelola produk dan kategori. Produk berstatus Published langsung tampil di katalog publik.
        </p>
        <p class="mt-10 text-xs text-zinc-500">© {{ year }} PT Kencana Maju Bersama</p>
      </div>
    </aside>

    <!-- Panel kanan: form -->
    <section class="flex items-center justify-center p-6 sm:p-10">
      <div class="w-full max-w-sm">
        <RouterLink :to="{ name: 'catalog' }" class="mb-12 block w-fit leading-none lg:hidden">
          <span class="block font-display text-3xl font-bold tracking-wide text-primary">
            KENCANA
          </span>
          <span
            class="mt-1 block text-[11px] font-semibold uppercase tracking-[0.3em] text-surface-500"
          >
            Ahlinya Baja Ringan
          </span>
        </RouterLink>

        <RouterView v-slot="{ Component, route }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="route.name" />
          </Transition>
        </RouterView>

        <RouterLink
          :to="{ name: 'catalog' }"
          class="group mt-8 inline-flex items-center gap-2 text-sm text-surface-500 transition-colors hover:text-primary"
        >
          <i
            class="pi pi-arrow-left text-xs transition-transform duration-200 group-hover:-translate-x-1"
          />
          Kembali ke katalog
        </RouterLink>
      </div>
    </section>
  </main>
</template>
