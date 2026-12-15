<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'

/**
 * Dialog crop gambar: seluruh gambar ditampilkan, di atasnya ada kotak crop berasio 4:3
 * (rasio gambar di kartu katalog). Kotak digeser dari tengahnya dan diubah ukurannya lewat
 * pegangan di sudut/sisi; area di luar kotak digelapkan.
 * Hasil crop digambar ulang lewat canvas menjadi JPEG, lalu dikirim lewat event `crop`.
 */
const props = defineProps<{ file: File | null }>()
const emit = defineEmits<{ crop: [file: File]; cancel: [] }>()

const ASPECT = 4 / 3
const OUTPUT_WIDTH = 1200
/** Lebar minimum kotak crop di layar (px). */
const MIN_BOX_PX = 48
const KEY_STEP_PX = 10

interface Rect {
  x: number
  y: number
  w: number
  h: number
}
interface Point {
  x: number
  y: number
}
/** Arah pegangan: -1 = kiri/atas, 1 = kanan/bawah, 0 = tengah. */
interface Handle {
  name: string
  sx: -1 | 0 | 1
  sy: -1 | 0 | 1
  cursor: string
  position: string
}

const HANDLES: Handle[] = [
  { name: 'kiri atas', sx: -1, sy: -1, cursor: 'nwse-resize', position: 'left-0 top-0' },
  { name: 'kanan atas', sx: 1, sy: -1, cursor: 'nesw-resize', position: 'left-full top-0' },
  { name: 'kiri bawah', sx: -1, sy: 1, cursor: 'nesw-resize', position: 'left-0 top-full' },
  { name: 'kanan bawah', sx: 1, sy: 1, cursor: 'nwse-resize', position: 'left-full top-full' },
  { name: 'atas', sx: 0, sy: -1, cursor: 'ns-resize', position: 'left-1/2 top-0' },
  { name: 'bawah', sx: 0, sy: 1, cursor: 'ns-resize', position: 'left-1/2 top-full' },
  { name: 'kiri', sx: -1, sy: 0, cursor: 'ew-resize', position: 'left-0 top-1/2' },
  { name: 'kanan', sx: 1, sy: 0, cursor: 'ew-resize', position: 'left-full top-1/2' },
]

const stage = ref<HTMLDivElement | null>(null)
const image = ref<HTMLImageElement | null>(null)
const src = ref<string | null>(null)
const natural = ref({ w: 0, h: 0 })
const stageSize = ref({ w: 0, h: 0 })
/** Kotak crop dalam piksel gambar asli (tidak berubah saat ukuran layar berubah). */
const crop = ref<Rect>({ x: 0, y: 0, w: 0, h: 0 })
const processing = ref(false)
const failed = ref(false)

const ready = computed(() => natural.value.w > 0 && stageSize.value.w > 0)
/** Skala tampilan: gambar dimuat utuh di dalam area kerja (seperti object-contain). */
const fit = computed(() =>
  ready.value
    ? Math.min(stageSize.value.w / natural.value.w, stageSize.value.h / natural.value.h)
    : 1,
)
const imageBox = computed(() => {
  const w = natural.value.w * fit.value
  const h = natural.value.h * fit.value
  return { x: (stageSize.value.w - w) / 2, y: (stageSize.value.h - h) / 2, w, h }
})
const cropBox = computed(() => ({
  x: crop.value.x * fit.value,
  y: crop.value.y * fit.value,
  w: crop.value.w * fit.value,
  h: crop.value.h * fit.value,
}))
/** Ukuran hasil: maks. 1200 px lebar, tanpa memperbesar melebihi resolusi asli. */
const outputSize = computed(() => {
  const w = Math.round(Math.min(OUTPUT_WIDTH, crop.value.w))
  return { w, h: Math.round(w / ASPECT) }
})
const minWidth = computed(() => MIN_BOX_PX / fit.value)

const px = (rect: Rect) => ({
  left: `${rect.x}px`,
  top: `${rect.y}px`,
  width: `${rect.w}px`,
  height: `${rect.h}px`,
})

watch(
  () => props.file,
  (file) => {
    if (src.value) URL.revokeObjectURL(src.value)
    src.value = file ? URL.createObjectURL(file) : null
    natural.value = { w: 0, h: 0 }
    failed.value = false
  },
)

let resizeObserver: ResizeObserver | null = null
watch(stage, (el) => {
  resizeObserver?.disconnect()
  if (!el) return
  resizeObserver = new ResizeObserver(() => {
    stageSize.value = { w: el.clientWidth, h: el.clientHeight }
  })
  resizeObserver.observe(el)
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (src.value) URL.revokeObjectURL(src.value)
})

