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
  created_at: string
  updated_at: string
}

export type CategorySummary = Pick<Category, 'id' | 'name' | 'slug'>

export interface Product {
  id: number
  name: string
  slug: string
  /** Rupiah. Backend meng-cast kolom decimal ke angka di ProductResource. */
  price: number
  stock: number
  description: string | null
  status: ProductStatus
  image_url: string | null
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
}

export interface ProductPayload {
  name: string
  category_id: number | null
  price: number | null
  stock: number | null
  description: string | null
  status: ProductStatus
  /** File baru (opsional). */
  image?: File | null
  /** true = hapus gambar lama tanpa menggantinya. */
  remove_image?: boolean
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

export interface AdminProductQuery {
  search?: string
  category_id?: number
  status?: ProductStatus
  page?: number
  per_page?: number
  /** Tanpa `sort` backend mengurutkan dari yang terbaru. */
  sort?: ProductSortField
  direction?: SortDirection
}

export interface BulkActionResult {
  message: string
}
