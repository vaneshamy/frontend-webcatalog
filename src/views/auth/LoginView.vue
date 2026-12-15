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
const year = new Date().getFullYear()

// Batang diagonal & tegak rangka kuda-kuda (dekorasi panel kiri).
const webs = [
  'M90 210 V260',
  'M160 160 V260',
  'M230 110 V260',
  'M300 60 V260',
  'M370 110 V260',
  'M440 160 V260',
  'M510 210 V260',
  'M90 260 L160 160',
  'M160 260 L230 110',
  'M230 260 L300 60',
  'M510 260 L440 160',
  'M440 260 L370 110',
  'M370 260 L300 60',
]
// Titik sambungan rangka (simpul atas lalu simpul bawah).
const joints: [number, number][] = [
  [20, 260],
  [90, 210],
  [160, 160],
  [230, 110],
  [300, 60],
  [370, 110],
  [440, 160],
  [510, 210],
  [580, 260],
  [90, 260],
  [160, 260],
  [230, 260],
  [300, 260],
  [370, 260],
  [440, 260],
  [510, 260],
]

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
      <svg
        class="w-full max-w-xl self-center"
        viewBox="0 0 600 300"
        fill="none"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <!-- Batang dalam: tergambar, lalu berkilau bergantian tanpa henti -->
        <g stroke="currentColor" class="text-zinc-700" stroke-width="1.5">
          <path
            v-for="(d, i) in webs"
            :key="d"
            :d="d"
            pathLength="1"
            class="animate-draw"
            :style="{ animationDelay: `${600 + i * 90}ms` }"
          />
        </g>
        <g stroke="currentColor" class="text-primary-400" stroke-width="1.5">
          <path
            v-for="(d, i) in webs"
            :key="d"
            :d="d"
            class="animate-glint opacity-0"
            :style="{ animationDelay: `${2200 + i * 300}ms` }"
          />
        </g>

        <!-- Rangka utama -->
        <g stroke="currentColor" class="text-primary-500" stroke-width="3">
          <path d="M20 260 L300 60 L580 260" pathLength="1" class="animate-draw" />
          <path
            d="M20 260 H580"
            pathLength="1"
            class="animate-draw"
            style="animation-delay: 250ms"
          />
        </g>

        <!-- Cahaya yang mengalir di sepanjang rangka utama -->
        <g
          stroke="white"
          stroke-width="3"
          stroke-dasharray="0.15 2"
          class="[filter:drop-shadow(0_0_6px_rgb(255_255_255/0.9))]"
        >
          <path
            d="M20 260 L300 60 L580 260"
            pathLength="1"
            class="animate-flow"
            style="animation-delay: 1.8s"
          />
          <path
            d="M580 260 H20"
            pathLength="1"
            class="animate-flow"
            style="animation-delay: 3.6s"
          />
        </g>

        <!-- Titik sambungan -->
        <g class="fill-primary-500">
          <circle
            v-for="([cx, cy], i) in joints"
            :key="`${cx}-${cy}`"
            :cx="cx"
            :cy="cy"
            r="4"
            class="origin-center animate-scale-in [transform-box:fill-box]"
            :style="{ animationDelay: `${1600 + i * 50}ms` }"
          />
        </g>

        <!-- Garis ukur -->
        <g
          stroke="currentColor"
          class="animate-fade-in text-zinc-600 [animation-delay:1.8s]"
          stroke-width="1"
        >
          <path d="M20 285 H580 M20 278 V292 M580 278 V292 M300 278 V292" />
        </g>
      </svg>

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
