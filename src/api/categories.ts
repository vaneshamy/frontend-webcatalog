import { http } from './http'
import type { Category, CategoryDetail, CategoryPayload, ProductStatus, Wrapped } from '@/types'

export async function getCategories(): Promise<Category[]> {
  const { data } = await http.get<Wrapped<Category[]>>('/admin/categories')
  return data.data
}

/** Detail kategori beserta jumlah produknya per status. */
export async function getCategory(id: number): Promise<CategoryDetail> {
  const { data } = await http.get<
    Wrapped<Category> & { meta: { status_counts: Record<ProductStatus, number> } }
  >(`/admin/categories/${id}`)
  return { ...data.data, status_counts: data.meta.status_counts }
}

export async function createCategory(payload: CategoryPayload): Promise<Category> {
  const { data } = await http.post<Wrapped<Category>>('/admin/categories', payload)
  return data.data
}

export async function updateCategory(id: number, payload: CategoryPayload): Promise<Category> {
  const { data } = await http.put<Wrapped<Category>>(`/admin/categories/${id}`, payload)
  return data.data
}

/** 409 jika kategori masih memiliki produk. */
export async function deleteCategory(id: number): Promise<void> {
  await http.delete(`/admin/categories/${id}`)
}
