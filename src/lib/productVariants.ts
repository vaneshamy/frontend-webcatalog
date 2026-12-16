import {
  MAX_VARIANTS_PER_TYPE,
  type ProductVariant,
  type ProductVariantInput,
  type ProductVariantType,
} from '@/types'

export const VARIANT_TYPE_LABEL: Record<ProductVariantType, string> = {
  model: 'Model',
  color: 'Warna',
}

/**
 * Baris varian di form admin. Model menautkan foto lewat `imageKey` (key item galeri form),
 * bukan indeks, agar tautan tetap benar saat galeri diurutkan ulang.
 */
export interface VariantRow {
  key: number
  type: ProductVariantType
  name: string
  color_hex: string | null
  imageKey: string | null
}

export interface VariantRowErrors {
  name?: string
  color_hex?: string
  image?: string
}

export interface VariantErrors {
  rows: Record<number, VariantRowErrors>
  /** Per jenis, mis. terlalu banyak varian. */
  general?: string
}

let nextRowKey = 0

export function createVariantRow(
  variant: Pick<VariantRow, 'type' | 'name' | 'color_hex' | 'imageKey'>,
): VariantRow {
  return { ...variant, key: nextRowKey++ }
}

/** Ubah varian dari API ke baris form; `galleryKeyOf` memetakan id foto ke key galeri form. */
export function variantRowsFromProduct(
  variants: ProductVariant[],
  galleryKeyOf: (imageId: number) => string | null,
): VariantRow[] {
  return variants.map((variant) =>
    createVariantRow({
      type: variant.type,
      name: variant.name,
      color_hex: variant.color_hex,
      imageKey: variant.image_id === null ? null : galleryKeyOf(variant.image_id),
    }),
  )
}

/** Warna yang sering dipakai produk atap & baja ringan; ditawarkan sebagai pintasan. */
export const COLOR_SUGGESTIONS: { name: string; hex: string }[] = [
  { name: 'Merah Bata', hex: '#9B3B2E' },
  { name: 'Biru', hex: '#2F5D8A' },
  { name: 'Hijau', hex: '#3D6B4F' },
  { name: 'Abu-abu', hex: '#8A8F94' },
  { name: 'Coklat', hex: '#6B4A33' },
  { name: 'Hitam', hex: '#2B2B2B' },
  { name: 'Putih', hex: '#F4F4F2' },
]

const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/

/** Validasi yang sama dengan ProductRequest di backend, agar error tampil sebelum dikirim. */
export function validateVariantRows(rows: VariantRow[]): VariantErrors {
  const errors: VariantErrors = { rows: {} }
  const seen = new Set<string>()
  for (const row of rows) {
    const rowErrors: VariantRowErrors = {}
    const name = row.name.trim()
    const identity = `${row.type}:${name.toLowerCase()}`
    if (!name) rowErrors.name = 'Nama varian wajib diisi.'
    else if (seen.has(identity)) rowErrors.name = 'Nama varian tidak boleh sama.'
    seen.add(identity)
    if (row.type === 'color') {
      if (!row.color_hex) rowErrors.color_hex = 'Kode warna wajib diisi.'
      else if (!HEX_PATTERN.test(row.color_hex))
        rowErrors.color_hex = 'Kode warna harus berformat #RRGGBB.'
    }
    if (Object.keys(rowErrors).length > 0) errors.rows[row.key] = rowErrors
  }
  for (const type of ['model', 'color'] as const) {
    if (rows.filter((row) => row.type === type).length > MAX_VARIANTS_PER_TYPE) {
      errors.general ??= `Maksimal ${MAX_VARIANTS_PER_TYPE} varian ${VARIANT_TYPE_LABEL[type]}.`
    }
  }
  return errors
}

export function hasVariantErrors(errors: VariantErrors): boolean {
  return !!errors.general || Object.keys(errors.rows).length > 0
}

/** Bentuk payload; urutan sama dengan `rows` agar error `variants.{i}` bisa dipetakan balik. */
export function toVariantPayload(rows: VariantRow[], galleryKeys: string[]): ProductVariantInput[] {
  return rows.map((row) => {
    const imageIndex = row.imageKey === null ? -1 : galleryKeys.indexOf(row.imageKey)
    return {
      type: row.type,
      name: row.name.trim(),
      color_hex: row.type === 'color' ? (row.color_hex?.toUpperCase() ?? null) : null,
      image_index: row.type === 'model' && imageIndex >= 0 ? imageIndex : null,
    }
  })
}

const SERVER_FIELD: Record<string, keyof VariantRowErrors> = {
  name: 'name',
  color_hex: 'color_hex',
  image_index: 'image',
}

/** Petakan error 422 `variants.{i}.name|color_hex|image_index` / `variants` ke baris form. */
export function variantErrorsFromServer(
  fieldErrors: Record<string, string>,
  rows: VariantRow[],
): VariantErrors {
  const errors: VariantErrors = { rows: {} }
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!field.startsWith('variants')) continue
    const match = /^variants\.(\d+)\.(\w+)$/.exec(field)
    const row = match ? rows[Number(match[1])] : undefined
    const target = match ? SERVER_FIELD[match[2] ?? ''] : undefined
    if (row && target) {
      errors.rows[row.key] = { ...errors.rows[row.key], [target]: message }
    } else {
      errors.general ??= message
    }
  }
  return errors
}

/** Teks pilihan untuk keranjang & pesan WhatsApp, mis. "Model: Celeste · Warna: Coklat". */
export function describeVariantChoice(choice: {
  model?: string | null
  color?: string | null
}): string {
  return [
    choice.model ? `${VARIANT_TYPE_LABEL.model}: ${choice.model}` : '',
    choice.color ? `${VARIANT_TYPE_LABEL.color}: ${choice.color}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
