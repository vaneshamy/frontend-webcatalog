import type { ProductImage, ProductPayload } from '@/types'

/**
 * Item galeri di form produk: gambar lama (punya id) atau unggahan baru
 * (punya file hasil crop + file asli untuk crop ulang). Urutan = urutan simpan; indeks 0 adalah cover.
 */
export type GalleryItem =
  | { key: string; id: number; url: string }
  | { key: string; file: File; original: File; url: string }

/** Key stabil gambar lama; dipakai juga untuk menautkan foto varian model. */
export function existingImageKey(imageId: number): string {
  return `id-${imageId}`
}

export function galleryFromImages(images: ProductImage[]): GalleryItem[] {
  return images.map((image) => ({ key: existingImageKey(image.id), id: image.id, url: image.url }))
}

export function toImagePayload(items: GalleryItem[]): ProductPayload['images'] {
  return items.map((item) => ('file' in item ? { file: item.file } : { id: item.id }))
}
