/**
 * Kontrak data antara frontend dan REST API Laravel (lihat backend-webcatalog/PLAN.md §5).
 * Bentuk respons mengikuti Laravel API Resource: objek tunggal dibungkus `data`,
 * koleksi berpaginasi berisi `data` + `meta`.
 */

export const PRODUCT_STATUSES = ['draft', 'published', 'archived'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export interface User {
  id: number
  name: string
  email: string
}

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
  /** Admin: semua produk. Katalog: hanya produk published. */
  products_count: number
  /** Disertakan di daftar kategori admin & katalog. */
  highlights?: CategoryHighlight[]
  created_at: string
  updated_at: string
}

/** Detail kategori untuk admin: jumlah produk per status (semua status, termasuk 0). */
export interface CategoryDetail extends Category {
  status_counts: Record<ProductStatus, number>
}

/** Batas keunggulan per kategori (sama dengan CategoryRequest::MAX_HIGHLIGHTS). */
export const MAX_CATEGORY_HIGHLIGHTS = 6

/** Keunggulan kategori; `icon` = nama PrimeIcons tanpa awalan `pi-` (lihat HIGHLIGHT_ICONS). */
export interface CategoryHighlight {
  icon: string
  title: string
  description: string | null
}

/** `highlights` hanya ada di detail produk katalog. */
export type CategorySummary = Pick<Category, 'id' | 'name' | 'slug' | 'highlights'>

export interface ProductImage {
  id: number
  url: string
}

/** Batas gambar per produk (sama dengan ProductRequest::MAX_IMAGES di backend). */
export const MAX_PRODUCT_IMAGES = 8

/** Batas baris spesifikasi & spesifikasi kunci (sama dengan ProductRequest di backend). */
export const MAX_PRODUCT_SPECS = 20
export const MAX_KEY_SPECS = 4

/** Satu baris spesifikasi, mis. "Ketebalan" = "0.75 mm". */
export interface ProductSpec {
  label: string
  value: string
  /** Spesifikasi kunci: chip di kartu katalog & angka besar di detail produk. */
  is_key: boolean
}

/** Saran satuan di form produk (admin tetap bisa mengetik satuan lain, maks. 20 karakter). */
export const UNIT_SUGGESTIONS = ['batang', 'lembar', 'pcs', 'm', 'm²', 'roll', 'dus', 'pak', 'set']
export const DEFAULT_UNIT = 'pcs'

/** Batas varian per jenis (sama dengan ProductRequest::MAX_VARIANTS_PER_TYPE di backend). */
export const MAX_VARIANTS_PER_TYPE = 12

export type ProductVariantType = 'model' | 'color'

/** Pilihan pembeli (model/warna); stok dan harga tetap milik produk. */
export interface ProductVariant {
  type: ProductVariantType
  name: string
  /** `#RRGGBB`, hanya untuk warna. */
  color_hex: string | null
  /** Foto galeri yang ditampilkan saat model ini dipilih. */
  image_id: number | null
}

export interface Product {
  id: number
  name: string
  slug: string
  /** Rupiah. Backend meng-cast kolom decimal ke angka di ProductResource. */
  price: number
  /** Satuan jual, mis. "batang", "lembar"; harga berlaku per satuan ini. */
  unit: string
  stock: number
  description: string | null
  status: ProductStatus
  /** URL cover (= images[0]), null bila tanpa gambar. */
  image_url: string | null
  /** Galeri terurut; indeks 0 adalah cover. */
  images: ProductImage[]
  /** Terurut; disertakan pada daftar & detail produk (admin dan katalog). */
  specs?: ProductSpec[]
  /** Model lebih dulu, lalu warna; disertakan pada detail produk (admin dan katalog). */
  variants?: ProductVariant[]
  category: CategorySummary
  created_at: string
  updated_at: string
}

export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
  from: number | null
  to: number | null
}

export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
}

export interface Wrapped<T> {
  data: T
}

export interface DashboardSummary {
  total_products: number
  total_categories: number
  status_counts: Record<ProductStatus, number>
  latest_products: Product[]
  /** Jumlah hal yang perlu ditindaklanjuti (stok & foto hanya menghitung produk Published). */
  attention: {
    out_of_stock: number
    low_stock: number
    stale_drafts: number
  }
  low_stock_threshold: number
  stale_draft_days: number
  /** Maks. 5 produk, terurut dari penjualan terbanyak dalam `top_selling_days` hari. */
  top_selling: TopSellingProduct[]
  top_selling_days: number
}

/** Produk terlaris: `sold` = jumlah unit "Terjual via WhatsApp" pada periode dashboard. */
export interface TopSellingProduct {
  product: Product
  sold: number
}

/** Notifikasi stok: produk Published yang stoknya habis/menipis. */
export interface StockAlerts {
  data: Pick<Product, 'id' | 'name' | 'stock'>[]
  meta: { total: number; out_of_stock: number; threshold: number }
}

export interface LoginResponse {
  token: string
  user: User
}

/** Bentuk body error dari Laravel (422 berisi `errors`, status lain hanya `message`). */
export interface ApiErrorBody {
  message: string
  errors?: Record<string, string[]>
}

