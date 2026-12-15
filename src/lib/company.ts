/**
 * Informasi resmi perusahaan untuk halaman publik.
 * Sumber: situs resmi kencanaindonesia.co.id (kantor pusat, layanan "Halo KENCANA", media sosial).
 */
export const COMPANY = {
  name: 'PT Kencana Maju Bersama',
  since: 1991,
  address: 'Jl. Bubutan No. 127–135, Surabaya',
  /** Nomor WhatsApp "Halo KENCANA" dalam format internasional (untuk wa.me). */
  whatsapp: '6281131158000',
  whatsappDisplay: '0811-3115-8000',
  socials: [
    {
      label: 'Instagram',
      icon: 'pi pi-instagram',
      url: 'https://www.instagram.com/kencana.bajaringan',
    },
    {
      label: 'Facebook',
      icon: 'pi pi-facebook',
      url: 'https://www.facebook.com/ahlinyabajaringan',
    },
    {
      label: 'LinkedIn',
      icon: 'pi pi-linkedin',
      url: 'https://www.linkedin.com/company/pt-kencana-maju-bersama',
    },
  ],
} as const

export const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${COMPANY.name}, ${COMPANY.address}`,
)}`

/** Link wa.me dengan pesan yang sudah terisi. */
export function whatsappUrl(message = 'Halo KENCANA, saya ingin bertanya tentang produk.'): string {
  return `https://wa.me/${COMPANY.whatsapp}?text=${encodeURIComponent(message)}`
}

/** Batas stok yang dianggap "terbatas" di katalog. */
export const LOW_STOCK_THRESHOLD = 10
