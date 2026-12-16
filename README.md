# Kencana Web Catalog — Frontend (Vue 3)

Frontend untuk **Admin Dashboard & Katalog Produk PT Kencana Maju Bersama** (Mini Task Web Developer Intern).

Satu aplikasi Vue berisi dua sisi: **katalog publik** (tanpa login) dan **admin dashboard** (wajib login). Semua data diambil dari REST API Laravel; tidak ada data statis di frontend.

| Repository | Isi |
|---|---|
| [backend-webcatalog](https://github.com/vaneshamy/backend-webcatalog) | Laravel 13 REST API + MySQL |
| **frontend-webcatalog** (repo ini) | Vue 3 + Vite + TypeScript + PrimeVue 4 + Tailwind CSS 4 |

## Akun Admin (hasil seeder backend)

| Email | Password |
|---|---|
| `admin@kencana.test` | `password123` |

## Prasyarat

- Node.js **22.18+** atau **24.12+**, dan npm
- [Backend](https://github.com/vaneshamy/backend-webcatalog) sudah berjalan di `http://localhost:8000` (ikuti README backend)

## Instalasi

```bash
git clone https://github.com/vaneshamy/frontend-webcatalog.git
cd frontend-webcatalog
npm install
cp .env.example .env
npm run dev
```

Buka **http://localhost:5173**.

- Beranda pengunjung: `http://localhost:5173/`
- Katalog publik: `http://localhost:5173/katalog`
- Login admin: `http://localhost:5173/login`

> Backend hanya mengizinkan (CORS) origin `http://localhost:5173` dan `http://127.0.0.1:5173`. Bila Vite memakai port lain, tambahkan origin tersebut ke `FRONTEND_URL` di `.env` backend.

### Variabel `.env`

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000/api` | Alamat REST API Laravel |
| `VITE_APP_NAME` | `KENCANA` | Nama aplikasi di judul tab browser dan pratinjau link |
| `VITE_SITE_URL` | `http://localhost:5173` | Alamat publik frontend tanpa `/` di akhir; dipakai untuk URL gambar pratinjau link (`og:image` → `public/og-image.jpg`). Ganti dengan domain asli saat deploy |

### Perintah lain

| Perintah | Fungsi |
|---|---|
| `npm run build` | Type-check (`vue-tsc`) lalu build produksi ke `dist/` |
| `npm run type-check` | Pengecekan tipe TypeScript saja |
| `npm run lint` | ESLint + Oxlint |
| `npm run preview` | Menjalankan hasil build secara lokal |

## Fitur

### Beranda pengunjung

- Animasi pembuka (preloader) saat pertama kali membuka beranda; tampil sekali per sesi browser, bisa dilewati, dan tidak tampil bila sistem disetel "kurangi animasi".
- Navbar: Beranda, Katalog, Kategori, Cara Pesan, Tentang, Kontak, serta tombol Login Admin/Dashboard; menu hamburger di layar kecil.
- Keunggulan resmi KENCANA (SNI, TKDN, MaxiCAD, garansi), langkah cara pesan, FAQ, dan kontak kantor pusat + WhatsApp "Halo KENCANA" (data perusahaan di `src/lib/company.ts`). Tombol WhatsApp melayang di semua halaman publik.
- Hero: judul singkat, kotak pencarian dengan contoh kata kunci, dan **anatomi atap interaktif** dengan 4 hotspot (Genteng Metal, Reng, Rangka Atap, Plafon) yang bergantian menampilkan jumlah produk & harga termurah dari API. Foto latar opsional: taruh satu file `.jpg/.png/.webp` di `src/assets/hero/`, otomatis dipakai dengan overlay & efek Ken Burns.
- Daftar kategori, 4 produk terbaru, tentang, cara pesan, FAQ, dan kontak. Semua data produk & kategori diambil dari API katalog.

### Katalog publik

- Grid produk **Published** dengan pencarian nama (debounce 400 ms), filter kategori, dan paginasi. Saat difilter per kategori, muncul header kategori berisi deskripsi dan keunggulannya.
- Filter, kata kunci, dan halaman tersimpan di URL, jadi bisa di-refresh, dibagikan, dan tombol Back berfungsi.
- Halaman detail produk; produk Draft/Archived yang dibuka lewat URL menampilkan "Produk tidak ditemukan".
- **Pesan via WhatsApp** dari halaman detail: pilih jumlah (maks. stok), lihat perkiraan total, lalu pesan dengan pesan WhatsApp yang terisi otomatis (produk, jumlah, harga, link). Stok habis → tombol "Tanyakan Ketersediaan"; stok ≤ 10 ditandai "Stok terbatas".
- Produk lain dari kategori yang sama di bawah detail produk.
- Detail produk diawali breadcrumb `Katalog / Kategori / Produk`. Di bawah kotak beli ada menu bagian (Deskripsi, Spesifikasi, Keunggulan, Produk Serupa) yang menempel saat di-scroll dan menandai bagian yang sedang dibaca. Setelah kotak beli terlewati, harga dan tombol WhatsApp tetap tersedia: di menu itu (desktop) atau di bar bawah layar (mobile).
- Saat kartu produk disorot, gambarnya **bergeser otomatis** ke gambar lain (selain cover) lalu kembali ke cover saat kursor keluar. Gambar tambahan baru dimuat setelah kartu disorot.
- Detail produk menampilkan galeri: gambar besar + thumbnail untuk berpindah gambar.
- **Spesifikasi produk**: spesifikasi kunci tampil sebagai chip di kartu katalog (2) dan di bawah nama produk (4). Bagian Spesifikasi di detail produk menampilkan spesifikasi kunci sebagai angka besar dan semua spesifikasi dalam tabel. Bagian ini disembunyikan bila produk belum punya spesifikasi.
- **Form produk admin**: bagian Spesifikasi berisi baris label + nilai yang bisa ditambah (termasuk pintasan label umum), diurutkan naik/turun, dihapus, dan ditandai **Kunci** (maksimal 4). Validasinya sama dengan backend: wajib diisi, label tidak kembar, maksimal 20 baris. Detail produk admin ikut menampilkan spesifikasinya.
- **Satuan jual**: di form produk, harga diisi per satuan (dipilih dari dropdown: batang, lembar, pcs, m, m², roll, dus, pak, set). Satuan tampil di kartu katalog, detail produk ("Rp 165.000 / batang", stok "80 batang"), keranjang, pesan WhatsApp ("10 batang × Rp 98.000"), dan detail pesanan admin.
- **Varian model & warna**: di form produk, admin menambah model (bisa ditautkan ke salah satu foto galeri) dan warna (nama + kode warna, dengan pintasan warna umum). Di detail produk katalog, pembeli memilih model dan warna di kotak beli; memilih model menampilkan fotonya. Pilihan ikut masuk keranjang (produk sama dengan pilihan berbeda jadi baris terpisah) dan tertulis di bawah nama barang pada pesan WhatsApp. Saat pesan ditempel di Catat Pesanan, baris produk yang sama digabung dan rincian pilihannya dimasukkan ke Catatan. Stok dan harga tetap per produk.
- Badge **Stok habis**, placeholder bila produk tidak punya gambar.

### Admin dashboard

- **Login** dengan validasi, pesan "Email atau password salah", dan redirect kembali ke halaman yang dituju.
  - **Ingat perangkat ini**: sesi disimpan di `localStorage` (token 30 hari); tanpa itu di `sessionStorage` dan hilang saat browser ditutup.
  - **Lupa kata sandi** → link reset dikirim ke email → halaman **atur kata sandi baru**. Di lingkungan lokal link ada di `storage/logs/laravel.log` backend (lihat README backend).
- **Dashboard**: total produk, jumlah per status, total kategori, dan produk terbaru. Kartu status langsung membuka daftar produk terfilter.
- **Perlu tindakan**: jumlah produk Published dengan stok habis, stok menipis (≤ 10), serta draft lebih dari 7 hari; tiap baris membuka daftar produk yang sudah terfilter. Di sebelahnya **5 produk terlaris** 30 hari terakhir beserta kategorinya (dihitung dari mutasi stok "Terjual via WhatsApp").
- **Notifikasi stok**: ikon lonceng di header admin dengan jumlah produk Published yang stoknya habis/menipis. Saat produk dipublikasikan atau disimpan dengan stok menipis/habis, muncul peringatan (toast).
- Filter **kondisi** di daftar produk: stok habis, stok menipis, tanpa foto.
- **Ubah Stok**: dialog barang masuk/keluar dengan alasan, catatan, dan pratinjau "stok lama → stok baru" (merah bila stok tidak cukup). Bisa dibuka dari menu titik tiga di daftar produk, notifikasi lonceng, dan halaman ubah produk. Saat mengubah produk, kolom stok hanya-baca. **Riwayat stok** (siapa, kapan, alasan, stok sesudahnya) tampil 10 baris per halaman dengan pagination.
- **Detail produk admin** (`/admin/products/:id`): galeri dengan cover, harga, stok beserta statusnya (aman/menipis/habis), nilai stok, deskripsi, tanggal dibuat/diubah, dan riwayat stok; tombol Ubah Produk, Ubah Stok, dan Lihat di katalog. Dibuka dari nama produk di daftar/dashboard, menu titik tiga, dan notifikasi stok (dialog Ubah Stok langsung terbuka).
- **Kategori**: tambah, lihat, ubah, hapus dengan dialog konfirmasi. Kategori yang masih punya produk ditolak dengan pesan jelas.
- **Keunggulan kategori**: di dialog kategori, admin mengisi hingga 6 keunggulan (ikon pilihan, judul, keterangan singkat) yang bisa diurutkan. Keunggulan ini tampil di detail semua produk kategori tersebut. Tabel kategori menandai kategori yang belum diisi.
- **Produk**: daftar dengan pencarian, filter kategori & status, urutkan kolom (nama, harga, stok, tanggal ditambahkan), ubah status cepat langsung dari tabel, serta form tambah/ubah.
- **Aksi massal**: centang beberapa produk lalu ubah statusnya sekaligus (mis. Publish semua) atau hapus sekaligus.
- Tombol **Lihat di katalog** pada produk Published membuka halaman produk versi pengunjung di tab baru.
- **Beberapa gambar per produk (maks. 8)**: tombol bintang menjadikan gambar sebagai **cover** (gambar utama di katalog); gambar bisa dihapus atau di-crop ulang sebelum disimpan.
- **Upload gambar dengan crop**: bisa memilih beberapa file sekaligus (maks. 10 MB per file), lalu di-crop satu per satu lewat kotak berasio 4:3 (sama dengan gambar di katalog) dengan pegangan di sudut/sisi. Hasilnya dikirim sebagai JPEG maks. 1200 px.
- Halaman `/admin/*` hanya bisa dibuka setelah login; tamu diarahkan ke `/login`.

### Penanganan error

- Validasi di sisi klien, lalu error dari server (422) ditampilkan per field di bawah input.
- Interceptor Axios terpusat:
  - **401** → sesi dihapus dan diarahkan ke login ("Sesi berakhir").
  - **409 / 429 / 500 / jaringan putus** → notifikasi Toast; aplikasi tetap berjalan.
- Status loading (skeleton, tombol loading), empty state, dan tombol "Coba lagi" saat gagal memuat.

## Struktur Kode

```
src/
├── api/            http.ts (instance Axios + interceptor) + satu modul per resource: auth, catalog, categories, products, orders, stock, dashboard
├── components/
│   ├── admin/      komponen backoffice: AdminNav, StatCard, StatusTag, dialog & editor form (CategoryFormDialog,
│   │               ProductGalleryEditor, ProductSpecsEditor, ProductVariantsEditor, StockAdjustDialog, ...)
│   ├── catalog/    komponen halaman publik: ProductCard, ProductGalleryViewer, ProductSpecSheet, SectionHeading,
│   │               CatalogBook, SitePreloader, WhatsAppWidget, ...
│   └── common/     dipakai keduanya: ProductImage, EmptyState, CategoryHighlights, BrandMark, RoofTruss
├── composables/    logika reaktif yang dipakai ulang: useDebouncedRef, useCountUp, usePublishStockWarning, ...
├── layouts/        PublicLayout (navbar publik), AuthLayout (login & reset), AdminLayout (sidebar + topbar)
├── lib/            fungsi murni tanpa UI: format (Rupiah, angka, jumlah, tanggal), stock (level stok), pageTitle,
│                   status, orderMessage (pesan WhatsApp), productGallery/productSpecs/productVariants (baris form ↔ payload)
├── router/         daftar route + guard requiresAuth / guestOnly + judul tab
├── stores/         Pinia: auth (token & user), cart (keranjang), stockAlerts (notifikasi stok), ui
├── types/          kontrak data API (Product, Category, Order, Paginated, ...) + konstanta yang sama dengan backend
└── views/
    ├── HomeView    beranda pengunjung
    ├── catalog/    CatalogView, ProductDetailView, CartView
    ├── auth/       LoginView, ForgotPasswordView, ResetPasswordView
    └── admin/      Dashboard, Categories + CategoryDetail, Products + ProductDetail + ProductForm, Orders + OrderDetail + OrderForm
```

Aturan penempatan: komponen yang hanya dipakai satu area masuk `components/admin` atau `components/catalog`;
logika tanpa template masuk `lib/` (fungsi murni) atau `composables/` (butuh reaktivitas/lifecycle Vue);
setiap pemanggilan HTTP lewat `src/api/`, tidak langsung dari view.

### Alur data

```
View → src/api/*.ts → http.ts (Axios, header Authorization: Bearer <token>)
     → Laravel REST API → MySQL
```

Setiap respons mengikuti format Laravel API Resource (`{ data }`, atau `{ data, meta }` untuk daftar berhalaman) dan tipenya didefinisikan di `src/types/index.ts`.
