<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'

import { getFieldErrors, isNotFound } from '@/api/http'
import { createOrder, getOrder, updateOrder } from '@/api/orders'
import { getProducts } from '@/api/products'
import EmptyState from '@/components/EmptyState.vue'
import { formatRupiah } from '@/lib/format'
import { parseOrderMessage } from '@/lib/orderMessage'
import type { Order, OrderFulfillment, OrderPayload, Product } from '@/types'

/** Sama dengan OrderRequest::MAX_ITEMS / MAX_QUANTITY di backend. */
const MAX_ITEMS = 50
const MAX_QUANTITY = 1_000_000
/** Batas per_page daftar produk admin. */
const PRODUCTS_PER_PAGE = 100

type Field =
  | 'customer_name'
  | 'customer_phone'
  | 'note'
  | 'fulfillment'
  | 'shipping_cost'
  | 'shipping_address'
  | 'items'

const FULFILLMENT_OPTIONS: { label: string; value: OrderFulfillment; icon: string }[] = [
  { label: 'Diantar', value: 'delivery', icon: 'pi pi-truck' },
  { label: 'Ambil sendiri', value: 'pickup', icon: 'pi pi-building' },
]
/** Sama dengan OrderRequest::MAX_SHIPPING_COST. */
const MAX_SHIPPING_COST = 100_000_000

interface ItemRow {
  /** Kunci v-for lokal. */
  key: number
  productId: number | null
  quantity: number | null
}

const route = useRoute()
const router = useRouter()
const toast = useToast()

const isEdit = computed(() => route.name === 'admin-order-edit')
const orderId = computed(() => Number(route.params.id))

// ---- State ----
const products = ref<Product[]>([])
const form = reactive({
  customer_name: '',
  customer_phone: '',
  note: '',
  fulfillment: 'delivery' as OrderFulfillment,
  /** Ongkir yang disepakati lewat WhatsApp; null = belum diisi. */
  shipping_cost: null as number | null,
  shipping_address: '',
})
let nextKey = 0
const newRow = (productId: number | null = null, quantity: number | null = 1): ItemRow => ({
  key: nextKey++,
  productId,
  quantity,
})
const rows = ref<ItemRow[]>([newRow()])
const errors = ref<Partial<Record<Field, string>>>({})
/** Error per baris barang, mis. { 0: 'Pilih produk.' }. */
const rowErrors = ref<Record<number, string>>({})
const loading = ref(true)
const problem = ref<'not-found' | 'locked' | 'error' | null>(null)
const lockedOrder = ref<Order | null>(null)
const saving = ref(false)

const productById = computed(() => new Map(products.value.map((p) => [p.id, p])))
const productOptions = computed(() =>
  products.value.map((p) => ({
    value: p.id,
    label: p.name,
    hint: `${formatRupiah(p.price)} · stok ${p.stock.toLocaleString('id-ID')}`,
  })),
)

/** Semua produk (semua status): admin boleh mencatat penjualan produk Draft sekalipun. */
async function loadAllProducts(): Promise<Product[]> {
  const all: Product[] = []
  for (let page = 1; ; page++) {
    const result = await getProducts({
      page,
      per_page: PRODUCTS_PER_PAGE,
      sort: 'name',
      direction: 'asc',
    })
    all.push(...result.data)
    if (page >= result.meta.last_page) return all
  }
}

