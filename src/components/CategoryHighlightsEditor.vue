<script setup lang="ts">
import { nextTick } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'

import {
  createHighlightRow,
  HIGHLIGHT_ICONS,
  type HighlightErrors,
  type HighlightRow,
} from '@/lib/categoryHighlights'
import { MAX_CATEGORY_HIGHLIGHTS } from '@/types'

/**
 * Editor keunggulan kategori: ikon + judul + keterangan singkat, bisa diurutkan dan dihapus.
 * Keunggulan tampil di detail semua produk kategori ini dan di header katalog.
 */
const rows = defineModel<HighlightRow[]>({ required: true })
const errors = defineModel<HighlightErrors>('errors', { required: true })

async function addRow() {
  if (rows.value.length >= MAX_CATEGORY_HIGHLIGHTS) return
  const row = createHighlightRow()
  rows.value = [...rows.value, row]
  await nextTick()
  document.getElementById(`highlight-title-${row.key}`)?.focus()
}

function move(index: number, delta: -1 | 1) {
  const next = [...rows.value]
  const [row] = next.splice(index, 1)
  if (!row) return
  next.splice(index + delta, 0, row)
  rows.value = next
}

function remove(row: HighlightRow) {
  rows.value = rows.value.filter((item) => item.key !== row.key)
  clearError(row)
}

function clearError(row: HighlightRow) {
  if (!errors.value.rows[row.key] && !errors.value.general) return
  const rowErrors = { ...errors.value.rows }
  delete rowErrors[row.key]
  errors.value = { rows: rowErrors }
}
</script>

<template>
  <fieldset class="space-y-3">
    <div class="flex items-baseline justify-between gap-2">
      <legend class="text-sm font-medium text-surface-700">Keunggulan</legend>
      <span class="text-xs text-surface-400">{{ rows.length }}/{{ MAX_CATEGORY_HIGHLIGHTS }}</span>
    </div>
    <p class="text-xs leading-relaxed text-surface-500">
      Tampil di halaman semua produk kategori ini dan di header katalog saat kategori dipilih.
    </p>

    <ol v-if="rows.length > 0" class="space-y-2">
      <li
        v-for="(row, index) in rows"
        :key="row.key"
        class="space-y-2 rounded-lg border border-surface-200 p-3"
      >
        <div class="flex items-start gap-2">
          <Select
            v-model="row.icon"
            :options="[...HIGHLIGHT_ICONS]"
            option-label="label"
            option-value="value"
            :aria-label="`Ikon keunggulan ${index + 1}`"
            class="w-14 shrink-0 [&_.p-select-dropdown]:hidden [&_.p-select-label]:px-0 [&_.p-select-label]:text-center"
            @update:model-value="clearError(row)"
          >
            <template #value="{ value }">
              <i :class="`pi pi-${value}`" class="text-primary-600" />
            </template>
            <template #option="{ option }">
              <span class="flex items-center gap-2">
                <i :class="`pi pi-${option.value}`" class="w-4 text-primary-600" />
                {{ option.label }}
              </span>
            </template>
          </Select>
          <div class="min-w-0 flex-1 space-y-1">
            <label :for="`highlight-title-${row.key}`" class="sr-only">
              Judul keunggulan {{ index + 1 }}
            </label>
            <InputText
              :id="`highlight-title-${row.key}`"
              v-model="row.title"
              placeholder="Judul, mis. Tahan karat"
              maxlength="60"
              fluid
              :invalid="!!errors.rows[row.key]?.title"
              @update:model-value="clearError(row)"
            />
            <Message
              v-if="errors.rows[row.key]?.title"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errors.rows[row.key]?.title }}
            </Message>
          </div>
          <div class="flex shrink-0 items-center">
            <Button
              type="button"
              icon="pi pi-arrow-up"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="index === 0"
              :aria-label="`Naikkan keunggulan ${index + 1}`"
              @click="move(index, -1)"
            />
            <Button
              type="button"
              icon="pi pi-arrow-down"
              text
              rounded
              size="small"
              severity="secondary"
              :disabled="index === rows.length - 1"
              :aria-label="`Turunkan keunggulan ${index + 1}`"
              @click="move(index, 1)"
            />
            <Button
              type="button"
              icon="pi pi-trash"
              text
              rounded
              size="small"
              severity="danger"
              :aria-label="`Hapus keunggulan ${index + 1}`"
              @click="remove(row)"
            />
          </div>
        </div>
        <label :for="`highlight-description-${row.key}`" class="sr-only">
          Keterangan keunggulan {{ index + 1 }}
        </label>
        <InputText
          :id="`highlight-description-${row.key}`"
          v-model="row.description"
          placeholder="Keterangan singkat (opsional)"
          maxlength="160"
          size="small"
          fluid
          :invalid="!!errors.rows[row.key]?.description"
          @update:model-value="clearError(row)"
        />
        <Message
          v-if="errors.rows[row.key]?.description || errors.rows[row.key]?.icon"
          severity="error"
          size="small"
          variant="simple"
        >
          {{ errors.rows[row.key]?.description ?? errors.rows[row.key]?.icon }}
        </Message>
      </li>
    </ol>
    <p
      v-else
      class="rounded-lg border border-dashed border-surface-300 px-4 py-4 text-center text-sm text-surface-500"
    >
      Belum ada keunggulan.
    </p>

    <Button
      v-if="rows.length < MAX_CATEGORY_HIGHLIGHTS"
      type="button"
      label="Tambah keunggulan"
      icon="pi pi-plus"
      size="small"
      severity="secondary"
      variant="outlined"
      @click="addRow"
    />
    <Message v-if="errors.general" severity="error" size="small" variant="simple">
      {{ errors.general }}
    </Message>
  </fieldset>
</template>
