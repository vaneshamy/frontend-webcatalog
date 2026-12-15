<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Password from 'primevue/password'
import { useToast } from 'primevue/usetoast'

import { resetPassword } from '@/api/auth'
import { getFieldErrors } from '@/api/http'

type Field = 'password' | 'password_confirmation'

const route = useRoute()
const router = useRouter()
const toast = useToast()

// Token & email berasal dari link di email reset.
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const email = computed(() => (typeof route.query.email === 'string' ? route.query.email : ''))
const linkValid = computed(() => token.value !== '' && email.value !== '')

const form = reactive({ password: '', password_confirmation: '' })
const errors = ref<Partial<Record<Field, string>>>({})
/** Token kedaluwarsa/salah atau email tidak cocok (dari server). */
const linkError = ref('')
const loading = ref(false)

function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  if (!form.password) e.password = 'Kata sandi baru wajib diisi.'
  else if (form.password.length < 8) e.password = 'Kata sandi minimal 8 karakter.'
  if (form.password_confirmation !== form.password)
    e.password_confirmation = 'Konfirmasi kata sandi tidak sama.'
  errors.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  try {
    const message = await resetPassword({ token: token.value, email: email.value, ...form })
    toast.add({ severity: 'success', summary: 'Berhasil', detail: message, life: 4000 })
    await router.replace({ name: 'login' })
  } catch (err) {
    const fieldErrors = getFieldErrors(err)
    linkError.value = fieldErrors.token ?? fieldErrors.email ?? ''
    errors.value = { password: fieldErrors.password }
  } finally {
    loading.value = false
  }
}

function clearError(field: Field) {
  delete errors.value[field]
}
</script>

<template>
  <div>
    <div class="animate-fade-up">
      <span class="block h-1 w-10 bg-primary" />
      <h1 class="mt-5 font-display text-4xl font-bold uppercase text-surface-900">
        Kata Sandi Baru
      </h1>
      <p class="mt-1 text-surface-500">
        <template v-if="linkValid">
          Buat kata sandi baru untuk <strong class="text-surface-700">{{ email }}</strong>.
        </template>
        <template v-else>Link reset kata sandi tidak lengkap.</template>
      </p>
    </div>

    <div
      v-if="!linkValid || linkError"
      class="mt-8 animate-scale-in rounded-lg border border-red-200 bg-red-50 p-5"
      role="alert"
    >
      <div class="flex gap-3">
        <i class="pi pi-exclamation-triangle mt-0.5 text-lg text-red-600" />
        <p class="text-sm text-red-700">
          {{ linkError || 'Buka link dari email reset, atau minta link baru.' }}
        </p>
      </div>
      <Button
        as="router-link"
        :to="{ name: 'forgot-password', query: email ? { email } : {} }"
        label="Minta link baru"
        icon="pi pi-refresh"
        size="small"
        text
        class="!mt-3 !px-0"
      />
    </div>

    <form
      v-if="linkValid"
      class="mt-8 animate-fade-up space-y-5 [animation-delay:100ms]"
      novalidate
      @submit.prevent="submit"
    >
      <div class="space-y-1.5">
        <label for="password" class="block text-sm font-medium text-surface-700">
          Kata sandi baru
        </label>
        <Password
          v-model="form.password"
          input-id="password"
          toggle-mask
          fluid
          :feedback="false"
          :invalid="!!errors.password"
          :input-props="{
            autocomplete: 'new-password',
            autofocus: true,
            'aria-describedby': errors.password ? 'password-error' : 'password-hint',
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
        <p v-else id="password-hint" class="text-xs text-surface-500">Minimal 8 karakter.</p>
      </div>

      <div class="space-y-1.5">
        <label for="password_confirmation" class="block text-sm font-medium text-surface-700">
          Ulangi kata sandi baru
        </label>
        <Password
          v-model="form.password_confirmation"
          input-id="password_confirmation"
          toggle-mask
          fluid
          :feedback="false"
          :invalid="!!errors.password_confirmation"
          :input-props="{
            autocomplete: 'new-password',
            'aria-describedby': errors.password_confirmation ? 'confirmation-error' : undefined,
          }"
          @update:model-value="clearError('password_confirmation')"
        />
        <Message
          v-if="errors.password_confirmation"
          id="confirmation-error"
          severity="error"
          size="small"
          variant="simple"
        >
          {{ errors.password_confirmation }}
        </Message>
      </div>

      <Button
        type="submit"
        label="Simpan Kata Sandi"
        icon="pi pi-check"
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
