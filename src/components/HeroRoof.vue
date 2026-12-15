<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import { formatRupiah } from '@/lib/format'
import type { Category } from '@/types'

/** Ringkasan produk per kategori untuk kartu hotspot (diambil dari API katalog). */
export interface HotspotInfo {
  count: number
  /** Harga termurah; null bila belum bisa dipastikan (produk lebih banyak dari yang dimuat). */
  priceFrom: number | null
}

/**
 * Anatomi atap interaktif: rumah tersusun lapis demi lapis, lalu 4 titik hotspot
 * (genteng, reng, rangka, plafon) bergantian menampilkan kartu kaca berisi data
 * kategori dari katalog. Menyorot/mengeklik titik menghentikan pergantian otomatis.
 */
const props = defineProps<{
  categories: Category[]
  info: Record<string, HotspotInfo | undefined>
}>()

type LayerKey = 'genteng' | 'reng' | 'rangka' | 'plafon'

// ---- Geometri (viewBox 700 × 480) ----
const VIEW = { width: 700, height: 480 }
const APEX = { x: 350, y: 100 }
const EAVE_Y = 300
const LEFT_X = 100
const RIGHT_X = 600
const HALF_SPAN = APEX.x - LEFT_X
const RISE = EAVE_Y - APEX.y

const chordY = (x: number) => EAVE_Y - RISE * (1 - Math.abs(x - APEX.x) / HALF_SPAN)

const SLOPE_LENGTH = Math.hypot(HALF_SPAN, RISE)
const NORMAL = {
  left: { x: -RISE / SLOPE_LENGTH, y: -HALF_SPAN / SLOPE_LENGTH },
  right: { x: RISE / SLOPE_LENGTH, y: -HALF_SPAN / SLOPE_LENGTH },
}
const SLOPE_ANGLE = (Math.atan2(RISE, HALF_SPAN) * 180) / Math.PI

const PANELS = 8
const nodeX = Array.from(
  { length: PANELS + 1 },
  (_, i) => LEFT_X + ((RIGHT_X - LEFT_X) * i) / PANELS,
)

const webs = computed(() => {
  const paths: string[] = []
  for (let i = 1; i < PANELS; i++) {
    const x = nodeX[i]!
    paths.push(`M${x} ${EAVE_Y} V${chordY(x)}`)
    const next = i < PANELS / 2 ? nodeX[i + 1]! : nodeX[i - 1]!
    if (i !== PANELS / 2) paths.push(`M${x} ${EAVE_Y} L${next} ${chordY(next)}`)
  }
  return paths
})

const battens = computed(() => {
  const items: { x: number; y: number; angle: number }[] = []
  const count = 6
  for (const side of ['left', 'right'] as const) {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const x = side === 'left' ? LEFT_X + HALF_SPAN * t : APEX.x + HALF_SPAN * t
      const n = NORMAL[side]
      items.push({
        x: x + n.x * 7,
        y: chordY(x) + n.y * 7,
        angle: side === 'left' ? -SLOPE_ANGLE : SLOPE_ANGLE,
      })
    }
  }
  return items
})

function roofWave(side: 'left' | 'right'): string {
  const n = NORMAL[side]
  const start = side === 'left' ? LEFT_X - 20 : APEX.x
  const end = side === 'left' ? APEX.x : RIGHT_X + 20
  const points: string[] = []
  for (let x = start; x <= end + 0.01; x += 4) {
    const offset = 16 + Math.sin(((x - start) / 4) * 1.2) * 3
    points.push(`${(x + n.x * offset).toFixed(1)} ${(chordY(x) + n.y * offset).toFixed(1)}`)
  }
  return `M${points.join(' L')}`
}
const roof = [roofWave('left'), roofWave('right')]

const ceilingY = EAVE_Y + 22
const hangers = [200, 275, 350, 425, 500]

// ---- Hotspot ----
interface Hotspot {
  key: LayerKey
  label: string
  caption: string
  /** slug kategori di katalog (sesuai seeder). */
  slug: string
  at: { x: number; y: number }
}

