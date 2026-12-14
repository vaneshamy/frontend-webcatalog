<script setup lang="ts">
// Sementara: halaman pemeriksa Tahap 1 (PrimeVue + Tailwind). Diganti katalog asli di Tahap 5.
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import { useToast } from 'primevue/usetoast'

const toast = useToast()
const appName = import.meta.env.VITE_APP_NAME
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 p-6">
    <h1 class="text-4xl font-bold text-primary">{{ appName }}</h1>
    <div class="flex flex-wrap items-center gap-3">
      <Button
        label="Tes Toast"
        icon="pi pi-check"
        @click="toast.add({ severity: 'success', summary: 'Berhasil', detail: 'PrimeVue aktif', life: 2500 })"
      />
      <Button label="Outlined" severity="secondary" variant="outlined" v-tooltip.top="'Tooltip aktif'" />
      <Tag value="Published" severity="success" />
      <Tag value="Draft" severity="warn" />
      <Tag value="Archived" severity="secondary" />
    </div>
  </main>
</template>
