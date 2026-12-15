<script setup lang="ts">
import Button from 'primevue/button'
</script>

<template>
  <section class="flex flex-col items-center justify-center gap-4 py-20 text-center">
    <span
      class="animate-scale-in bg-gradient-to-br from-primary-600 to-primary-400 bg-clip-text text-8xl font-extrabold text-transparent"
      >404</span
    >
    <h1 class="text-2xl font-bold text-surface-900">Halaman tidak ditemukan</h1>
    <p class="text-surface-500">Alamat yang Anda buka tidak tersedia.</p>
    <Button as="router-link" :to="{ name: 'catalog' }" label="Kembali ke Katalog" icon="pi pi-arrow-left" />
  </section>
</template>
