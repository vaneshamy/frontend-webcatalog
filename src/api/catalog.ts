import { http } from './http'
import type { CatalogQuery, Category, Paginated, Product, Wrapped } from '@/types'

/** Katalog publik: backend hanya mengembalikan produk berstatus published. */
export async function getCatalogProducts(query: CatalogQuery = {}): Promise<Paginated<Product>> {
  const { data } = await http.get<Paginated<Product>>('/catalog/products', { params: query })
  return data
}

/** 404 jika produk tidak ada atau belum published. */
export async function getCatalogProduct(slug: string): Promise<Product> {
  const { data } = await http.get<Wrapped<Product>>(`/catalog/products/${encodeURIComponent(slug)}`)
  return data.data
}

/** Kategori untuk filter; products_count = jumlah produk published. */
export async function getCatalogCategories(): Promise<Category[]> {
  const { data } = await http.get<Wrapped<Category[]>>('/catalog/categories')
  return data.data
}
