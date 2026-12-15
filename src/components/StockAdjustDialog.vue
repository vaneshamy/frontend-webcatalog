<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber, { type InputNumberInputEvent } from 'primevue/inputnumber'
import Message from 'primevue/message'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'

import { getFieldErrors } from '@/api/http'
import { createStockMovement } from '@/api/stock'
import { usePublishStockWarning } from '@/composables/usePublishStockWarning'
import type {
  Product,
  StockDirection,
  StockMovement,
  SelectableStockReason,
  StockMovementPayload,
} from '@/types'

/**
 * Dialog Ubah Stok: catat barang masuk/keluar beserta alasannya. Stok baru dihitung server
 * (stok saat ini ± jumlah) dan tercatat di riwayat; stok tidak bisa menjadi minus.
 */
const props = defineProps<{
  /** Produk yang stoknya diubah; null = dialog tertutup. */
  product: Pick<Product, 'id' | 'name' | 'stock'> | null
}>()
const emit = defineEmits<{
  close: []
  saved: [product: Product, movement: StockMovement]
}>()

type Field = 'direction' | 'quantity' | 'reason' | 'note'

const DIRECTION_OPTIONS: { label: string; value: StockDirection; icon: string }[] = [
  { label: 'Barang masuk', value: 'in', icon: 'pi pi-arrow-down' },
  { label: 'Barang keluar', value: 'out', icon: 'pi pi-arrow-up' },
]
/** Alasan per arah; sama dengan aturan StockMovementReason di backend. */
const REASONS: Record<StockDirection, { label: string; value: SelectableStockReason }[]> = {
  in: [
    { label: 'Restock supplier', value: 'restock' },
    { label: 'Retur dari pembeli', value: 'return' },
    { label: 'Koreksi stok opname', value: 'opname' },
  ],
  out: [
    { label: 'Rusak / hilang', value: 'damaged' },
    { label: 'Koreksi stok opname', value: 'opname' },
  ],
}
const MAX_QUANTITY = 1_000_000

const toast = useToast()
const warnIfPublishedWithLowStock = usePublishStockWarning()

const direction = ref<StockDirection>('in')
const quantity = ref<number | null>(null)
const reason = ref<SelectableStockReason | null>('restock')
const note = ref('')
const errors = ref<Partial<Record<Field, string>>>({})
const saving = ref(false)

const visible = computed(() => props.product !== null)
const reasonOptions = computed(() => REASONS[direction.value])
const stockAfter = computed(() => {
  if (!props.product || !quantity.value) return null
  return props.product.stock + (direction.value === 'in' ? quantity.value : -quantity.value)
})
const insufficient = computed(() => stockAfter.value !== null && stockAfter.value < 0)

// Dibuka untuk produk lain → mulai dari form kosong.
watch(
  () => props.product?.id,
  (id) => {
    if (id === undefined) return
    direction.value = 'in'
    quantity.value = null
    reason.value = 'restock'
    note.value = ''
    errors.value = {}
  },
)

// Ganti arah: alasan yang tidak cocok diganti alasan pertama arah tersebut.
watch(direction, (value) => {
  if (!REASONS[value].some((option) => option.value === reason.value)) {
    reason.value = REASONS[value][0]?.value ?? null
  }
  delete errors.value.reason
})

/** InputNumber baru memperbarui v-model saat blur; baca nilai tiap ketikan agar pratinjau langsung. */
function onQuantityInput(event: InputNumberInputEvent) {
  const value = Number(event.value)
  quantity.value = event.value === null || event.value === '' || Number.isNaN(value) ? null : value
  delete errors.value.quantity
}

