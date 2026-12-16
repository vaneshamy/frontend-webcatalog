import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { DEFAULT_UNIT, type Product } from '@/types'

/**
 * Satu baris keranjang = satu produk dengan satu pilihan varian. Data produk disalin agar
 * keranjang bisa tampil tanpa menunggu API.
 */
export interface CartItem {
  productId: number
  /** Pilihan pembeli, mis. "Model: Celeste · Warna: Coklat"; '' bila produk tanpa varian. */
  variant: string
  slug: string
  name: string
  categoryName: string
  imageUrl: string | null
  price: number
  unit: string
  stock: number
  quantity: number
  /** Ikut dikirim saat "Pesan via WhatsApp". */
  selected: boolean
}

const STORAGE_KEY = 'kencana:cart'

/** Identitas baris: produk yang sama dengan pilihan berbeda menjadi baris terpisah. */
export function cartLineKey(item: Pick<CartItem, 'productId' | 'variant'>): string {
  return `${item.productId}|${item.variant}`
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.productId === 'number' &&
    typeof item.slug === 'string' &&
    typeof item.name === 'string' &&
    typeof item.price === 'number' &&
    typeof item.stock === 'number' &&
    typeof item.quantity === 'number' &&
    typeof item.selected === 'boolean' &&
    (item.variant === undefined || typeof item.variant === 'string') &&
    (item.unit === undefined || typeof item.unit === 'string')
  )
}

/** Isi localStorage bisa rusak/kedaluwarsa (versi lama, diubah manual) → abaikan yang tidak valid. */
function readStorage(): CartItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    // Keranjang versi lama belum punya `variant` / `unit`.
    return Array.isArray(parsed)
      ? parsed
          .filter(isCartItem)
          .map((item) => ({
            ...item,
            variant: item.variant ?? '',
            unit: item.unit ?? DEFAULT_UNIT,
          }))
      : []
  } catch {
    return []
  }
}

const clamp = (quantity: number, stock: number) =>
  Math.max(1, Math.min(Math.floor(quantity), stock))

/**
 * Keranjang pengunjung katalog, tersimpan di localStorage (tanpa akun). Pesanan tetap dikirim
 * lewat WhatsApp; keranjang hanya mengumpulkan barangnya.
 */
export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>(readStorage())

  watch(items, (value) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value)), { deep: true })

  // Keranjang diubah di tab lain → ikut diperbarui.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) items.value = readStorage()
  })

  const count = computed(() => items.value.length)
  const selectedItems = computed(() =>
    items.value.filter((item) => item.selected && item.stock > 0),
  )
  const selectedTotal = computed(() =>
    selectedItems.value.reduce((sum, item) => sum + item.price * item.quantity, 0),
  )

  function snapshot(product: Product) {
    return {
      slug: product.slug,
      name: product.name,
      categoryName: product.category.name,
      imageUrl: product.image_url,
      price: product.price,
      unit: product.unit,
      stock: product.stock,
    }
  }

  /** Tambah produk; bila baris yang sama sudah ada, jumlahnya ditambahkan (maksimal sebanyak stok). */
  function add(product: Product, quantity: number, variant = '') {
    if (product.stock < 1) return
    const key = cartLineKey({ productId: product.id, variant })
    const existing = items.value.find((item) => cartLineKey(item) === key)
    if (existing) {
      Object.assign(existing, snapshot(product), {
        quantity: clamp(existing.quantity + quantity, product.stock),
        selected: true,
      })
    } else {
      items.value.push({
        productId: product.id,
        variant,
        ...snapshot(product),
        quantity: clamp(quantity, product.stock),
        selected: true,
      })
    }
  }

  function setQuantity(lineKey: string, quantity: number) {
    const item = items.value.find((i) => cartLineKey(i) === lineKey)
    if (item && item.stock > 0) item.quantity = clamp(quantity, item.stock)
  }

  function remove(lineKey: string) {
    items.value = items.value.filter((item) => cartLineKey(item) !== lineKey)
  }

  function removeSelected() {
    items.value = items.value.filter((item) => !item.selected)
  }

  /** Keluarkan barang yang dipesan (dicentang & ada stok) dari keranjang, lalu kembalikan datanya. */
  function takeSelected(): CartItem[] {
    const taken = selectedItems.value.map((item) => ({ ...item }))
    const takenKeys = new Set(taken.map(cartLineKey))
    items.value = items.value.filter((item) => !takenKeys.has(cartLineKey(item)))
    return taken
  }

  /** Batalkan takeSelected: barang kembali ke keranjang (yang sudah ada lagi dilewati). */
  function restore(restored: CartItem[]) {
    const existingKeys = new Set(items.value.map(cartLineKey))
    items.value = [
      ...restored
        .filter((item) => !existingKeys.has(cartLineKey(item)))
        .map((item) => ({ ...item })),
      ...items.value,
    ]
  }

  function setAllSelected(selected: boolean) {
    items.value.forEach((item) => (item.selected = selected && item.stock > 0))
  }

  /**
   * Samakan dengan data katalog terbaru: harga/stok diperbarui, jumlah disesuaikan stok,
   * dan produk yang sudah tidak tampil di katalog dihapus.
   */
  function sync(latest: Map<number, Product | null>) {
    items.value = items.value.flatMap((item) => {
      if (!latest.has(item.productId)) return [item]
      const product = latest.get(item.productId)
      if (!product) return []
      return [
        {
          ...item,
          ...snapshot(product),
          quantity: product.stock > 0 ? clamp(item.quantity, product.stock) : item.quantity,
          selected: item.selected && product.stock > 0,
        },
      ]
    })
  }

  return {
    items,
    count,
    selectedItems,
    selectedTotal,
    add,
    setQuantity,
    remove,
    removeSelected,
    takeSelected,
    restore,
    setAllSelected,
    sync,
  }
})