async function load() {
  loading.value = true
  problem.value = null
  try {
    const [allProducts, order] = await Promise.all([
      loadAllProducts(),
      isEdit.value ? getOrder(orderId.value) : Promise.resolve(null),
    ])
    products.value = allProducts
    if (order) {
      if (order.status !== 'pending') {
        lockedOrder.value = order
        problem.value = 'locked'
        return
      }
      Object.assign(form, {
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        note: order.note ?? '',
        fulfillment: order.fulfillment,
        shipping_cost: order.fulfillment === 'delivery' ? order.shipping_cost : null,
        shipping_address: order.shipping_address ?? '',
      })
      // Baris yang produknya sudah dihapus dikosongkan agar admin memilih ulang.
      rows.value = order.items.map((item) => newRow(item.product_id, item.quantity))
    }
  } catch (err) {
    problem.value = isNotFound(err) ? 'not-found' : 'error'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.fullPath,
  () => {
    if (route.name === 'admin-order-create' || route.name === 'admin-order-edit') load()
  },
  { immediate: true },
)

// ---- Baris barang ----
function addRow() {
  if (rows.value.length < MAX_ITEMS) rows.value.push(newRow())
}

function removeRow(index: number) {
  rows.value.splice(index, 1)
  rowErrors.value = {}
  if (rows.value.length === 0) rows.value.push(newRow())
}

/** Produk yang sudah dipakai baris lain tidak bisa dipilih lagi. */
function optionsFor(row: ItemRow) {
  const used = new Set(rows.value.filter((r) => r !== row).map((r) => r.productId))
  return productOptions.value.map((option) => ({ ...option, disabled: used.has(option.value) }))
}

const subtotal = (row: ItemRow) =>
  (productById.value.get(row.productId ?? -1)?.price ?? 0) * (row.quantity ?? 0)
const itemsTotal = computed(() => rows.value.reduce((sum, row) => sum + subtotal(row), 0))
const isDelivery = computed(() => form.fulfillment === 'delivery')
const shippingCost = computed(() => (isDelivery.value ? (form.shipping_cost ?? 0) : 0))
const total = computed(() => itemsTotal.value + shippingCost.value)

/** Stok baru dipotong saat dikonfirmasi; di sini hanya peringatan. */
function stockWarning(row: ItemRow): string | null {
  const product = productById.value.get(row.productId ?? -1)
  if (!product || !row.quantity || row.quantity <= product.stock) return null
  return `Stok saat ini ${product.stock.toLocaleString('id-ID')}; pesanan belum bisa dikonfirmasi.`
}

// ---- Isi dari pesan WhatsApp ----
const pasteOpen = ref(false)
const pasteText = ref('')
const pasteMessage = ref<{ severity: 'success' | 'warn'; text: string } | null>(null)

function applyPastedMessage() {
  const parsed = parseOrderMessage(pasteText.value)
  const byName = new Map(products.value.map((p) => [p.name.trim().toLowerCase(), p]))
  const matched: ItemRow[] = []
  const unknown: string[] = []
  /** Pilihan varian per barang, mis. "Spandek — Warna: Biru × 4", dicatat di Catatan. */
  const variantNotes: string[] = []
  for (const item of parsed.items) {
    const product = byName.get(item.name.trim().toLowerCase())
    if (!product) {
      unknown.push(item.name)
      continue
    }
    // Produk sama dengan pilihan varian berbeda → satu baris, jumlahnya digabung.
    const existing = matched.find((row) => row.productId === product.id)
    if (existing) existing.quantity = (existing.quantity ?? 0) + item.quantity
    else matched.push(newRow(product.id, item.quantity))
    if (item.variant) {
      variantNotes.push(
        `${product.name} — ${item.variant} × ${item.quantity.toLocaleString('id-ID')}`,
      )
    }
  }

  if (matched.length === 0) {
    pasteMessage.value = {
      severity: 'warn',
      text: 'Tidak ada produk yang dikenali. Pastikan pesan berasal dari tombol pesan di katalog.',
    }
    return
  }

  rows.value = matched.slice(0, MAX_ITEMS)
  rowErrors.value = {}
  delete errors.value.items
  if (parsed.customerName && !form.customer_name) form.customer_name = parsed.customerName
  if (variantNotes.length > 0) {
    const note = `Pilihan varian:\n${variantNotes.join('\n')}`
    form.note = (form.note.trim() ? `${form.note.trim()}\n${note}` : note).slice(0, 500)
  }
  pasteMessage.value = unknown.length
    ? {
        severity: 'warn',
        text: `${matched.length} produk terisi. Tidak dikenali: ${unknown.join(', ')}. Tambahkan manual.`,
      }
    : { severity: 'success', text: `${matched.length} produk terisi dari pesan.` }
  pasteText.value = ''
  pasteOpen.value = false
}

// ---- Simpan ----
function validate(): boolean {
  const e: Partial<Record<Field, string>> = {}
  const r: Record<number, string> = {}
  if (!form.customer_name.trim()) e.customer_name = 'Nama pembeli wajib diisi.'
  if (!form.customer_phone.trim()) e.customer_phone = 'Nomor WhatsApp pembeli wajib diisi.'
  if (isDelivery.value && form.shipping_cost === null) {
    e.shipping_cost = 'Ongkos kirim wajib diisi (isi 0 bila gratis).'
  }
  if (isDelivery.value && !form.shipping_address.trim()) {
    e.shipping_address = 'Alamat kirim wajib diisi.'
  }
  rows.value.forEach((row, index) => {
    if (!row.productId) r[index] = 'Pilih produk.'
    else if (!row.quantity || row.quantity < 1) r[index] = 'Jumlah minimal 1.'
  })
  errors.value = e
  rowErrors.value = r
  return Object.keys(e).length === 0 && Object.keys(r).length === 0
}

async function submit() {
  if (saving.value || !validate()) return
  saving.value = true
  const payload: OrderPayload = {
    customer_name: form.customer_name.trim(),
    customer_phone: form.customer_phone.trim(),
    note: form.note.trim() || null,
    fulfillment: form.fulfillment,
    shipping_cost: isDelivery.value ? form.shipping_cost : null,
    shipping_address: isDelivery.value ? form.shipping_address.trim() || null : null,
    items: rows.value.map((row) => ({ product_id: row.productId!, quantity: row.quantity! })),
  }
  try {
    const order = isEdit.value
      ? await updateOrder(orderId.value, payload)
      : await createOrder(payload)
    toast.add({
      severity: 'success',
      summary: isEdit.value ? 'Pesanan diperbarui' : 'Pesanan dicatat',
      detail: `${order.code} · ${formatRupiah(order.total)}`,
      life: 2500,
    })
    // Detail langsung membuka nota agar admin bisa mengunduh & mengirimkannya ke pembeli.
    await router.push({
      name: 'admin-order-detail',
      params: { id: order.id },
      query: { nota: '1' },
    })
  } catch (err) {
    // 422 → tampil di field/baris masing-masing; error lain sudah di-toast interceptor.
    const fieldErrors = getFieldErrors(err)
    const e: Partial<Record<Field, string>> = {}
    const r: Record<number, string> = {}
    for (const [key, message] of Object.entries(fieldErrors)) {
      const rowMatch = /^items\.(\d+)\./.exec(key)
      if (rowMatch) r[Number(rowMatch[1])] = message
      else e[key as Field] = message
    }
    errors.value = e
    rowErrors.value = r
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <RouterLink
      :to="
        isEdit ? { name: 'admin-order-detail', params: { id: orderId } } : { name: 'admin-orders' }
      "
      class="inline-flex items-center gap-2 text-sm font-medium text-surface-600 hover:text-primary"
    >
      <i class="pi pi-arrow-left text-xs" />
      {{ isEdit ? 'Kembali ke detail pesanan' : 'Kembali ke daftar pesanan' }}
    </RouterLink>

    <div v-if="loading" class="grid gap-6 lg:grid-cols-3" aria-busy="true">
      <Skeleton class="lg:col-span-2" height="24rem" border-radius="0.75rem" />
      <Skeleton height="16rem" border-radius="0.75rem" />
    </div>

    <EmptyState
      v-else-if="problem === 'not-found'"
      icon="pi pi-search"
      title="Pesanan tidak ditemukan"
      description="Pesanan ini tidak ada."
    >
      <Button as="router-link" :to="{ name: 'admin-orders' }" label="Ke daftar pesanan" />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'locked' && lockedOrder"
      icon="pi pi-lock"
      title="Pesanan tidak bisa diubah"
      :description="`${lockedOrder.code} sudah ${lockedOrder.status_label.toLowerCase()}. Hanya pesanan berstatus Baru yang bisa diubah.`"
    >
      <Button
        as="router-link"
        :to="{ name: 'admin-order-detail', params: { id: lockedOrder.id } }"
        label="Lihat detail pesanan"
      />
    </EmptyState>

    <EmptyState
      v-else-if="problem === 'error'"
      icon="pi pi-exclamation-triangle"
      title="Gagal memuat data"
      description="Terjadi kendala saat mengambil data. Silakan coba lagi."
    >
      <Button label="Coba lagi" icon="pi pi-refresh" @click="load" />
    </EmptyState>

    <form v-else class="grid gap-6 lg:grid-cols-3" novalidate @submit.prevent="submit">
      <!-- Barang -->
      <section
        class="animate-fade-up space-y-4 rounded-xl border border-surface-200 bg-white p-5 sm:p-6 lg:col-span-2"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
            Barang Dipesan
          </h2>
          <Button
            type="button"
            label="Isi dari pesan WhatsApp"
            icon="pi pi-whatsapp"
            size="small"
            severity="secondary"
            variant="outlined"
            :aria-expanded="pasteOpen"
            @click="pasteOpen = !pasteOpen"
          />
        </div>

        <div v-if="pasteOpen" class="space-y-2 rounded-lg bg-surface-50 p-4">
          <label for="order-paste" class="block text-sm font-medium text-surface-700">
            Tempel pesan dari pembeli
          </label>
          <Textarea
            id="order-paste"
            v-model="pasteText"
            rows="5"
            placeholder="Halo KENCANA, saya ingin memesan:&#10;1. Kanal C 75 — 10 × Rp 98.000 = …"
            fluid
            autofocus
          />
          <div class="flex justify-end gap-2">
            <Button type="button" label="Tutup" size="small" text @click="pasteOpen = false" />
            <Button
              type="button"
              label="Isi barang"
              icon="pi pi-check"
              size="small"
              :disabled="!pasteText.trim()"
              @click="applyPastedMessage"
            />
          </div>
        </div>
        <Message
          v-if="pasteMessage"
          :severity="pasteMessage.severity"
          size="small"
          closable
          @close="pasteMessage = null"
        >
          {{ pasteMessage.text }}
        </Message>

        <ol class="space-y-3">
          <li
            v-for="(row, index) in rows"
            :key="row.key"
            class="rounded-lg border border-surface-200 p-3"
          >
            <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_7.5rem_auto] sm:items-start">
              <Select
                v-model="row.productId"
                :options="optionsFor(row)"
                option-label="label"
                option-value="value"
                option-disabled="disabled"
                filter
                filter-placeholder="Cari produk…"
                placeholder="Pilih produk"
                :aria-label="`Produk baris ${index + 1}`"
                :invalid="!!rowErrors[index]"
                fluid
                @change="delete rowErrors[index]"
              >
                <template #option="{ option }">
                  <span class="flex flex-col">
                    <span>{{ option.label }}</span>
                    <span class="text-xs text-surface-500">{{ option.hint }}</span>
                  </span>
                </template>
              </Select>
              <InputNumber
                v-model="row.quantity"
                locale="id-ID"
                :min="1"
                :max="MAX_QUANTITY"
                :max-fraction-digits="0"
                show-buttons
                button-layout="horizontal"
                increment-button-icon="pi pi-plus"
                decrement-button-icon="pi pi-minus"
                input-class="w-full text-center"
                :aria-label="`Jumlah baris ${index + 1}`"
                fluid
              />
              <p class="self-center text-right font-semibold text-surface-900 sm:pt-0">
                {{ formatRupiah(subtotal(row)) }}
              </p>
              <Button
                type="button"
                icon="pi pi-trash"
                text
                rounded
                severity="danger"
                :aria-label="`Hapus baris ${index + 1}`"
                class="justify-self-end"
                @click="removeRow(index)"
              />
            </div>
            <Message
              v-if="rowErrors[index]"
              severity="error"
              size="small"
              variant="simple"
              class="mt-2"
            >
              {{ rowErrors[index] }}
            </Message>
            <Message
              v-else-if="stockWarning(row)"
              severity="warn"
              size="small"
              variant="simple"
              class="mt-2"
            >
              {{ stockWarning(row) }}
            </Message>
          </li>
        </ol>

        <Message v-if="errors.items" severity="error" size="small" variant="simple">
          {{ errors.items }}
        </Message>

        <div
          class="flex flex-wrap items-center justify-between gap-3 border-t border-surface-100 pt-4"
        >
          <Button
            type="button"
            label="Tambah barang"
            icon="pi pi-plus"
            size="small"
            text
            :disabled="rows.length >= MAX_ITEMS"
            @click="addRow"
          />
          <dl class="min-w-56 space-y-1 text-sm">
            <div class="flex justify-between gap-6">
              <dt class="text-surface-500">Subtotal barang</dt>
              <dd class="tabular-nums">{{ formatRupiah(itemsTotal) }}</dd>
            </div>
            <div class="flex justify-between gap-6">
              <dt class="text-surface-500">Ongkos kirim</dt>
              <dd class="tabular-nums">
                {{ isDelivery ? formatRupiah(shippingCost) : 'Ambil sendiri' }}
              </dd>
            </div>
            <div class="flex items-end justify-between gap-6 border-t border-surface-100 pt-2">
              <dt class="text-xs uppercase tracking-wide text-surface-500">Total</dt>
              <dd class="font-display text-3xl font-bold text-surface-900">
                {{ formatRupiah(total) }}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <!-- Pembeli -->
      <section
        class="animate-fade-up space-y-5 self-start rounded-xl border border-surface-200 bg-white p-5 [animation-delay:80ms] sm:p-6"
      >
        <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
          Pembeli
        </h2>
        <div class="space-y-1.5">
          <label for="customer-name" class="block text-sm font-medium text-surface-700">
            Nama <span class="text-red-500">*</span>
          </label>
          <InputText
            id="customer-name"
            v-model="form.customer_name"
            maxlength="100"
            fluid
            :invalid="!!errors.customer_name"
            @update:model-value="delete errors.customer_name"
          />
          <Message v-if="errors.customer_name" severity="error" size="small" variant="simple">
            {{ errors.customer_name }}
          </Message>
        </div>
        <div class="space-y-1.5">
          <label for="customer-phone" class="block text-sm font-medium text-surface-700">
            Nomor WhatsApp <span class="text-red-500">*</span>
          </label>
          <InputText
            id="customer-phone"
            v-model="form.customer_phone"
            type="tel"
            maxlength="30"
            placeholder="0812-3456-7890"
            fluid
            :invalid="!!errors.customer_phone"
            @update:model-value="delete errors.customer_phone"
          />
          <Message v-if="errors.customer_phone" severity="error" size="small" variant="simple">
            {{ errors.customer_phone }}
          </Message>
        </div>
        <div class="space-y-3 border-t border-surface-100 pt-5">
          <span id="fulfillment-label" class="block text-sm font-medium text-surface-700">
            Pengiriman <span class="text-red-500">*</span>
          </span>
          <SelectButton
            v-model="form.fulfillment"
            :options="FULFILLMENT_OPTIONS"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            aria-labelledby="fulfillment-label"
            class="w-full [&>*]:flex-1 max-sm:[&_.p-togglebutton-content]:px-1.5 [&_.p-togglebutton-content]:whitespace-nowrap"
            @change="delete errors.shipping_cost"
          >
            <template #option="{ option }">
              <i :class="option.icon" class="text-xs" />
              <span>{{ option.label }}</span>
            </template>
          </SelectButton>
          <template v-if="isDelivery">
            <div class="space-y-1.5">
              <label for="shipping-cost" class="block text-sm font-medium text-surface-700">
                Ongkos kirim <span class="text-red-500">*</span>
              </label>
              <InputNumber
                v-model="form.shipping_cost"
                input-id="shipping-cost"
                mode="currency"
                currency="IDR"
                locale="id-ID"
                :min="0"
                :max="MAX_SHIPPING_COST"
                :max-fraction-digits="0"
                placeholder="Sesuai kesepakatan di WhatsApp"
                fluid
                :invalid="!!errors.shipping_cost"
                @input="delete errors.shipping_cost"
              />
              <Message v-if="errors.shipping_cost" severity="error" size="small" variant="simple">
                {{ errors.shipping_cost }}
              </Message>
            </div>
            <div class="space-y-1.5">
              <label for="shipping-address" class="block text-sm font-medium text-surface-700">
                Alamat kirim <span class="text-red-500">*</span>
              </label>
              <Textarea
                id="shipping-address"
                v-model="form.shipping_address"
                rows="2"
                maxlength="500"
                auto-resize
                fluid
                :invalid="!!errors.shipping_address"
                @update:model-value="delete errors.shipping_address"
              />
              <Message
                v-if="errors.shipping_address"
                severity="error"
                size="small"
                variant="simple"
              >
                {{ errors.shipping_address }}
              </Message>
            </div>
          </template>
          <p v-else class="text-xs text-surface-500">
            Tanpa ongkos kirim; barang diambil di gudang.
          </p>
          <Message v-if="errors.fulfillment" severity="error" size="small" variant="simple">
            {{ errors.fulfillment }}
          </Message>
        </div>
        <div class="space-y-1.5">
          <label for="order-note" class="block text-sm font-medium text-surface-700">
            Catatan <span class="font-normal text-surface-400">(opsional)</span>
          </label>
          <Textarea
            id="order-note"
            v-model="form.note"
            rows="3"
            maxlength="500"
            placeholder="Mis. jadwal kirim atau pengambilan"
            auto-resize
            fluid
            :invalid="!!errors.note"
          />
          <Message v-if="errors.note" severity="error" size="small" variant="simple">
            {{ errors.note }}
          </Message>
        </div>
        <p class="rounded-lg bg-surface-50 p-3 text-xs leading-relaxed text-surface-600">
          Pesanan disimpan berstatus <strong>Baru</strong>. Stok baru dipotong saat pesanan
          dikonfirmasi.
        </p>
      </section>

      <div class="flex justify-end gap-2 lg:col-span-3">
        <Button
          as="router-link"
          :to="
            isEdit
              ? { name: 'admin-order-detail', params: { id: orderId } }
              : { name: 'admin-orders' }
          "
          label="Batal"
          severity="secondary"
          variant="outlined"
        />
        <Button
          type="submit"
          :label="isEdit ? 'Simpan Perubahan' : 'Simpan Pesanan'"
          icon="pi pi-check"
          :loading="saving"
          class="btn-shine btn-neon"
        />
      </div>
    </form>
  </div>
</template>
