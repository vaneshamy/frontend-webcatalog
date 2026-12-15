<script setup lang="ts">
/** Gambar rangka kuda-kuda baja ringan: garis tergambar, lalu cahaya & kilau berulang. */

// Batang diagonal & tegak rangka kuda-kuda.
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
</script>

<template>
  <svg viewBox="0 0 600 300" fill="none" stroke-linecap="round" aria-hidden="true">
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
      <path d="M20 260 H580" pathLength="1" class="animate-draw" style="animation-delay: 250ms" />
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
      <path d="M580 260 H20" pathLength="1" class="animate-flow" style="animation-delay: 3.6s" />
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
</template>
