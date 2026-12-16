const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** 98000 → "Rp 98.000" */
export function formatRupiah(value: number): string {
  return rupiah.format(value)
}

const number = new Intl.NumberFormat('id-ID')

/** 1200 → "1.200" */
export function formatNumber(value: number): string {
  return number.format(value)
}

/** "10 batang"; tanpa satuan cukup angkanya. */
export function formatQuantity(quantity: number, unit?: string | null): string {
  const amount = formatNumber(quantity)
  return unit ? `${amount} ${unit}` : amount
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

/** ISO → "15 Des 2026, 09.00" */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}