const hotspots: Hotspot[] = [
  {
    key: 'genteng',
    label: 'Genteng Metal',
    caption: 'Penutup atap',
    slug: 'genteng-metal',
    at: { x: 532, y: 222 },
  },
  { key: 'reng', label: 'Reng', caption: 'Penopang penutup', slug: 'reng', at: { x: 175, y: 232 } },
  {
    key: 'rangka',
    label: 'Rangka Atap',
    caption: 'Kuda-kuda baja ringan',
    slug: 'rangka-atap',
    at: { x: 412.5, y: 240 },
  },
  {
    key: 'plafon',
    label: 'Plafon',
    caption: 'Rangka plafon',
    slug: 'plafon',
    at: { x: 230, y: ceilingY },
  },
]

const activeIndex = ref(0)
const active = computed(() => hotspots[activeIndex.value]!)
const dim = (key: LayerKey) => active.value.key !== key

const activeInfo = computed(() => props.info[active.value.slug])

function linkFor(hotspot: Hotspot): RouteLocationRaw {
  const exists = props.categories.some((category) => category.slug === hotspot.slug)
  return exists ? { name: 'catalog', query: { category: hotspot.slug } } : { name: 'catalog' }
}

const percent = (value: number, total: number) => `${(value / total) * 100}%`

// Bergantian otomatis setiap 4 detik; berhenti begitu pengunjung berinteraksi.
const AUTO_MS = 4000
const BUILD_MS = 3400
let timer = 0
let startDelay = 0
let userTookOver = false

function startAutoplay() {
  window.clearInterval(timer)
  if (userTookOver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  timer = window.setInterval(() => {
    activeIndex.value = (activeIndex.value + 1) % hotspots.length
  }, AUTO_MS)
}

function select(index: number) {
  userTookOver = true
  window.clearInterval(timer)
  activeIndex.value = index
}

onMounted(() => {
  startDelay = window.setTimeout(startAutoplay, BUILD_MS)
})
onUnmounted(() => {
  window.clearTimeout(startDelay)
  window.clearInterval(timer)
})
</script>

<template>
  <!-- Ruang atas dicadangkan untuk kartu agar tidak menutupi gambar & titik hotspot. -->
  <div class="relative mx-auto w-full max-w-2xl pt-44 select-none">
    <div class="relative aspect-[700/480] w-full">
      <svg
        viewBox="0 0 700 480"
        class="absolute inset-0 h-full w-full overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        <!-- Dinding & tanah -->
        <g class="animate-fade-in stroke-white/25" stroke-width="2">
          <path d="M40 430 H660" />
          <path d="M150 300 V430 M550 300 V430" />
          <rect x="200" y="360" width="60" height="44" />
          <path d="M230 360 V404" />
          <rect x="320" y="350" width="56" height="80" />
          <rect x="440" y="360" width="60" height="44" />
          <path d="M470 360 V404" />
        </g>

        <!-- Plafon -->
        <g class="layer" :class="{ 'is-dim': dim('plafon'), 'is-active': !dim('plafon') }">
          <path
            v-for="(x, i) in hangers"
            :key="x"
            :d="`M${x} ${EAVE_Y} V${ceilingY}`"
            pathLength="1"
            class="animate-draw stroke-white/50"
            stroke-width="1.5"
            :style="{ animationDelay: `${2900 + i * 60}ms` }"
          />
          <path
            :d="`M150 ${ceilingY} H550`"
            pathLength="1"
            class="animate-draw stroke-white/80"
            stroke-width="3"
            style="animation-delay: 2900ms"
          />
        </g>

        <!-- Rangka -->
        <g class="layer" :class="{ 'is-dim': dim('rangka'), 'is-active': !dim('rangka') }">
          <path
            v-for="(d, i) in webs"
            :key="d"
            :d="d"
            pathLength="1"
            class="animate-draw stroke-white/45"
            stroke-width="2"
            :style="{ animationDelay: `${700 + i * 60}ms` }"
          />
          <path
            :d="`M${LEFT_X} ${EAVE_Y} L${APEX.x} ${APEX.y} L${RIGHT_X} ${EAVE_Y} Z`"
            pathLength="1"
            class="animate-draw stroke-primary-500"
            stroke-width="4"
            stroke-linejoin="round"
            style="animation-delay: 300ms"
          />
        </g>

        <!-- Reng -->
        <g class="layer" :class="{ 'is-dim': dim('reng'), 'is-active': !dim('reng') }">
          <g
            v-for="(batten, i) in battens"
            :key="i"
            :transform="`translate(${batten.x} ${batten.y}) rotate(${batten.angle})`"
          >
            <rect
              x="-7"
              y="-3"
              width="14"
              height="6"
              rx="1"
              class="pop animate-scale-in fill-white/85"
              :style="{ animationDelay: `${1900 + i * 45}ms` }"
            />
          </g>
        </g>

        <!-- Penutup atap -->
        <g class="layer" :class="{ 'is-dim': dim('genteng'), 'is-active': !dim('genteng') }">
          <path
            v-for="(d, i) in roof"
            :key="i"
            :d="d"
            pathLength="1"
            class="animate-draw stroke-primary-400"
            stroke-width="3.5"
            stroke-linejoin="round"
            :style="{ animationDelay: `${2450 + i * 150}ms` }"
          />
        </g>
      </svg>

      <!-- Titik hotspot -->
      <button
        v-for="(hotspot, index) in hotspots"
        :key="hotspot.key"
        type="button"
        class="pin absolute flex h-7 w-7 animate-fade-in items-center justify-center rounded-full"
        :class="{ 'is-active': index === activeIndex }"
        :style="{
          left: percent(hotspot.at.x, VIEW.width),
          top: percent(hotspot.at.y, VIEW.height),
          animationDelay: `${3200 + index * 90}ms`,
        }"
        :aria-label="`${hotspot.label}: ${hotspot.caption}`"
        :aria-pressed="index === activeIndex"
        @mouseenter="select(index)"
        @focus="select(index)"
        @click="select(index)"
      >
        <span class="pin-core" />
      </button>
    </div>

    <!-- Kartu spesifikasi (kaca) -->
    <Transition name="spec" mode="out-in">
      <div
        :key="active.key"
        class="spec-card absolute top-0 z-10 w-60 rounded-2xl p-4 text-white"
        :class="active.at.x > VIEW.width / 2 ? 'right-0' : 'left-0'"
        role="status"
      >
        <p class="text-xs font-medium text-white/60">{{ active.caption }}</p>
        <p class="mt-0.5 text-lg font-semibold tracking-tight">{{ active.label }}</p>
        <dl class="mt-3 flex gap-5 border-t border-white/15 pt-3 text-xs">
          <div>
            <dt class="text-white/55">Tersedia</dt>
            <dd class="mt-0.5 font-semibold">{{ activeInfo?.count ?? 0 }} produk</dd>
          </div>
          <div v-if="activeInfo && activeInfo.priceFrom !== null">
            <dt class="text-white/55">Mulai</dt>
            <dd class="mt-0.5 font-semibold">{{ formatRupiah(activeInfo.priceFrom) }}</dd>
          </div>
        </dl>
        <RouterLink
          :to="linkFor(active)"
          class="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-primary-300"
        >
          Lihat Katalog
          <i class="pi pi-arrow-right text-xs transition-transform group-hover:translate-x-1" />
        </RouterLink>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.layer {
  transition:
    opacity 0.5s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.5s ease;
}
.layer.is-dim {
  opacity: 0.35;
}
.layer.is-active {
  filter: drop-shadow(0 0 8px color-mix(in srgb, var(--p-primary-500) 70%, transparent));
}
.pop {
  transform-box: fill-box;
  transform-origin: center;
}

