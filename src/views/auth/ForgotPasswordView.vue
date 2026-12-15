<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'

import { forgotPassword } from '@/api/auth'
import { getFieldErrors } from '@/api/http'

const route = useRoute()

// Email dibawa dari halaman login bila sudah diisi.
const email = ref(typeof route.query.email === 'string' ? route.query.email : '')
const error = ref('')
const loading = ref(false)
/** Pesan sukses dari server; bila terisi, form diganti konfirmasi. */
const sentMessage = ref('')

function validate(): boolean {
  const value = email.value.trim()
  if (!value) error.value = 'Email wajib diisi.'
  else if (!/^\S+@\S+\.\S+$/.test(value)) error.value = 'Format email tidak valid.'
  else error.value = ''
  return error.value === ''
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  try {
    sentMessage.value = await forgotPassword(email.value.trim())
  } catch (err) {
    // 422 → pesan di bawah input; 429/500/jaringan sudah ditampilkan sebagai toast oleh interceptor.
    error.value = getFieldErrors(err).email ?? ''
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <div class="animate-fade-up">
      <span class="block h-1 w-10 bg-primary" />
      <h1 class="mt-5 font-display text-4xl font-bold uppercase text-surface-900">
        Lupa Kata Sandi
      </h1>
      <p class="mt-1 text-surface-500">
        Masukkan email akun admin. Kami akan mengirim link untuk membuat kata sandi baru.
      </p>
    </div>

    <div
      v-if="sentMessage"
      class="mt-8 animate-scale-in rounded-lg border border-green-200 bg-green-50 p-5"
      role="status"
    >
      <div class="flex gap-3">
        <i class="pi pi-envelope mt-0.5 text-lg text-green-600" />
        <div>
          <p class="font-semibold text-green-800">Cek email Anda</p>
          <p class="mt-1 text-sm text-green-700">{{ sentMessage }} Link berlaku 60 menit.</p>
        </div>
      </div>
      <Button
        label="Kirim ulang"
        icon="pi pi-refresh"
        size="small"
        text
        class="!mt-3 !px-0"
        :loading="loading"
        @click="submit"
      />
    </div>

    <form
      v-else
      class="mt-8 animate-fade-up space-y-5 [animation-delay:100ms]"
      novalidate
      @submit.prevent="submit"
    >
      <div class="space-y-1.5">
        <label for="email" class="block text-sm font-medium text-surface-700">Email</label>
        <InputText
          id="email"
          v-model="email"
          type="email"
          autocomplete="username"
          autofocus
          fluid
          :invalid="!!error"
          :aria-describedby="error ? 'email-error' : undefined"
          @update:model-value="error = ''"
        />
        <Message v-if="error" id="email-error" severity="error" size="small" variant="simple">
          {{ error }}
        </Message>
      </div>

      <Button
        type="submit"
        label="Kirim Link Reset"
        icon="pi pi-send"
        icon-pos="right"
        fluid
        size="large"
        :loading="loading"
        class="btn-shine btn-neon !mt-7 font-semibold tracking-wide hover:-translate-y-0.5"
      />
    </form>

    <RouterLink
      :to="{ name: 'login' }"
      class="mt-6 inline-block text-sm font-medium text-primary-600 hover:text-primary-700 hover:underline"
    >
      Kembali ke login
    </RouterLink>
  </div>
</template>
