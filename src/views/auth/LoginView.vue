<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'

import { getFieldErrors } from '@/api/http'
import RoofTruss from '@/components/RoofTruss.vue'
import { useAuthStore } from '@/stores/auth'

type Field = 'email' | 'password'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({ email: '', password: '' })
const year = new Date().getFullYear()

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

    <!-- Form login -->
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

        <div class="animate-fade-up">
          <span class="block h-1 w-10 bg-primary" />
          <h1 class="mt-5 font-display text-4xl font-bold uppercase text-surface-900">
            Login Admin
          </h1>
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
            <label for="password" class="block text-sm font-medium text-surface-700"
              >Password</label
            >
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

          <Button
            type="submit"
            label="Masuk"
            icon="pi pi-arrow-right"
            icon-pos="right"
            fluid
            size="large"
            :loading="loading"
            class="btn-shine btn-neon !mt-8 font-semibold tracking-wide hover:-translate-y-0.5"
          />
        </form>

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