/* Titik: inti putih + gelombang radar */
.pin {
  translate: -50% -50%;
  background: rgb(255 255 255 / 0.15);
  backdrop-filter: blur(6px);
  border: 1px solid rgb(255 255 255 / 0.4);
  transition: scale 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.pin::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 2px solid rgb(255 255 255 / 0.55);
  animation: radar 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}
.pin-core {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 9999px;
  background: #fff;
  transition: background-color 0.3s ease;
}
.pin.is-active {
  scale: 1.15;
}
.pin.is-active .pin-core {
  background: var(--p-primary-500);
}
.pin.is-active::before {
  border-color: var(--p-primary-400);
}
.pin:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
@keyframes radar {
  from {
    opacity: 0.9;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(2.2);
  }
}

.spec-card {
  background: rgb(255 255 255 / 0.12);
  border: 1px solid rgb(255 255 255 / 0.2);
  backdrop-filter: blur(12px);
  box-shadow: 0 20px 40px -20px rgb(0 0 0 / 0.6);
}
.spec-enter-active {
  transition:
    opacity 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    scale 0.45s cubic-bezier(0.34, 1.56, 0.64, 1),
    translate 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}
.spec-leave-active {
  transition: opacity 0.15s ease;
}
.spec-enter-from {
  opacity: 0;
  scale: 0.95;
  translate: 0 8px;
}
.spec-leave-to {
  opacity: 0;
}
</style>
