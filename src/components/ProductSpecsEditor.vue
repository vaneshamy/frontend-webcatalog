<script setup lang="ts">
import { computed, nextTick } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'

import { createSpecRow, SPEC_SUGGESTIONS, type SpecErrors, type SpecRow } from '@/lib/productSpecs'
import { MAX_KEY_SPECS, MAX_PRODUCT_SPECS } from '@/types'

/**
 * Editor spesifikasi produk: baris label + nilai yang bisa ditambah, diurutkan, dihapus,
 * dan ditandai sebagai spesifikasi kunci (maks. MAX_KEY_SPECS).
 */
const rows = defineModel<SpecRow[]>({ required: true })
const errors = defineModel<SpecErrors>('errors', { required: true })

const keyCount = computed(() => rows.value.filter((row) => row.is_key).length)
const canAdd = computed(() => rows.value.length < MAX_PRODUCT_SPECS)
/** Pintasan label yang belum dipakai. */
const suggestions = computed(() => {
  const used = new Set(rows.value.map((row) => row.label.trim().toLowerCase()))
  return SPEC_SUGGESTIONS.filter((label) => !used.has(label.toLowerCase()))
})

async function addRow(label = '') {
  if (!canAdd.value) return
  const row = createSpecRow({ label, value: '', is_key: false })
  rows.value = [...rows.value, row]
  await nextTick()
  document.getElementById(label ? `spec-value-${row.key}` : `spec-label-${row.key}`)?.focus()
}

function move(index: number, delta: -1 | 1) {
  const next = [...rows.value]
  const [row] = next.splice(index, 1)
  if (!row) return
  next.splice(index + delta, 0, row)
  rows.value = next
}

function remove(row: SpecRow) {
  rows.value = rows.value.filter((item) => item.key !== row.key)
  const rowErrors = { ...errors.value.rows }
  delete rowErrors[row.key]
  // Error umum (mis. terlalu banyak kunci) bisa saja sudah tidak berlaku; dicek ulang saat simpan.
  errors.value = { rows: rowErrors }
}

function toggleKey(row: SpecRow) {
  row.is_key = !row.is_key
  errors.value = { ...errors.value, general: undefined }
}

function clearError(row: SpecRow, field: 'label' | 'value') {
  const current = errors.value.rows[row.key]
  if (!current?.[field]) return
  const next = { ...current }
  delete next[field]
  const rowErrors = { ...errors.value.rows }
  if (next.label || next.value) rowErrors[row.key] = next
  else delete rowErrors[row.key]
  errors.value = { ...errors.value, rows: rowErrors }
}
</script>

<template>
  <section class="space-y-4 rounded-xl border border-surface-200 bg-white p-5 sm:p-6">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
        Spesifikasi
        <span class="font-sans text-sm font-normal normal-case tracking-normal text-surface-400"
          >(opsional)</span
        >
      </h2>
      <span class="text-sm text-surface-400">
        {{ rows.length }}/{{ MAX_PRODUCT_SPECS }} · {{ keyCount }}/{{ MAX_KEY_SPECS }} kunci
      </span>
    </div>
    <p class="text-sm leading-relaxed text-surface-500">
      Tandai hingga {{ MAX_KEY_SPECS }} spesifikasi sebagai <strong>Kunci</strong>: tampil sebagai
      chip di kartu katalog dan angka besar di halaman produk. Urutan di sini sama dengan urutan di
      katalog.
    </p>

    <ol v-if="rows.length > 0" class="space-y-3">
      <li
        v-for="(row, index) in rows"
        :key="row.key"
        class="grid gap-2 max-sm:rounded-lg max-sm:border max-sm:border-surface-200 max-sm:p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-start"
      >
        <div class="space-y-1">
          <label :for="`spec-label-${row.key}`" class="sr-only">
            Label spesifikasi {{ index + 1 }}
          </label>
          <InputText
            :id="`spec-label-${row.key}`"
            v-model="row.label"
            placeholder="Label, mis. Ketebalan"
            maxlength="60"
            fluid
            :invalid="!!errors.rows[row.key]?.label"
            @update:model-value="clearError(row, 'label')"
          />
          <Message
            v-if="errors.rows[row.key]?.label"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ errors.rows[row.key]?.label }}
          </Message>
        </div>
        <div class="space-y-1">
          <label :for="`spec-value-${row.key}`" class="sr-only">
            Nilai spesifikasi {{ index + 1 }}
          </label>
          <InputText
            :id="`spec-value-${row.key}`"
            v-model="row.value"
            placeholder="Nilai, mis. 0.75 mm"
            maxlength="100"
            fluid
            :invalid="!!errors.rows[row.key]?.value"
            @update:model-value="clearError(row, 'value')"
          />
          <Message
            v-if="errors.rows[row.key]?.value"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ errors.rows[row.key]?.value }}
          </Message>
        </div>
        <div class="flex items-center gap-1 sm:h-[2.625rem]">
          <button
            v-tooltip.top="
              !row.is_key && keyCount >= MAX_KEY_SPECS
                ? `Sudah ${MAX_KEY_SPECS} spesifikasi kunci`
                : 'Tampilkan sebagai spesifikasi kunci'
            "
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            :class="
              row.is_key
                ? 'border-primary-500 bg-primary-50 text-primary-700'
                : 'border-surface-200 text-surface-500 hover:border-surface-300 hover:text-surface-800'
            "
            :aria-pressed="row.is_key"
            :aria-label="`Spesifikasi kunci: ${row.label || `baris ${index + 1}`}`"
            :disabled="!row.is_key && keyCount >= MAX_KEY_SPECS"
            @click="toggleKey(row)"
          >
            <i :class="row.is_key ? 'pi pi-check-circle' : 'pi pi-circle'" class="text-xs" />
            Kunci
          </button>
          <Button
            type="button"
            icon="pi pi-arrow-up"
            text
            rounded
            size="small"
            severity="secondary"
            :disabled="index === 0"
            :aria-label="`Naikkan baris ${index + 1}`"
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
            :aria-label="`Turunkan baris ${index + 1}`"
            @click="move(index, 1)"
          />
          <Button
            type="button"
            icon="pi pi-trash"
            text
            rounded
            size="small"
            severity="danger"
            :aria-label="`Hapus baris ${index + 1}`"
            @click="remove(row)"
          />
        </div>
      </li>
    </ol>
    <p
      v-else
      class="rounded-lg border border-dashed border-surface-300 px-4 py-6 text-center text-sm text-surface-500"
    >
      Belum ada spesifikasi. Bagian spesifikasi baru tampil di katalog setelah diisi.
    </p>

    <div class="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        label="Tambah baris"
        icon="pi pi-plus"
        size="small"
        severity="secondary"
        variant="outlined"
        :disabled="!canAdd"
        @click="addRow()"
      />
      <template v-if="canAdd && suggestions.length > 0">
        <span class="text-xs text-surface-400">atau</span>
        <button
          v-for="label in suggestions"
          :key="label"
          type="button"
          class="rounded-full border border-dashed border-surface-300 px-2.5 py-1 text-xs text-surface-600 transition-colors hover:border-primary-400 hover:text-primary-600"
          @click="addRow(label)"
        >
          + {{ label }}
        </button>
      </template>
    </div>
    <Message v-if="errors.general" severity="error" size="small" variant="simple">
      {{ errors.general }}
    </Message>
  </section>
</template>
