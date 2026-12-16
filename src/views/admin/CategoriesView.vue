<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'

import { createCategory, deleteCategory, getCategories, updateCategory } from '@/api/categories'
import { getFieldErrors } from '@/api/http'
import CategoryHighlightsEditor from '@/components/CategoryHighlightsEditor.vue'
import EmptyState from '@/components/EmptyState.vue'
import {
  createHighlightRow,
  hasHighlightErrors,
  highlightErrorsFromServer,
  toHighlightPayload,
  validateHighlightRows,
  type HighlightErrors,
  type HighlightRow,
} from '@/lib/categoryHighlights'
import type { Category, CategoryHighlight } from '@/types'

const toast = useToast()
const confirm = useConfirm()

// ---- Daftar ----
const categories = ref<Category[]>([])
const loading = ref(true)
const failed = ref(false)
const search = ref('')

// Jumlah kategori kecil, jadi pencarian cukup di sisi klien.
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return q ? categories.value.filter((c) => c.name.toLowerCase().includes(q)) : categories.value
})

async function load() {
  loading.value = true
  failed.value = false
  try {
    categories.value = await getCategories()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)

// ---- Form tambah/ubah ----
type Field = 'name' | 'description'

const dialogOpen = ref(false)
const editing = ref<Category | null>(null)
const form = reactive({ name: '', description: '' })
const errors = ref<Partial<Record<Field, string>>>({})
const saving = ref(false)
const highlightRows = ref<HighlightRow[]>([])
const highlightErrors = ref<HighlightErrors>({ rows: {} })

function openCreate() {
  editing.value = null
  Object.assign(form, { name: '', description: '' })
  highlightRows.value = []
  errors.value = {}
  highlightErrors.value = { rows: {} }
  dialogOpen.value = true
}

function openEdit(category: Category) {
  editing.value = category
  Object.assign(form, { name: category.name, description: category.description ?? '' })
  highlightRows.value = (category.highlights ?? []).map(createHighlightRow)
  errors.value = {}
  highlightErrors.value = { rows: {} }
  dialogOpen.value = true
}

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
    if (editing.value) {
      await updateCategory(editing.value.id, payload)
      toast.add({ severity: 'success', summary: 'Kategori diperbarui', life: 2500 })
    } else {
      await createCategory(payload)
      toast.add({ severity: 'success', summary: 'Kategori ditambahkan', life: 2500 })
    }
    dialogOpen.value = false
    await load()
  } catch (err) {
    // 422 → tampil di bawah field; error lain sudah di-toast oleh interceptor.
    const fieldErrors = getFieldErrors(err)
    errors.value = fieldErrors
    highlightErrors.value = highlightErrorsFromServer(fieldErrors, highlightRows.value)
  } finally {
    saving.value = false
  }
}

// ---- Hapus ----
const deletingId = ref<number | null>(null)

function askDelete(category: Category) {
  // Cek awal di klien agar admin langsung tahu alasannya. Backend tetap menolak (409)
  // bila data di layar sudah usang, mis. ada produk baru ditambahkan di tab lain.
  if (category.products_count > 0) {
    toast.add({
      severity: 'warn',
      summary: 'Kategori tidak dapat dihapus',
      detail: `"${category.name}" masih memiliki ${category.products_count} produk. Pindahkan atau hapus produknya terlebih dahulu.`,
      life: 5000,
    })
    return
  }
  confirm.require({
    header: 'Hapus kategori?',
    message: `Kategori "${category.name}" akan dihapus permanen.`,
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Batal', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Hapus', severity: 'danger' },
    accept: async () => {
      deletingId.value = category.id
      try {
        await deleteCategory(category.id)
        toast.add({ severity: 'success', summary: 'Kategori dihapus', life: 2500 })
      } catch {
        // 409/500 sudah di-toast oleh interceptor.
      } finally {
        deletingId.value = null
        await load()
      }
    },
  })
}

// ---- Menu aksi (titik tiga) per baris; satu Menu popup dipakai bersama ----
const rowMenu = ref<InstanceType<typeof Menu> | null>(null)
const rowMenuItems = ref<MenuItem[]>([])

