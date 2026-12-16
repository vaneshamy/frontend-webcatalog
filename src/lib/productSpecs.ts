import { MAX_KEY_SPECS, type ProductSpec } from '@/types'

/** Baris spesifikasi di form admin; `key` stabil untuk v-for & error per baris. */
export interface SpecRow extends ProductSpec {
  key: number
}

export interface SpecRowErrors {
  label?: string
  value?: string
}

export interface SpecErrors {
  /** Per baris, berdasarkan `SpecRow.key`. */
  rows: Record<number, SpecRowErrors>
  /** Error untuk daftar secara keseluruhan (mis. terlalu banyak spesifikasi kunci). */
  general?: string
}

let nextRowKey = 0

export function createSpecRow(spec: ProductSpec): SpecRow {
  return { ...spec, key: nextRowKey++ }
}

/**
 * Label yang sering dipakai; ditawarkan sebagai pintasan di form. Warna tidak termasuk:
 * pilihan warna diatur di editor Varian, bukan sebagai spesifikasi.
 */
export const SPEC_SUGGESTIONS = ['Ketebalan', 'Panjang', 'Lebar', 'Mutu baja', 'Lapisan']

/** Label yang sudah punya tempat sendiri di bagian Varian, jadi tidak diisi lagi di sini. */
const VARIANT_LABELS: Record<string, string> = {
  warna: 'Warna diatur di bagian Varian.',
  model: 'Model diatur di bagian Varian.',
}

/**
 * Validasi yang sama dengan ProductRequest di backend, agar error tampil sebelum dikirim,
 * ditambah penolakan label Warna/Model yang sudah diatur di Varian.
 */
export function validateSpecRows(rows: SpecRow[]): SpecErrors {
  const errors: SpecErrors = { rows: {} }
  const seen = new Set<string>()
  for (const row of rows) {
    const rowErrors: SpecRowErrors = {}
    const label = row.label.trim()
    if (!label) rowErrors.label = 'Label wajib diisi.'
    else if (VARIANT_LABELS[label.toLowerCase()])
      rowErrors.label = VARIANT_LABELS[label.toLowerCase()]
    else if (seen.has(label.toLowerCase())) rowErrors.label = 'Label tidak boleh sama.'
    if (!row.value.trim()) rowErrors.value = 'Nilai wajib diisi.'
    seen.add(label.toLowerCase())
    if (rowErrors.label || rowErrors.value) errors.rows[row.key] = rowErrors
  }
  if (rows.filter((row) => row.is_key).length > MAX_KEY_SPECS) {
    errors.general = `Maksimal ${MAX_KEY_SPECS} spesifikasi kunci.`
  }
  return errors
}

export function hasSpecErrors(errors: SpecErrors): boolean {
  return !!errors.general || Object.keys(errors.rows).length > 0
}

/** Petakan error 422 `specs.{i}.label|value` / `specs` ke baris form. */
export function specErrorsFromServer(
  fieldErrors: Record<string, string>,
  rows: SpecRow[],
): SpecErrors {
  const errors: SpecErrors = { rows: {} }
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!field.startsWith('specs')) continue
    const match = /^specs\.(\d+)\.(label|value)$/.exec(field)
    const row = match ? rows[Number(match[1])] : undefined
    if (match && row) {
      errors.rows[row.key] = { ...errors.rows[row.key], [match[2] as 'label' | 'value']: message }
    } else {
      errors.general ??= message
    }
  }
  return errors
}
