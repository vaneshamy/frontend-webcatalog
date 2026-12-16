/** Batas stok "menipis" (sama dengan Product::LOW_STOCK_THRESHOLD di backend). */
export const LOW_STOCK_THRESHOLD = 10

export type StockLevel = 'out' | 'low' | 'ok'

export function stockLevel(stock: number): StockLevel {
  if (stock <= 0) return 'out'
  return stock <= LOW_STOCK_THRESHOLD ? 'low' : 'ok'
}

export const STOCK_LEVEL_LABEL: Record<StockLevel, string> = {
  out: 'Stok habis',
  low: 'Stok menipis',
  ok: 'Stok aman',
}
