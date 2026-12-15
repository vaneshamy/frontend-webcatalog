import { formatRupiah } from '@/lib/format'

/**
 * Format pesan pesanan WhatsApp dari katalog (keranjang & detail produk), dan pembacanya
 * untuk form Catat Pesanan di admin. Keduanya di satu tempat agar formatnya selalu cocok.
 *
 *   Halo KENCANA, saya ingin memesan:
 *
 *   1. Kanal C 75 — 10 × Rp 98.000 = Rp 980.000
 *   2. Reng 30 — 4 × Rp 45.000 = Rp 180.000
 *
 *   Perkiraan total: Rp 1.160.000
 *   Nama: Budi
 *   ...
 */

export interface OrderMessageItem {
  name: string
  quantity: number
  price: number
}

const GREETING = 'Halo KENCANA, saya ingin memesan:'
const NAME_LABEL = 'Nama:'
const ITEM_SEPARATOR = ' — '

export function buildOrderMessage(items: OrderMessageItem[], customerName = ''): string {
  const lines = items.map(
    (item, index) =>
      `${index + 1}. ${item.name}${ITEM_SEPARATOR}${item.quantity.toLocaleString('id-ID')} × ${formatRupiah(item.price)} = ${formatRupiah(item.price * item.quantity)}`,
  )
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

export interface ParsedOrderMessage {
  customerName: string | null
  items: { name: string; quantity: number }[]
}

/** "1. Kanal C 75 — 10 × Rp 98.000 = ..." → nama & jumlah. Jumlah memakai titik ribuan. */
const ITEM_LINE = /^\s*\d+\.\s+(.+?)\s+—\s+([\d.]+)\s*×/
const NAME_LINE = /^\s*Nama:\s*(.+?)\s*$/i

/** Baca pesan hasil buildOrderMessage (boleh sudah disalin dari WhatsApp, termasuk jeda baris). */
export function parseOrderMessage(text: string): ParsedOrderMessage {
  const items: ParsedOrderMessage['items'] = []
  let customerName: string | null = null

  for (const line of text.split(/\r?\n/)) {
    const item = ITEM_LINE.exec(line)
    if (item) {
      const quantity = Number(item[2]!.replaceAll('.', ''))
      if (Number.isInteger(quantity) && quantity > 0) items.push({ name: item[1]!, quantity })
      continue
    }
    const name = NAME_LINE.exec(line)
    if (name) customerName = name[1]!
  }

  return { customerName, items }
}