function openRowMenu(event: Event, category: Category) {
  const hasProducts = category.products_count > 0
  rowMenuItems.value = [
    { label: 'Ubah', icon: 'pi pi-pencil', command: () => openEdit(category) },
    { separator: true },
    {
      label: 'Hapus',
      icon: 'pi pi-trash',
      danger: true,
      // Kategori yang masih punya produk tidak bisa dihapus (backend juga menolak, 409).
      disabled: hasProducts,
      hint: hasProducts ? `Masih ada ${category.products_count} produk` : undefined,
      command: () => askDelete(category),
    },
  ]
  rowMenu.value?.toggle(event)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <IconField class="sm:w-72">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="search"
          type="search"
          placeholder="Cari kategori…"
          aria-label="Cari kategori"
          fluid
        />
      </IconField>
      <Button
        label="Tambah Kategori"
        icon="pi pi-plus"
        class="btn-shine btn-neon"
        @click="openCreate"
      />
    </div>

    <EmptyState
      v-if="failed"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat kategori"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" :loading="loading" @click="load" />
    </EmptyState>

    <div
      v-else
      class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white [animation-delay:80ms]"
    >
      <DataTable :value="filtered" :loading="loading" data-key="id" row-hover>
        <template #empty>
          <div class="py-8 text-center text-surface-500">
            {{ search ? 'Kategori tidak ditemukan.' : 'Belum ada kategori.' }}
          </div>
        </template>

        <Column header="Nama">
          <template #body="{ data }">
            <div class="font-medium text-surface-900">{{ data.name }}</div>
            <div class="text-xs text-surface-500">{{ data.slug }}</div>
          </template>
        </Column>
        <Column header="Deskripsi">
          <template #body="{ data }">
            <span v-if="data.description" class="line-clamp-2 text-sm text-surface-600">
              {{ data.description }}
            </span>
            <span v-else class="text-sm italic text-surface-400">—</span>
          </template>
        </Column>
        <Column header="Keunggulan">
          <template #body="{ data }">
            <span
              v-if="data.highlights?.length"
              v-tooltip.top="data.highlights.map((h: CategoryHighlight) => h.title).join(', ')"
              class="inline-flex items-center gap-2 text-sm text-surface-600"
            >
              <span class="flex gap-1 text-primary-600" aria-hidden="true">
                <i
                  v-for="highlight in data.highlights.slice(0, 4)"
                  :key="highlight.title"
                  :class="`pi pi-${highlight.icon}`"
                  class="text-xs"
                />
              </span>
              {{ data.highlights.length }}
            </span>
            <span v-else class="text-sm text-amber-600">Belum diisi</span>
          </template>
        </Column>
        <Column header="Produk">
          <template #body="{ data }">
            <Tag :value="`${data.products_count} produk`" severity="secondary" />
          </template>
        </Column>
        <Column header-class="w-14" body-class="text-right">
          <template #header><span class="sr-only">Aksi</span></template>
          <template #body="{ data }">
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              aria-haspopup="true"
              :loading="deletingId === data.id"
              :aria-label="`Aksi untuk ${data.name}`"
              @click="openRowMenu($event, data)"
            />
          </template>
        </Column>
      </DataTable>

      <Menu ref="rowMenu" :model="rowMenuItems" popup>
        <template #item="{ item, props }">
          <a v-bind="props.action" :class="{ '!text-red-600': item.danger && !item.disabled }">
            <i :class="[item.icon, { '!text-red-600': item.danger && !item.disabled }]" />
            <span>
              {{ item.label }}
              <span v-if="item.hint" class="block text-xs text-surface-400">{{ item.hint }}</span>
            </span>
          </a>
        </template>
      </Menu>
    </div>

    <Dialog
      v-model:visible="dialogOpen"
      :header="editing ? 'Ubah Kategori' : 'Tambah Kategori'"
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
          @click="dialogOpen = false"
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
  </div>
</template>
