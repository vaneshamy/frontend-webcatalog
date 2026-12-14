const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** 98000 → "Rp 98.000" */
export function formatRupiah(value: number): string {
  return rupiah.format(value)
}

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

/** ISO → "15 Des 2026, 09.00" */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}
