<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'

import { getFieldErrors } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

type Field = 'email' | 'password'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({ email: '', password: '', remember: false })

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
    await auth.login(form.email.trim(), form.password, form.remember)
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
  <div>
    <div class="animate-fade-up">
      <span class="block h-1 w-10 bg-primary" />
      <h1 class="mt-5 font-display text-4xl font-bold uppercase text-surface-900">Login Admin</h1>
      <p class="mt-1 text-surface-500">Masuk dengan akun admin untuk melanjutkan.</p>
    </div>

    <form
      class="mt-8 animate-fade-up space-y-5 [animation-delay:100ms]"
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
        <Message
          v-if="errors.email"
          id="email-error"
          severity="error"
          size="small"
          variant="simple"
        >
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

      <div class="flex items-center justify-between gap-3">
        <label
          for="remember"
          class="flex cursor-pointer items-center gap-2 text-sm text-surface-700"
        >
          <Checkbox v-model="form.remember" input-id="remember" binary />
          Ingat perangkat ini
        </label>
        <RouterLink
          :to="{
            name: 'forgot-password',
            query: form.email.trim() ? { email: form.email.trim() } : {},
          }"
          class="text-sm font-medium text-primary-600 transition-colors hover:text-primary-700 hover:underline"
        >
          Lupa kata sandi?
        </RouterLink>
      </div>

      <Button
        type="submit"
        label="Masuk"
        icon="pi pi-arrow-right"
        icon-pos="right"
        fluid
        size="large"
        :loading="loading"
        class="btn-shine btn-neon !mt-7 font-semibold tracking-wide hover:-translate-y-0.5"
      />
    </form>
  </div>
</template>
