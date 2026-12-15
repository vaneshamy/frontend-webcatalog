import { PRODUCT_STATUSES, type ProductStatus } from '@/types'

export const STATUS_LABEL: Record<ProductStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
}

/** Warna Tag PrimeVue per status. */
export const STATUS_SEVERITY: Record<ProductStatus, 'warn' | 'success' | 'secondary'> = {
  draft: 'warn',
  published: 'success',
  archived: 'secondary',
}

export const STATUS_HINT: Record<ProductStatus, string> = {
  draft: 'Hanya terlihat di admin',
  published: 'Tampil di katalog',
  archived: 'Disembunyikan dari katalog',
}

/** Sama dengan aturan backend: produk Published wajib punya minimal satu foto. */
export const PUBLISH_REQUIRES_IMAGE_MESSAGE =
  'Produk wajib punya minimal 1 foto sebelum dipublikasikan ke katalog.'

export const STATUS_OPTIONS = PRODUCT_STATUSES.map((value) => ({
  value,
  label: STATUS_LABEL[value],
}))

export function isProductStatus(value: unknown): value is ProductStatus {
  return typeof value === 'string' && (PRODUCT_STATUSES as readonly string[]).includes(value)
}
