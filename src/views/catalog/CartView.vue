<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'

import { getCatalogProduct } from '@/api/catalog'
import { isNotFound } from '@/api/http'
import EmptyState from '@/components/common/EmptyState.vue'
import ProductImage from '@/components/common/ProductImage.vue'
import { whatsappUrl } from '@/lib/company'
import { formatRupiah } from '@/lib/format'
import { buildOrderMessage } from '@/lib/orderMessage'
import { cartLineKey, useCartStore, type CartItem } from '@/stores/cart'
import type { Product } from '@/types'

const cart = useCartStore()
const toast = useToast()

/** Nama pembeli (opsional) ikut di pesan WhatsApp; disimpan agar tidak perlu diketik ulang. */
const NAME_STORAGE_KEY = 'kencana:customer-name'
const customerName = ref(localStorage.getItem(NAME_STORAGE_KEY) ?? '')

// ---- Samakan harga & stok dengan katalog terbaru ----
const syncing = ref(false)

onMounted(async () => {
  if (cart.items.length === 0) return
  syncing.value = true
  // Satu produk bisa ada di beberapa baris (pilihan varian berbeda) → cukup diambil sekali.
  const uniqueItems = [...new Map(cart.items.map((item) => [item.productId, item])).values()]
  const results = await Promise.all(
    uniqueItems.map(async (item): Promise<[number, Product | null] | null> => {
      try {
        return [item.productId, await getCatalogProduct(item.slug)]
      } catch (err) {
        // 404 = produk sudah tidak tampil di katalog; error lain → pakai data tersimpan.
        return isNotFound(err) ? [item.productId, null] : null
      }
    }),
  )
  const latest = new Map(results.filter((r) => r !== null))
  const removed = uniqueItems.filter((item) => latest.get(item.productId) === null)
  cart.sync(latest)
  if (removed.length > 0) {
    toast.add({
      severity: 'warn',
      summary: 'Keranjang diperbarui',
      detail: `${removed.map((item) => item.name).join(', ')} sudah tidak tersedia dan dihapus.`,
      life: 6000,
    })
  }
  syncing.value = false
})

// ---- Pilihan ----
const availableItems = computed(() => cart.items.filter((item) => item.stock > 0))
const allSelected = computed({
  get: () => availableItems.value.length > 0 && availableItems.value.every((item) => item.selected),
  set: (value: boolean) => cart.setAllSelected(value),
})
const hasSelection = computed(() => cart.items.some((item) => item.selected))

// ---- Pesan via WhatsApp ----
const orderUrl = computed(() =>
  whatsappUrl(
    buildOrderMessage(
      cart.selectedItems.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        unit: item.unit,
        variant: item.variant,
      })),
      customerName.value,
    ),
  ),
)

/**
 * Barang yang sudah dikirim keluar dari keranjang agar tidak terkirim dua kali. Karena pembeli
 * bisa saja batal di WhatsApp, daftar terakhir disimpan untuk "Kirim ulang" / "Kembalikan".
 */
const lastSent = ref<{ items: CartItem[]; url: string } | null>(null)

function sendOrder(event: MouseEvent) {
  if (cart.selectedItems.length === 0) return
  // Buka sendiri sebelum keranjang berubah: href tombol ikut berubah setelah barang dikeluarkan.
  event.preventDefault()
  const url = orderUrl.value
  window.open(url, '_blank', 'noopener')
  localStorage.setItem(NAME_STORAGE_KEY, customerName.value.trim())
  lastSent.value = { items: cart.takeSelected(), url }
}

