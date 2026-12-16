<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'

import { createCategory, updateCategory } from '@/api/categories'
import { getFieldErrors } from '@/api/http'
import CategoryHighlightsEditor from '@/components/admin/CategoryHighlightsEditor.vue'
import {
  createHighlightRow,
  hasHighlightErrors,
  highlightErrorsFromServer,
  toHighlightPayload,
  validateHighlightRows,
  type HighlightErrors,
  type HighlightRow,
} from '@/lib/categoryHighlights'
import type { Category } from '@/types'

/**
 * Dialog tambah/ubah kategori beserta keunggulannya.
 * `category` null → mode tambah. Form diisi ulang setiap dialog dibuka.
 */
const { category } = defineProps<{ category: Category | null }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ saved: [category: Category] }>()

const toast = useToast()

type Field = 'name' | 'description'

const form = reactive({ name: '', description: '' })
const errors = ref<Partial<Record<Field, string>>>({})
const saving = ref(false)
const highlightRows = ref<HighlightRow[]>([])
const highlightErrors = ref<HighlightErrors>({ rows: {} })

watch(visible, (open) => {
  if (!open) return
  Object.assign(form, { name: category?.name ?? '', description: category?.description ?? '' })
  highlightRows.value = (category?.highlights ?? []).map(createHighlightRow)
  errors.value = {}
  highlightErrors.value = { rows: {} }
})

function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  const name = form.name.trim()
  if (!name) e.name = 'Nama kategori wajib diisi.'
  else if (name.length > 100) e.name = 'Nama kategori maksimal 100 karakter.'
  errors.value = e
  highlightErrors.value = validateHighlightRows(highlightRows.value)
  return Object.keys(e).length === 0 && !hasHighlightErrors(highlightErrors.value)
}

async function save() {
  if (saving.value || !validate()) return
  saving.value = true
  const payload = {
    name: form.name.trim(),
    description: form.description.trim() || null,
    highlights: toHighlightPayload(highlightRows.value),
  }
  try {
    const saved = category
      ? await updateCategory(category.id, payload)
      : await createCategory(payload)
    toast.add({
      severity: 'success',
      summary: category ? 'Kategori diperbarui' : 'Kategori ditambahkan',
      life: 2500,
    })
    visible.value = false
    emit('saved', saved)
  } catch (err) {
    // 422 → tampil di bawah field; error lain sudah di-toast oleh interceptor.
    const fieldErrors = getFieldErrors(err)
    errors.value = fieldErrors
    highlightErrors.value = highlightErrorsFromServer(fieldErrors, highlightRows.value)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="category ? 'Ubah Kategori' : 'Tambah Kategori'"
    modal
    :draggable="false"
    class="w-full max-w-xl"
    :breakpoints="{ '640px': '95vw' }"
  >
    <form id="category-form" class="space-y-5" novalidate @submit.prevent="save">
      <div class="space-y-1.5">
        <label for="category-name" class="block text-sm font-medium text-surface-700">
          Nama <span class="text-red-500">*</span>
        </label>
        <InputText
          id="category-name"
          v-model="form.name"
          maxlength="100"
          autofocus
          fluid
          :invalid="!!errors.name"
          @update:model-value="delete errors.name"
        />
        <Message v-if="errors.name" severity="error" size="small" variant="simple">
          {{ errors.name }}
        </Message>
      </div>
      <div class="space-y-1.5">
        <label for="category-description" class="block text-sm font-medium text-surface-700">
          Deskripsi
        </label>
        <Textarea
          id="category-description"
          v-model="form.description"
          rows="3"
          auto-resize
          fluid
          :invalid="!!errors.description"
        />
        <Message v-if="errors.description" severity="error" size="small" variant="simple">
          {{ errors.description }}
        </Message>
      </div>
      <CategoryHighlightsEditor v-model="highlightRows" v-model:errors="highlightErrors" />
    </form>

    <template #footer>
      <Button
        label="Batal"
        severity="secondary"
        variant="outlined"
        :disabled="saving"
        @click="visible = false"
      />
      <Button
        type="submit"
        form="category-form"
        label="Simpan"
        icon="pi pi-check"
        :loading="saving"
      />
    </template>
  </Dialog>
</template>