function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  if (!quantity.value || quantity.value < 1) e.quantity = 'Jumlah minimal 1.'
  else if (insufficient.value)
    e.quantity = `Stok tidak cukup. Stok saat ini ${props.product?.stock}.`
  if (!reason.value) e.reason = 'Alasan wajib dipilih.'
  errors.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  if (!props.product || saving.value || !validate()) return
  saving.value = true
  const payload: StockMovementPayload = {
    direction: direction.value,
    quantity: quantity.value!,
    reason: reason.value!,
    note: note.value.trim() || null,
  }
  const before = props.product.stock
  try {
    const result = await createStockMovement(props.product.id, payload)
    toast.add({
      severity: 'success',
      summary: 'Stok diperbarui',
      detail: `"${result.product.name}": ${before} → ${result.product.stock}`,
      life: 3000,
    })
    warnIfPublishedWithLowStock([result.product])
    emit('saved', result.product, result.data)
  } catch (err) {
    // 422 (mis. stok berubah oleh admin lain sehingga tidak cukup) tampil di field.
    errors.value = getFieldErrors(err)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    header="Ubah Stok"
    :style="{ width: '28rem' }"
    :breakpoints="{ '575px': '95vw' }"
    :closable="!saving"
    @update:visible="(value) => !value && emit('close')"
  >
    <form v-if="product" class="space-y-4" novalidate @submit.prevent="submit">
      <p class="text-sm text-surface-600">
        <span class="font-medium text-surface-900">{{ product.name }}</span>
        · stok saat ini
        <span class="font-semibold text-surface-900">{{
          product.stock.toLocaleString('id-ID')
        }}</span>
      </p>

      <SelectButton
        v-model="direction"
        :options="DIRECTION_OPTIONS"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        aria-label="Jenis perubahan stok"
        class="w-full [&>*]:flex-1"
      >
        <template #option="{ option }">
          <i :class="option.icon" class="text-xs" />
          <span>{{ option.label }}</span>
        </template>
      </SelectButton>

      <div class="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div class="space-y-1.5">
          <label for="stock-quantity" class="block text-sm font-medium text-surface-700">
            Jumlah <span class="text-red-500">*</span>
          </label>
          <InputNumber
            v-model="quantity"
            input-id="stock-quantity"
            locale="id-ID"
            :min="1"
            :max="MAX_QUANTITY"
            :max-fraction-digits="0"
            fluid
            autofocus
            :invalid="!!errors.quantity"
            @input="onQuantityInput"
          />
        </div>
        <div class="space-y-1.5">
          <label for="stock-reason" class="block text-sm font-medium text-surface-700">
            Alasan <span class="text-red-500">*</span>
          </label>
          <Select
            v-model="reason"
            input-id="stock-reason"
            :options="reasonOptions"
            option-label="label"
            option-value="value"
            fluid
            :invalid="!!errors.reason"
          />
        </div>
      </div>
      <Message v-if="errors.quantity" severity="error" size="small" variant="simple">
        {{ errors.quantity }}
      </Message>
      <Message v-if="errors.reason" severity="error" size="small" variant="simple">
        {{ errors.reason }}
      </Message>
      <p v-if="direction === 'out'" class="text-xs text-surface-500">
        Barang terjual dicatat lewat menu
        <RouterLink
          :to="{ name: 'admin-orders' }"
          class="font-medium text-primary-600 hover:underline"
          >Pesanan</RouterLink
        >: stok terpotong otomatis saat pesanan dikonfirmasi.
      </p>

      <div class="space-y-1.5">
        <label for="stock-note" class="block text-sm font-medium text-surface-700">
          Catatan <span class="font-normal text-surface-400">(opsional)</span>
        </label>
        <Textarea
          id="stock-note"
          v-model="note"
          rows="2"
          maxlength="255"
          placeholder="Mis. nomor surat jalan supplier"
          fluid
          :invalid="!!errors.note"
        />
        <Message v-if="errors.note" severity="error" size="small" variant="simple">
          {{ errors.note }}
        </Message>
      </div>

      <!-- Pratinjau hasil -->
      <div
        class="flex items-center justify-between rounded-lg px-4 py-3 text-sm"
        :class="insufficient ? 'bg-red-50 text-red-700' : 'bg-surface-50 text-surface-600'"
        aria-live="polite"
      >
        <span>{{ insufficient ? 'Stok tidak cukup' : 'Stok setelah disimpan' }}</span>
        <span class="font-display text-xl font-bold tabular-nums">
          {{ product.stock.toLocaleString('id-ID') }}
          <i class="pi pi-arrow-right mx-1 text-xs" />
          <span :class="insufficient ? 'text-red-600' : 'text-surface-900'">
            {{ stockAfter === null ? '–' : stockAfter.toLocaleString('id-ID') }}
          </span>
        </span>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Batal"
          severity="secondary"
          variant="outlined"
          :disabled="saving"
          @click="emit('close')"
        />
        <Button
          type="submit"
          label="Simpan"
          icon="pi pi-check"
          :loading="saving"
          :disabled="insufficient"
          class="btn-shine btn-neon"
        />
      </div>
    </form>
  </Dialog>
</template>