function onImageLoad() {
  const img = image.value
  if (!img) return
  natural.value = { w: img.naturalWidth, h: img.naturalHeight }
  selectMax()
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Kotak 4:3 terbesar yang muat, di tengah gambar. */
function selectMax() {
  const { w: nw, h: nh } = natural.value
  const w = Math.min(nw, nh * ASPECT)
  const h = w / ASPECT
  crop.value = { x: (nw - w) / 2, y: (nh - h) / 2, w, h }
}

/** Geser kotak tanpa keluar dari gambar. */
function moveTo(x: number, y: number) {
  crop.value = {
    ...crop.value,
    x: clamp(x, 0, natural.value.w - crop.value.w),
    y: clamp(y, 0, natural.value.h - crop.value.h),
  }
}

/** Ubah ukuran dari titik tengah kotak (dipakai tombol + / −). */
function resizeAroundCenter(delta: number) {
  const { x, y, w, h } = crop.value
  const cx = x + w / 2
  const cy = y + h / 2
  const limit = Math.min(
    2 * Math.min(cx, natural.value.w - cx),
    2 * Math.min(cy, natural.value.h - cy) * ASPECT,
  )
  const nextW = clamp(w + delta, Math.min(minWidth.value, limit), limit)
  const nextH = nextW / ASPECT
  crop.value = { x: cx - nextW / 2, y: cy - nextH / 2, w: nextW, h: nextH }
}

/**
 * Ubah ukuran lewat pegangan dengan rasio terkunci. Sisi/sudut seberang pegangan tetap
 * di tempat; pegangan sisi menjaga titik tengah pada sumbu lainnya.
 */
function resizeFrom(handle: Handle, start: Rect, pointer: Point) {
  const { w: nw, h: nh } = natural.value
  const wanted: number[] = []
  let anchorX: number
  let anchorY: number
  let maxW: number
  let maxH: number

  if (handle.sx !== 0) {
    anchorX = handle.sx > 0 ? start.x : start.x + start.w
    maxW = handle.sx > 0 ? nw - anchorX : anchorX
    wanted.push(handle.sx * (pointer.x - anchorX))
  } else {
    anchorX = start.x + start.w / 2
    maxW = 2 * Math.min(anchorX, nw - anchorX)
  }
  if (handle.sy !== 0) {
    anchorY = handle.sy > 0 ? start.y : start.y + start.h
    maxH = handle.sy > 0 ? nh - anchorY : anchorY
    wanted.push(handle.sy * (pointer.y - anchorY) * ASPECT)
  } else {
    anchorY = start.y + start.h / 2
    maxH = 2 * Math.min(anchorY, nh - anchorY)
  }

  const limit = Math.min(maxW, maxH * ASPECT)
  const w = clamp(Math.max(...wanted), Math.min(minWidth.value, limit), limit)
  const h = w / ASPECT
  const place = (side: number, anchor: number, size: number) =>
    side > 0 ? anchor : side < 0 ? anchor - size : anchor - size / 2
  crop.value = { x: place(handle.sx, anchorX, w), y: place(handle.sy, anchorY, h), w, h }
}

// ---- Interaksi pointer (mouse, sentuh, pena) ----
let action: { handle: Handle | null; startPointer: Point; startCrop: Rect } | null = null

/** Posisi pointer dalam piksel gambar asli. */
function pointerOnImage(event: PointerEvent): Point {
  const rect = stage.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left - imageBox.value.x) / fit.value,
    y: (event.clientY - rect.top - imageBox.value.y) / fit.value,
  }
}

function startAction(event: PointerEvent, handle: Handle | null) {
  if (!ready.value || !stage.value) return
  stage.value.setPointerCapture(event.pointerId)
  action = { handle, startPointer: pointerOnImage(event), startCrop: { ...crop.value } }
}

function onPointerMove(event: PointerEvent) {
  if (!action) return
  const pointer = pointerOnImage(event)
  if (action.handle) {
    resizeFrom(action.handle, action.startCrop, pointer)
  } else {
    moveTo(
      action.startCrop.x + pointer.x - action.startPointer.x,
      action.startCrop.y + pointer.y - action.startPointer.y,
    )
  }
}

function endAction() {
  action = null
}

/** Panah = geser kotak; + / − = perbesar / perkecil kotak dari tengah. */
function onKeydown(event: KeyboardEvent) {
  const step = KEY_STEP_PX / fit.value
  const moves: Record<string, Point> = {
    ArrowLeft: { x: -step, y: 0 },
    ArrowRight: { x: step, y: 0 },
    ArrowUp: { x: 0, y: -step },
    ArrowDown: { x: 0, y: step },
  }
  const move = moves[event.key]
  if (move) moveTo(crop.value.x + move.x, crop.value.y + move.y)
  else if (event.key === '+' || event.key === '=') resizeAroundCenter(step * 2)
  else if (event.key === '-') resizeAroundCenter(-step * 2)
  else return
  event.preventDefault()
}