// ---- Payload ----

export interface ResetPasswordPayload {
  token: string
  email: string
  password: string
  password_confirmation: string
}

export interface CategoryPayload {
  name: string
  description: string | null
  /** Daftar lengkap berurutan; menggantikan keunggulan lama (kosong = hapus semua). */
  highlights: CategoryHighlight[]
}

export interface ProductPayload {
  name: string
  category_id: number | null
  price: number | null
  unit: string
  /** Hanya dikirim saat menambah produk; setelah itu stok diubah lewat mutasi stok. */
  stock?: number | null
  description: string | null
  status: ProductStatus
  /**
   * Susunan akhir galeri: `{ id }` = gambar lama yang dipertahankan, `{ file }` = unggahan baru.
   * Elemen pertama menjadi cover; gambar lama yang tidak ada di sini dihapus.
   */
  images: ProductImageInput[]
  /** Daftar lengkap berurutan; menggantikan spesifikasi lama (kosong = hapus semua). */
  specs: ProductSpec[]
  /** Daftar lengkap; menggantikan varian lama (kosong = hapus semua). */
  variants: ProductVariantInput[]
}

/** `image_index` = posisi foto di `images` (susunan akhir galeri). */
export interface ProductVariantInput {
  type: ProductVariantType
  name: string
  color_hex: string | null
  image_index: number | null
}

export type ProductImageInput = { id: number } | { file: File }

// ---- Stok ----

export type StockDirection = 'in' | 'out'
export type StockMovementReason =
  'initial' | 'restock' | 'return' | 'sold' | 'damaged' | 'opname' | 'order_cancelled'
/** Alasan yang bisa dipilih di dialog Ubah Stok; penjualan dicatat lewat Pesanan. */
export type SelectableStockReason = Exclude<
  StockMovementReason,
  'initial' | 'sold' | 'order_cancelled'
>

/** Satu baris riwayat stok. `quantity` bertanda: + masuk, − keluar. */
export interface StockMovement {
  id: number
  quantity: number
  stock_after: number
  reason: StockMovementReason
  reason_label: string
  note: string | null
  /** Pesanan asal mutasi (terjual / dibatalkan); null untuk mutasi manual. */
  order: { id: number; code: string } | null
  /** null = dicatat sistem (mis. stok awal dari data lama). */
  user: { id: number; name: string } | null
  created_at: string
}

export interface StockMovementPayload {
  direction: StockDirection
  quantity: number
  reason: SelectableStockReason
  note: string | null
}

export interface StockMovementResult {
  data: StockMovement
  /** Produk dengan stok terbaru. */
  product: Product
}

// ---- Pesanan ----

export const ORDER_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** delivery = diantar, pickup = ambil sendiri (tanpa ongkir). */
export type OrderFulfillment = 'delivery' | 'pickup'

export interface OrderItem {
  id: number
  /** null = produknya sudah dihapus. */
  product_id: number | null
  /** Nama, harga, & satuan saat pesanan dibuat/diubah. */
  product_name: string
  unit_price: number
  unit: string
  quantity: number
  subtotal: number
  /** Data produk terkini; null bila produknya sudah dihapus. */
  product: { id: number; slug: string; stock: number } | null
}

export interface Order {
  id: number
  /** mis. ORD-00012 */
  code: string
  customer_name: string
  customer_phone: string
  note: string | null
  fulfillment: OrderFulfillment
  fulfillment_label: string
  shipping_cost: number
  shipping_address: string | null
  status: OrderStatus
  status_label: string
  /** Status tujuan yang diizinkan dari status sekarang. */
  next_statuses: OrderStatus[]
  /** Jumlah harga barang. */
  items_total: number
  /** Barang + ongkos kirim. */
  total: number
  items: OrderItem[]
  /** Admin pencatat; null bila akunnya sudah dihapus. */
  user: { id: number; name: string } | null
  created_at: string
  updated_at: string
}

export interface OrderPayload {
  customer_name: string
  customer_phone: string
  note: string | null
  fulfillment: OrderFulfillment
  /** Diabaikan server untuk pickup. */
  shipping_cost: number | null
  shipping_address: string | null
  items: { product_id: number; quantity: number }[]
}

export interface OrderQuery {
  search?: string
  status?: OrderStatus
  page?: number
}

// ---- Query ----

export interface CatalogQuery {
  search?: string
  /** slug kategori */
  category?: string
  page?: number
}

export const PRODUCT_SORT_FIELDS = ['created_at', 'name', 'price', 'stock'] as const
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number]
export type SortDirection = 'asc' | 'desc'
export type StockFilter = 'out' | 'low'

export interface AdminProductQuery {
  search?: string
  category_id?: number
  status?: ProductStatus
  page?: number
  per_page?: number
  /** out = stok habis, low = stok menipis. */
  stock?: StockFilter
  /** none = produk tanpa gambar. */
  image?: 'none'
  /** Tanpa `sort` backend mengurutkan dari yang terbaru. */
  sort?: ProductSortField
  direction?: SortDirection
}

export interface BulkActionResult {
  message: string
}
