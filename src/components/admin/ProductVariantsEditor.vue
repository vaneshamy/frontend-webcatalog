<script setup lang="ts">
import { computed, nextTick } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'

import {
  COLOR_SUGGESTIONS,
  createVariantRow,
  type VariantErrors,
  type VariantRow,
} from '@/lib/productVariants'
import { MAX_VARIANTS_PER_TYPE, type ProductVariantType } from '@/types'

/**
 * Editor varian produk: daftar warna (nama + kode warna). Varian hanya pilihan pembeli;
 * stok & harga tetap milik produk.
 */
const rows = defineModel<VariantRow[]>({ required: true })
const errors = defineModel<VariantErrors>('errors', { required: true })

const colors = computed(() => rows.value.filter((row) => row.type === 'color'))
const canAdd = (type: ProductVariantType) =>
  rows.value.filter((row) => row.type === type).length < MAX_VARIANTS_PER_TYPE

/** Warna pintasan yang belum dipakai. */
const colorSuggestions = computed(() => {
  const used = new Set(colors.value.map((row) => row.name.trim().toLowerCase()))
  return COLOR_SUGGESTIONS.filter((color) => !used.has(color.name.toLowerCase()))
})

async function addRow(type: ProductVariantType, preset?: { name: string; hex: string }) {
  if (!canAdd(type)) return
  const row = createVariantRow({
    type,
    name: preset?.name ?? '',
    color_hex: type === 'color' ? (preset?.hex ?? '#8A8F94') : null,
    imageKey: null,
  })
  rows.value = [...rows.value, row]
  await nextTick()
  if (!preset) document.getElementById(`variant-name-${row.key}`)?.focus()
}

/** Geser baris di antara baris sejenis. */
function move(row: VariantRow, delta: -1 | 1) {
  const sameType = rows.value.filter((item) => item.type === row.type)
  const from = sameType.indexOf(row)
  const to = from + delta
  if (to < 0 || to >= sameType.length) return
  ;[sameType[from], sameType[to]] = [sameType[to]!, sameType[from]!]
  rows.value = [...rows.value.filter((item) => item.type !== row.type), ...sameType]
}

function remove(row: VariantRow) {
  rows.value = rows.value.filter((item) => item.key !== row.key)
  const rowErrors = { ...errors.value.rows }
  delete rowErrors[row.key]
  errors.value = { rows: rowErrors }
}

function clearError(row: VariantRow, field: 'name' | 'color_hex' | 'image') {
  const current = errors.value.rows[row.key]
  if (!current?.[field]) return
  const next = { ...current }
  delete next[field]
  const rowErrors = { ...errors.value.rows }
  if (Object.keys(next).length > 0) rowErrors[row.key] = next
  else delete rowErrors[row.key]
  errors.value = { ...errors.value, rows: rowErrors }
}

function setHex(row: VariantRow, value: string | undefined) {
  row.color_hex = value ? value.toUpperCase() : null
  clearError(row, 'color_hex')
}
</script>

<template>
  <section class="space-y-5 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
    <div class="space-y-1">
      <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
        Varian
        <span class="font-sans text-sm font-normal normal-case tracking-normal text-surface-400"
          >(opsional)</span
        >
      </h2>
      <p class="text-sm leading-relaxed text-surface-500">
        Pilihan warna untuk pembeli. Stok dan harga tetap mengikuti produk; pilihan pembeli ikut
        tercatat di keranjang dan pesan WhatsApp.
      </p>
    </div>

    <!-- Warna -->
    <div class="space-y-3">
      <div class="flex items-baseline justify-between gap-2">
        <h3 class="text-sm font-semibold text-surface-800">Warna</h3>
        <span class="text-xs text-surface-400"
          >{{ colors.length }}/{{ MAX_VARIANTS_PER_TYPE }}</span
        >
      </div>
      <ol v-if="colors.length > 0" class="space-y-3">
        <li
          v-for="(row, index) in colors"
          :key="row.key"
          class="flex items-start gap-2 max-sm:flex-wrap"
        >
          <label
            class="relative size-[2.625rem] shrink-0 cursor-pointer overflow-hidden rounded-md border border-surface-300"
            :style="{ backgroundColor: row.color_hex ?? 'transparent' }"
          >
            <span class="sr-only">Pilih warna {{ row.name || index + 1 }}</span>
            <input
              type="color"
              :value="row.color_hex ?? '#8A8F94'"
              class="absolute inset-0 size-full cursor-pointer opacity-0"
              @input="setHex(row, ($event.target as HTMLInputElement).value)"
            />
          </label>
          <div class="min-w-0 flex-1 space-y-1">
            <label :for="`variant-name-${row.key}`" class="sr-only">
              Nama warna {{ index + 1 }}
            </label>
            <InputText
              :id="`variant-name-${row.key}`"
              v-model="row.name"
              placeholder="Nama warna, mis. Merah Bata"
              maxlength="40"
              fluid
              :invalid="!!errors.rows[row.key]?.name"
              @update:model-value="clearError(row, 'name')"
            />
            <Message
              v-if="errors.rows[row.key]?.name"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errors.rows[row.key]?.name }}
            </Message>
          </div>
          <div class="w-28 shrink-0 space-y-1">
            <label :for="`variant-hex-${row.key}`" class="sr-only">
              Kode warna {{ index + 1 }}
            </label>
            <InputText
              :id="`variant-hex-${row.key}`"
              :model-value="row.color_hex ?? ''"
              placeholder="#RRGGBB"
              maxlength="7"
              fluid
              class="font-mono uppercase"
              :invalid="!!errors.rows[row.key]?.color_hex"
              @update:model-value="setHex(row, $event)"
            />
            <Message
              v-if="errors.rows[row.key]?.color_hex"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errors.rows[row.key]?.color_hex }}
            </Message>
          </div>
          <div class="flex h-[2.625rem] items-center">
            <Button
              type="button"
              icon="pi pi-arrow-up"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="index === 0"
              :aria-label="`Naikkan warna ${index + 1}`"
              @click="move(row, -1)"
            />
            <Button
              type="button"
              icon="pi pi-arrow-down"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="index === colors.length - 1"
              :aria-label="`Turunkan warna ${index + 1}`"
              @click="move(row, 1)"
            />
            <Button
              type="button"
              icon="pi pi-trash"
              text
              rounded
              size="small"
              severity="danger"
              :aria-label="`Hapus warna ${index + 1}`"
              @click="remove(row)"
            />
          </div>
        </li>
      </ol>
      <div class="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          label="Tambah warna"
          icon="pi pi-plus"
          size="small"
          severity="secondary"
          variant="outlined"
          :disabled="!canAdd('color')"
          @click="addRow('color')"
        />
        <template v-if="canAdd('color') && colorSuggestions.length > 0">
          <span class="text-xs text-surface-400">atau</span>
          <button
            v-for="color in colorSuggestions"
            :key="color.name"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-dashed border-surface-300 px-2.5 py-1 text-xs text-surface-600 transition-colors hover:border-primary-400 hover:text-primary-600"
            @click="addRow('color', color)"
          >
            <span
              class="size-3 rounded-full ring-1 ring-black/10"
              :style="{ backgroundColor: color.hex }"
            />
            {{ color.name }}
          </button>
        </template>
      </div>
    </div>

    <Message v-if="errors.general" severity="error" size="small" variant="simple">
      {{ errors.general }}
    </Message>
  </section>
</template>