// ---- Hasil ----
async function apply() {
  const img = image.value
  if (!img || !props.file || !ready.value) return
  processing.value = true
  failed.value = false

  const { x, y, w, h } = crop.value
  const { w: width, h: height } = outputSize.value
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#ffffff' // latar putih untuk PNG/WEBP transparan
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, x, y, w, h, 0, 0, width, height)
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.9),
  )
  processing.value = false

  if (!ctx || !blob) {
    failed.value = true
    return
  }
  const name = `${props.file.name.replace(/\.[^.]+$/, '') || 'gambar'}.jpg`
  emit('crop', new File([blob], name, { type: 'image/jpeg' }))
}

function onVisibleChange(visible: boolean) {
  if (!visible && !processing.value) emit('cancel')
}
</script>

<template>
  <Dialog
    :visible="file !== null"
    modal
    header="Crop Gambar Produk"
    :closable="!processing"
    :draggable="false"
    :style="{ width: 'min(94vw, 44rem)' }"
    @update:visible="onVisibleChange"
  >
    <p class="mb-3 text-sm text-surface-500">
      Geser kotak untuk memilih area, tarik pegangan di sudut atau sisi untuk mengubah ukuran. Rasio
      dikunci 4:3, sama seperti gambar di katalog.
    </p>

    <!-- Area kerja: gambar utuh + kotak crop -->
    <div
      ref="stage"
      class="relative h-[min(58vh,26rem)] w-full touch-none select-none overflow-hidden rounded-lg bg-zinc-900"
      @pointermove="onPointerMove"
      @pointerup="endAction"
      @pointercancel="endAction"
    >
      <img
        v-if="src"
        ref="image"
        :src="src"
        alt=""
        draggable="false"
        class="pointer-events-none absolute max-w-none transition-opacity duration-300"
        :class="ready ? 'opacity-100' : 'opacity-0'"
        :style="ready ? px(imageBox) : undefined"
        @load="onImageLoad"
      />
      <i
        v-if="!ready"
        class="pi pi-spin pi-spinner absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl text-zinc-500"
      />

      <div v-if="ready" class="absolute" :style="px(imageBox)">
        <!-- Kotak crop; bayangan besar menggelapkan area di luar kotak -->
        <div
          class="absolute cursor-move shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] outline-none ring-1 ring-white focus-visible:ring-2 focus-visible:ring-primary-400"
          :style="px(cropBox)"
          tabindex="0"
          role="group"
          aria-label="Kotak crop. Geser dengan tombol panah, ubah ukuran dengan tombol plus dan minus."
          @pointerdown.stop="startAction($event, null)"
          @keydown="onKeydown"
        >
          <!-- Garis bantu sepertiga -->
          <div class="pointer-events-none absolute inset-0">
            <div class="absolute inset-y-0 left-1/3 w-px bg-white/50" />
            <div class="absolute inset-y-0 left-2/3 w-px bg-white/50" />
            <div class="absolute inset-x-0 top-1/3 h-px bg-white/50" />
            <div class="absolute inset-x-0 top-2/3 h-px bg-white/50" />
          </div>

          <!-- Pegangan ubah ukuran (area sentuh 24px, kotak kecil di tengahnya) -->
          <span
            v-for="handle in HANDLES"
            :key="handle.name"
            class="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            :class="handle.position"
            :style="{ cursor: handle.cursor }"
            :title="`Ubah ukuran dari ${handle.name}`"
            @pointerdown.stop="startAction($event, handle)"
          >
            <span
              class="block border-2 border-white bg-primary-500 shadow"
              :class="handle.sx !== 0 && handle.sy !== 0 ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'"
            />
          </span>
        </div>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-surface-500">
      <span v-if="ready">
        Hasil: <strong class="text-surface-700">{{ outputSize.w }} × {{ outputSize.h }} px</strong>
      </span>
      <Button
        type="button"
        label="Pilih area maksimal"
        icon="pi pi-expand"
        size="small"
        text
        severity="secondary"
        :disabled="!ready"
        @click="selectMax"
      />
    </div>

    <p v-if="failed" class="mt-2 text-sm text-red-600">Gagal memproses gambar. Coba gambar lain.</p>

    <template #footer>
      <Button
        type="button"
        label="Batal"
        severity="secondary"
        variant="outlined"
        :disabled="processing"
        @click="emit('cancel')"
      />
      <Button
        type="button"
        label="Gunakan Gambar"
        icon="pi pi-check"
        class="btn-shine btn-neon"
        :disabled="!ready"
        :loading="processing"
        @click="apply"
      />
    </template>
  </Dialog>
</template>
