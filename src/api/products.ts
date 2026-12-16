import { http } from './http'
import type {
  AdminProductQuery,
  BulkActionResult,
  Paginated,
  Product,
  ProductPayload,
  ProductStatus,
  Wrapped,
} from '@/types'

export async function getProducts(query: AdminProductQuery = {}): Promise<Paginated<Product>> {
  const { data } = await http.get<Paginated<Product>>('/admin/products', { params: query })
  return data
}

export async function getProduct(id: number): Promise<Product> {
  const { data } = await http.get<Wrapped<Product>>(`/admin/products/${id}`)
  return data.data
}

export async function createProduct(payload: ProductPayload): Promise<Product> {
  const { data } = await http.post<Wrapped<Product>>('/admin/products', toFormData(payload))
  return data.data
}

/** Dikirim sebagai POST + _method=PUT karena PHP tidak membaca multipart pada PUT. */
export async function updateProduct(id: number, payload: ProductPayload): Promise<Product> {
  const form = toFormData(payload)
  form.append('_method', 'PUT')
  const { data } = await http.post<Wrapped<Product>>(`/admin/products/${id}`, form)
  return data.data
}

export async function updateProductStatus(id: number, status: ProductStatus): Promise<Product> {
  const { data } = await http.patch<Wrapped<Product>>(`/admin/products/${id}/status`, { status })
  return data.data
}

export async function deleteProduct(id: number): Promise<void> {
  await http.delete(`/admin/products/${id}`)
}

/** Ubah status beberapa produk sekaligus (maks. 100). */
export async function bulkUpdateProductStatus(
  ids: number[],
  status: ProductStatus,
): Promise<BulkActionResult> {
  const { data } = await http.patch<BulkActionResult>('/admin/products/bulk-status', {
    ids,
    status,
  })
  return data
}

/** Hapus beberapa produk sekaligus beserta gambarnya (maks. 100). */
export async function bulkDeleteProducts(ids: number[]): Promise<BulkActionResult> {
  const { data } = await http.post<BulkActionResult>('/admin/products/bulk-delete', { ids })
  return data
}

/**
 * Produk selalu dikirim multipart agar gambar ikut dalam request yang sama.
 * `image_order[]` berisi token `id:{id}` / `new:{indeks images[]}`; kosong = hapus semua gambar.
 */
function toFormData(payload: ProductPayload): FormData {
  const form = new FormData()
  form.append('name', payload.name)
  form.append('category_id', payload.category_id?.toString() ?? '')
  form.append('price', payload.price?.toString() ?? '')
  form.append('unit', payload.unit)
  if (payload.stock !== undefined) form.append('stock', payload.stock?.toString() ?? '')
  form.append('description', payload.description ?? '')
  form.append('status', payload.status)
  let uploadIndex = 0
  for (const image of payload.images) {
    if ('file' in image) {
      form.append('images[]', image.file)
      form.append('image_order[]', `new:${uploadIndex++}`)
    } else {
      form.append('image_order[]', `id:${image.id}`)
    }
  }
  if (payload.images.length === 0) form.append('image_order', '')
  payload.specs.forEach((spec, index) => {
    form.append(`specs[${index}][label]`, spec.label)
    form.append(`specs[${index}][value]`, spec.value)
    form.append(`specs[${index}][is_key]`, spec.is_key ? '1' : '0')
  })
  // FormData tidak bisa mengirim array kosong; string kosong = hapus semua spesifikasi.
  if (payload.specs.length === 0) form.append('specs', '')
  payload.variants.forEach((variant, index) => {
    form.append(`variants[${index}][type]`, variant.type)
    form.append(`variants[${index}][name]`, variant.name)
    form.append(`variants[${index}][color_hex]`, variant.color_hex ?? '')
    form.append(`variants[${index}][image_index]`, variant.image_index?.toString() ?? '')
  })
  if (payload.variants.length === 0) form.append('variants', '')
  return form
}
