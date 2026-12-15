<script setup lang="ts">
import Button from 'primevue/button'
</script>

<template>
  <section class="flex flex-col items-center justify-center gap-4 py-20 text-center">
    <span class="animate-scale-in font-display text-9xl font-bold text-primary-500">404</span>
    <h1 class="font-display text-3xl font-bold uppercase text-surface-900">
      Halaman tidak ditemukan
    </h1>
    <p class="text-surface-500">Alamat yang Anda buka tidak tersedia.</p>
    <Button
      as="router-link"
      :to="{ name: 'catalog' }"
      label="Kembali ke Katalog"
      icon="pi pi-arrow-left"
    />
  </section>
</template>
