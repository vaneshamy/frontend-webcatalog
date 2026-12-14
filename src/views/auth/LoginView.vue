<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'

import { getFieldErrors } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

type Field = 'email' | 'password'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({ email: '', password: '' })
const errors = ref<Partial<Record<Field, string>>>({})
const loading = ref(false)

function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  const email = form.email.trim()
  if (!email) e.email = 'Email wajib diisi.'
  else if (!/^\S+@\S+\.\S+$/.test(email)) e.email = 'Format email tidak valid.'
  if (!form.password) e.password = 'Password wajib diisi.'
  errors.value = e
  return Object.keys(e).length === 0
}

function clearError(field: Field) {
  delete errors.value[field]
}

/** Hanya path internal; mencegah open redirect seperti ?redirect=//situs-lain.com. */
function redirectTarget(): RouteLocationRaw {
  const target = route.query.redirect
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')
    ? target
    : { name: 'admin-dashboard' }
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  try {
    await auth.login(form.email.trim(), form.password)
    await router.replace(redirectTarget())
  } catch (err) {
    // 422 → pesan per field (termasuk "Email atau password salah.").
    // 429/500/jaringan sudah ditampilkan sebagai toast oleh interceptor.
    errors.value = getFieldErrors(err)
    form.password = ''
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main
    class="flex min-h-dvh items-center justify-center bg-gradient-to-br from-primary-50 via-surface-50 to-surface-100 p-4"
  >
    <div class="w-full max-w-sm">
      <div class="mb-6 text-center">
        <RouterLink
          :to="{ name: 'catalog' }"
          class="text-4xl font-extrabold tracking-wide text-primary"
          >KENCANA</RouterLink
        >
        <h1 class="mt-2 text-2xl font-bold text-surface-900">Login Admin</h1>
      </div>

      <form
        class="space-y-5 rounded-2xl border border-surface-200 bg-white p-6 shadow-sm sm:p-8"
        novalidate
        @submit.prevent="submit"
      >
        <div class="space-y-1.5">
          <label for="email" class="block text-sm font-medium text-surface-700">Email</label>
          <InputText
            id="email"
            v-model="form.email"
            type="email"
            autocomplete="username"
            autofocus
            fluid
            :invalid="!!errors.email"
            :aria-describedby="errors.email ? 'email-error' : undefined"
            @update:model-value="clearError('email')"
          />
          <Message v-if="errors.email" id="email-error" severity="error" size="small" variant="simple">
            {{ errors.email }}
          </Message>
        </div>

        <div class="space-y-1.5">
          <label for="password" class="block text-sm font-medium text-surface-700">Password</label>
          <Password
            v-model="form.password"
            input-id="password"
            :feedback="false"
            toggle-mask
            fluid
            :invalid="!!errors.password"
            :input-props="{
              autocomplete: 'current-password',
              'aria-describedby': errors.password ? 'password-error' : undefined,
            }"
            @update:model-value="clearError('password')"
          />
          <Message
            v-if="errors.password"
            id="password-error"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ errors.password }}
          </Message>
        </div>

        <Button type="submit" label="Masuk" icon="pi pi-sign-in" fluid :loading="loading" />
      </form>

      <RouterLink
        :to="{ name: 'catalog' }"
        class="mt-5 flex items-center justify-center gap-2 text-sm text-surface-500 hover:text-primary"
      >
        <i class="pi pi-arrow-left text-xs" />
        Kembali ke katalog
      </RouterLink>
    </div>
  </main>
</template>
