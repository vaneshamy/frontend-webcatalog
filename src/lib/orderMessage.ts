import { formatRupiah } from '@/lib/format'
import type { Order } from '@/types'

/**
 * Format pesan pesanan WhatsApp dari katalog (keranjang & detail produk), dan pembacanya
 * untuk form Catat Pesanan di admin. Keduanya di satu tempat agar formatnya selalu cocok.
 *
 *   Halo KENCANA, saya ingin memesan:
 *
 *   1. Kanal C 75 — 10 batang × Rp 98.000 = Rp 980.000
 *   2. Spandek Warna — 4 lembar × Rp 45.000 = Rp 180.000
 *      Warna: Merah Bata
 *
 *   Perkiraan total: Rp 1.160.000
 *   Nama: Budi
 *   ...
 */

export interface OrderMessageItem {
  name: string
  quantity: number
  price: number
  /** Satuan jual, ditulis setelah jumlah ("10 batang"). */
  unit?: string
  /** Pilihan varian, ditulis di baris sendiri di bawah barangnya. */
  variant?: string
}

const GREETING = 'Halo KENCANA, saya ingin memesan:'
const NAME_LABEL = 'Nama:'
const ITEM_SEPARATOR = ' — '
const VARIANT_INDENT = '   '

/** "10 batang"; tanpa satuan cukup angkanya. */
export function formatQuantity(quantity: number, unit?: string | null): string {
  const amount = quantity.toLocaleString('id-ID')
  return unit ? `${amount} ${unit}` : amount
}

export function buildOrderMessage(items: OrderMessageItem[], customerName = ''): string {
  const lines = items.flatMap((item, index) => [
    `${index + 1}. ${item.name}${ITEM_SEPARATOR}${formatQuantity(item.quantity, item.unit)} × ${formatRupiah(item.price)} = ${formatRupiah(item.price * item.quantity)}`,
    ...(item.variant ? [`${VARIANT_INDENT}${item.variant}`] : []),
  ])
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const name = customerName.trim()

  return [
    GREETING,
    '',
    ...lines,
    '',
    `Perkiraan total: ${formatRupiah(total)}`,
    ...(name ? [`${NAME_LABEL} ${name}`] : []),
    '',
    'Mohon info ketersediaan dan ongkos kirimnya. Terima kasih.',
  ].join('\n')
}

/** Ringkasan nota untuk dikirim admin ke pembeli (file PDF dilampirkan manual di WhatsApp). */
export function buildInvoiceMessage(order: Order): string {
  const lines = order.items.map(
    (item, index) =>
      `${index + 1}. ${item.product_name}${ITEM_SEPARATOR}${formatQuantity(item.quantity, item.unit)} × ${formatRupiah(item.unit_price)} = ${formatRupiah(item.subtotal)}`,
  )
  const shipping =
    order.fulfillment === 'pickup'
      ? 'Ambil sendiri'
      : order.shipping_cost > 0
        ? formatRupiah(order.shipping_cost)
        : 'Gratis'

  return [
    `Halo ${order.customer_name}, berikut nota pesanan ${order.code} dari KENCANA:`,
    '',
    ...lines,
    '',
    `Subtotal barang: ${formatRupiah(order.items_total)}`,
    `Ongkos kirim: ${shipping}`,
    `*Total: ${formatRupiah(order.total)}*`,
    '',
    'Nota PDF terlampir. Terima kasih telah berbelanja di KENCANA.',
  ].join('\n')
}

export interface ParsedOrderMessage {
  customerName: string | null
  items: { name: string; quantity: number; variant: string | null }[]
}

/**
 * "1. Kanal C 75 — 10 batang × Rp 98.000 = ..." → nama & jumlah. Jumlah memakai titik ribuan;
 * satuan setelahnya (boleh tidak ada, untuk pesan lama) diabaikan karena sudah ada di produk.
 */
const ITEM_LINE = /^\s*\d+\.\s+(.+?)\s+—\s+([\d.]+)[^×\n]*×/
const NAME_LINE = /^\s*Nama:\s*(.+?)\s*$/i
/** Baris pilihan di bawah barang: "Model: Celeste · Warna: Coklat" (indentasi bisa hilang saat disalin). */
const VARIANT_LINE = /^\s*((?:Model|Warna):.+?)\s*$/

/** Baca pesan hasil buildOrderMessage (boleh sudah disalin dari WhatsApp, termasuk jeda baris). */
export function parseOrderMessage(text: string): ParsedOrderMessage {
  const items: ParsedOrderMessage['items'] = []
  let customerName: string | null = null

  for (const line of text.split(/\r?\n/)) {
    const item = ITEM_LINE.exec(line)
    if (item) {
      const quantity = Number(item[2]!.replaceAll('.', ''))
      if (Number.isInteger(quantity) && quantity > 0) {
        items.push({ name: item[1]!, quantity, variant: null })
      }
      continue
    }
    const variant = VARIANT_LINE.exec(line)
    const previous = items.at(-1)
    if (variant && previous && previous.variant === null) {
      previous.variant = variant[1]!
      continue
    }
    const name = NAME_LINE.exec(line)
    if (name) customerName = name[1]!
  }

  return { customerName, items }
}