function restoreLastSent() {
  if (!lastSent.value) return
  cart.restore(lastSent.value.items)
  lastSent.value = null
}
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary-600">Keranjang</p>
        <h1 class="font-display text-4xl font-bold uppercase text-surface-900">Daftar belanja</h1>
      </div>
      <RouterLink
        :to="{ name: 'catalog' }"
        class="group inline-flex items-center gap-2 text-sm font-medium text-surface-600 transition-colors hover:text-primary"
      >
        <i
          class="pi pi-arrow-left text-xs transition-transform duration-200 group-hover:-translate-x-1"
        />
        Lanjut pilih produk
      </RouterLink>
    </div>

    <!-- Konfirmasi setelah daftar dikirim -->
    <div
      v-if="lastSent"
      class="flex animate-fade-up flex-col gap-4 rounded-xl border border-green-200 bg-green-50 p-5 sm:flex-row sm:items-center"
      role="status"
    >
      <i class="pi pi-whatsapp text-3xl text-green-600" />
      <div class="flex-1">
        <p class="font-semibold text-green-900">Daftar belanja dikirim ke WhatsApp</p>
        <p class="text-sm text-green-800">
          {{ lastSent.items.length }} produk dikeluarkan dari keranjang. Tim KENCANA akan
          mengonfirmasi ketersediaan dan ongkos kirim lewat chat.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button
          as="a"
          :href="lastSent.url"
          target="_blank"
          rel="noopener"
          label="Kirim ulang"
          icon="pi pi-refresh"
          size="small"
          severity="success"
          variant="outlined"
        />
        <Button
          label="Kembalikan ke keranjang"
          icon="pi pi-undo"
          size="small"
          severity="secondary"
          text
          @click="restoreLastSent"
        />
      </div>
    </div>

    <EmptyState
      v-if="cart.items.length === 0 && lastSent"
      icon="pi pi-check-circle"
      title="Keranjang kosong"
      description="Semua barang sudah dikirim. Ada yang ingin ditambahkan?"
    >
      <Button
        as="router-link"
        :to="{ name: 'catalog' }"
        label="Lihat katalog"
        icon="pi pi-th-large"
      />
    </EmptyState>

    <EmptyState
      v-else-if="cart.items.length === 0"
      icon="pi pi-shopping-cart"
      title="Keranjang masih kosong"
      description="Tambahkan produk dari katalog, lalu pesan semuanya sekaligus lewat WhatsApp."
    >
      <Button
        as="router-link"
        :to="{ name: 'catalog' }"
        label="Lihat katalog"
        icon="pi pi-th-large"
      />
    </EmptyState>

    <div v-else class="grid items-start gap-6 lg:grid-cols-3">
      <!-- Daftar barang -->
      <div
        class="animate-fade-up overflow-hidden rounded-xl border border-surface-200 bg-white lg:col-span-2"
        :aria-busy="syncing"
      >
        <div
          class="flex items-center justify-between gap-3 border-b border-surface-200 bg-surface-50 px-4 py-3"
        >
          <label
            class="flex cursor-pointer items-center gap-3 text-sm font-medium text-surface-700"
          >
            <Checkbox
              v-model="allSelected"
              binary
              :disabled="availableItems.length === 0"
              input-id="cart-select-all"
            />
            Pilih semua ({{ availableItems.length }})
          </label>
          <Button
            label="Hapus yang dipilih"
            icon="pi pi-trash"
            size="small"
            text
            severity="danger"
            :disabled="!hasSelection"
            @click="cart.removeSelected()"
          />
        </div>

        <ul class="divide-y divide-surface-100">
          <li
            v-for="item in cart.items"
            :key="cartLineKey(item)"
            class="flex gap-3 p-4 sm:gap-4"
            :class="{ 'opacity-60': item.stock === 0 }"
          >
            <Checkbox
              v-model="item.selected"
              binary
              :disabled="item.stock === 0"
              :aria-label="`Pilih ${item.name}`"
              class="mt-1"
            />
            <RouterLink
              :to="{ name: 'product-detail', params: { slug: item.slug } }"
              class="h-20 w-24 shrink-0 overflow-hidden rounded-md border border-surface-200 bg-surface-100"
            >
              <ProductImage :src="item.imageUrl" :alt="item.name" />
            </RouterLink>
            <div class="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start">
              <div class="min-w-0 flex-1">
                <span
                  class="text-[11px] font-semibold uppercase tracking-[0.15em] text-primary-600"
                >
                  {{ item.categoryName }}
                </span>
                <RouterLink
                  :to="{ name: 'product-detail', params: { slug: item.slug } }"
                  class="block font-semibold leading-snug text-surface-900 hover:text-primary-600"
                >
                  {{ item.name }}
                </RouterLink>
                <p v-if="item.variant" class="text-sm font-medium text-surface-700">
                  {{ item.variant }}
                </p>
                <p class="text-sm text-surface-500">
                  {{ formatRupiah(item.price) }} / {{ item.unit }}
                </p>
                <p v-if="item.stock === 0" class="text-sm font-medium text-red-600">Stok habis</p>
              </div>
              <div class="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                <InputNumber
                  v-if="item.stock > 0"
                  :model-value="item.quantity"
                  :min="1"
                  :max="item.stock"
                  :allow-empty="false"
                  show-buttons
                  button-layout="horizontal"
                  increment-button-icon="pi pi-plus"
                  decrement-button-icon="pi pi-minus"
                  input-class="w-14 text-center"
                  :aria-label="`Jumlah ${item.name}`"
                  @update:model-value="(value) => cart.setQuantity(cartLineKey(item), value ?? 1)"
                />
                <span class="font-display text-xl font-bold text-surface-900">
                  {{ formatRupiah(item.price * item.quantity) }}
                </span>
              </div>
            </div>
            <Button
              icon="pi pi-times"
              text
              rounded
              severity="secondary"
              size="small"
              :aria-label="`Hapus ${item.name} dari keranjang`"
              class="shrink-0 self-start"
              @click="cart.remove(cartLineKey(item))"
            />
          </li>
        </ul>
      </div>

      <!-- Ringkasan -->
      <aside
        class="animate-fade-up space-y-4 rounded-xl border border-surface-200 bg-white p-5 [animation-delay:80ms] lg:sticky lg:top-24"
      >
        <h2 class="font-display text-xl font-bold uppercase tracking-wide text-surface-900">
          Ringkasan
        </h2>
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between">
            <dt class="text-surface-500">Produk dipilih</dt>
            <dd class="font-medium text-surface-900">{{ cart.selectedItems.length }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-surface-500">Ongkos kirim</dt>
            <dd class="text-right text-surface-700">Dikonfirmasi lewat WhatsApp</dd>
          </div>
          <div class="flex items-end justify-between border-t border-surface-100 pt-3">
            <dt class="text-surface-500">Perkiraan total</dt>
            <dd class="font-display text-3xl font-bold text-surface-900">
              {{ formatRupiah(cart.selectedTotal) }}
            </dd>
          </div>
        </dl>

        <div class="space-y-1.5">
          <label for="cart-name" class="block text-sm font-medium text-surface-700">
            Nama Anda <span class="font-normal text-surface-400">(opsional)</span>
          </label>
          <InputText
            id="cart-name"
            v-model="customerName"
            maxlength="100"
            autocomplete="name"
            fluid
          />
        </div>

        <Button
          as="a"
          :href="cart.selectedItems.length > 0 ? orderUrl : undefined"
          target="_blank"
          rel="noopener"
          label="Pesan via WhatsApp"
          icon="pi pi-whatsapp"
          class="btn-shine btn-neon w-full"
          :disabled="cart.selectedItems.length === 0"
          :aria-disabled="cart.selectedItems.length === 0"
          @click="sendOrder"
        />
        <p class="text-xs leading-relaxed text-surface-500">
          Daftar produk yang dicentang akan terkirim ke Halo KENCANA. Total belum termasuk ongkos
          kirim: ongkir, ketersediaan, dan harga akhir dikonfirmasi lewat WhatsApp, lalu Anda
          menerima nota pesanan.
        </p>
      </aside>
    </div>
  </section>
</template>
