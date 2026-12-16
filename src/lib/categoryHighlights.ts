import type { CategoryHighlight } from '@/types'

/** Ikon yang boleh dipilih (sama dengan CategoryHighlight::ICONS di backend). */
export const HIGHLIGHT_ICONS = [
  { value: 'shield', label: 'Perisai (kuat, terlindungi)' },
  { value: 'verified', label: 'Lencana (mutu, standar)' },
  { value: 'wrench', label: 'Kunci pas (pemasangan)' },
  { value: 'hammer', label: 'Palu (pengerjaan)' },
  { value: 'clock', label: 'Jam (awet, hemat waktu)' },
  { value: 'sun', label: 'Matahari (tahan panas)' },
  { value: 'cloud', label: 'Awan (tahan hujan, karat)' },
  { value: 'ban', label: 'Larangan (bebas rayap, dll.)' },
  { value: 'palette', label: 'Palet (pilihan warna)' },
  { value: 'bolt', label: 'Petir (kekuatan)' },
  { value: 'check-circle', label: 'Centang (teruji, presisi)' },
  { value: 'star', label: 'Bintang (unggulan)' },
  { value: 'home', label: 'Rumah (hunian)' },
  { value: 'thumbs-up', label: 'Jempol (direkomendasikan)' },
  { value: 'box', label: 'Kotak (ringan, kemasan)' },
  { value: 'truck', label: 'Truk (pengiriman)' },
] as const

/** Baris keunggulan di form admin; `key` stabil untuk v-for & error per baris. */
export interface HighlightRow {
  key: number
  icon: string
  title: string
  description: string
}

export interface HighlightErrors {
  rows: Record<number, { icon?: string; title?: string; description?: string }>
  general?: string
}

let nextRowKey = 0

export function createHighlightRow(highlight?: CategoryHighlight): HighlightRow {
  return {
    key: nextRowKey++,
    icon: highlight?.icon ?? 'check-circle',
    title: highlight?.title ?? '',
    description: highlight?.description ?? '',
  }
}

export function toHighlightPayload(rows: HighlightRow[]): CategoryHighlight[] {
  return rows.map((row) => ({
    icon: row.icon,
    title: row.title.trim(),
    description: row.description.trim() || null,
  }))
}

/** Validasi yang sama dengan CategoryRequest di backend. */
export function validateHighlightRows(rows: HighlightRow[]): HighlightErrors {
  const errors: HighlightErrors = { rows: {} }
  for (const row of rows) {
    if (!row.title.trim()) errors.rows[row.key] = { title: 'Judul wajib diisi.' }
  }
  return errors
}

export function hasHighlightErrors(errors: HighlightErrors): boolean {
  return !!errors.general || Object.keys(errors.rows).length > 0
}

/** Petakan error 422 `highlights.{i}.{field}` / `highlights` ke baris form. */
export function highlightErrorsFromServer(
  fieldErrors: Record<string, string>,
  rows: HighlightRow[],
): HighlightErrors {
  const errors: HighlightErrors = { rows: {} }
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!field.startsWith('highlights')) continue
    const match = /^highlights\.(\d+)\.(icon|title|description)$/.exec(field)
    const row = match ? rows[Number(match[1])] : undefined
    if (match && row) {
      errors.rows[row.key] = { ...errors.rows[row.key], [match[2]!]: message }
    } else {
      errors.general ??= message
    }
  }
  return errors
}
