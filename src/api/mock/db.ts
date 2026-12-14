/**
 * Database tiruan in-memory (SEMENTARA, sebelum backend siap).
 * Reset setiap halaman di-reload. Isinya meniru hasil seeder backend.
 */
import type { ProductStatus, User } from '@/types'

export interface CategoryRow {
  id: number
  name: string
  slug: string
  description: string | null
  created_at: string
  updated_at: string
}

export interface ProductRow {
  id: number
  category_id: number
  name: string
  slug: string
  price: number
  stock: number
  description: string | null
  status: ProductStatus
  image_url: string | null
  created_at: string
  updated_at: string
}

export const MOCK_ADMIN: User & { password: string } = {
  id: 1,
  name: 'Admin Kencana',
  email: 'admin@kencana.test',
  password: 'password123',
}
export const MOCK_TOKEN = 'mock-token'

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Slug unik: tambahkan akhiran -2, -3, ... jika sudah dipakai. */
export function uniqueSlug(name: string, taken: string[]): string {
  const base = slugify(name) || 'item'
  let slug = base
  for (let i = 2; taken.includes(slug); i++) slug = `${base}-${i}`
  return slug
}

const day = (d: number, h = 9) => new Date(Date.UTC(2026, 11, d, h)).toISOString()

const categorySeed: [string, string][] = [
  ['Rangka Atap', 'Profil kanal C baja ringan untuk kuda-kuda atap.'],
  ['Reng', 'Reng baja ringan penopang penutup atap.'],
  ['Genteng Metal', 'Genteng metal berpasir dan genteng metal pelapis warna.'],
  ['Spandek', 'Atap dan dinding spandek berbagai ketebalan.'],
  ['Aksesoris', 'Sekrup, bracket, dan perlengkapan pemasangan.'],
  ['Plafon', 'Rangka plafon hollow dan aksesorisnya.'],
]

export const categories: CategoryRow[] = categorySeed.map(([name, description], i) => ({
  id: i + 1,
  name,
  slug: slugify(name),
  description,
  created_at: day(1 + i),
  updated_at: day(1 + i),
}))

// [kategori id, nama, harga, stok, status]
const productSeed: [number, string, number, number, ProductStatus][] = [
  [1, 'Kanal C 75 x 0.75 mm', 98000, 240, 'published'],
  [1, 'Kanal C 75 x 1.00 mm', 128000, 150, 'published'],
  [1, 'Kanal C 100 x 1.00 mm', 165000, 80, 'published'],
  [1, 'Kanal C 75 x 0.65 mm', 86000, 0, 'published'],
  [1, 'Kanal C 150 x 1.20 mm', 245000, 20, 'draft'],
  [2, 'Reng 30 x 0.45 mm', 42000, 500, 'published'],
  [2, 'Reng 35 x 0.50 mm', 48000, 320, 'published'],
  [2, 'Reng 30 x 0.35 mm', 36000, 0, 'archived'],
  [3, 'Genteng Metal Pasir Merah', 38000, 900, 'published'],
  [3, 'Genteng Metal Pasir Hitam', 38000, 640, 'published'],
  [3, 'Genteng Metal Glossy Biru', 41000, 210, 'draft'],
  [3, 'Genteng Metal Classic Coklat', 35000, 0, 'archived'],
  [4, 'Spandek 0.30 mm Pasir', 65000, 400, 'published'],
  [4, 'Spandek 0.35 mm Warna', 72000, 260, 'published'],
  [4, 'Spandek Transparan', 95000, 60, 'draft'],
  [5, 'Sekrup Roofing 10 x 19 (isi 1000)', 185000, 75, 'published'],
  [5, 'Bracket L Baja Ringan', 3500, 3000, 'published'],
  [5, 'Bubungan Genteng Metal', 28000, 140, 'published'],
  [5, 'Talang Jurai Galvalum', 52000, 0, 'draft'],
  [5, 'Dynabolt 10 mm (isi 50)', 95000, 40, 'archived'],
]

export const products: ProductRow[] = productSeed.map(([category_id, name, price, stock, status], i) => ({
  id: i + 1,
  category_id,
  name,
  slug: slugify(name),
  price,
  stock,
  description: `${name} — produk Kencana, ahlinya baja ringan. Kualitas terjamin untuk konstruksi rumah dan bangunan.`,
  status,
  image_url: null,
  created_at: day(1 + Math.floor(i / 2), 8 + (i % 8)),
  updated_at: day(1 + Math.floor(i / 2), 8 + (i % 8)),
}))

export const nextId = (rows: { id: number }[]) => Math.max(0, ...rows.map((r) => r.id)) + 1
