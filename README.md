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
| `VITE_APP_NAME` | `Web Catalog` | Nama aplikasi di judul tab browser |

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
- Navbar: Beranda, Katalog, Kategori, Produk Terbaru, Tentang, serta tombol Login Admin/Dashboard; menu hamburger di layar kecil.
- Hero dengan pencarian cepat ke katalog dan jumlah produk/kategori, daftar kategori, 4 produk terbaru, dan bagian tentang. Semua data produk & kategori diambil dari API katalog.

### Katalog publik

- Grid produk **Published** dengan pencarian nama (debounce 400 ms), filter kategori, dan paginasi.
- Filter, kata kunci, dan halaman tersimpan di URL, jadi bisa di-refresh, dibagikan, dan tombol Back berfungsi.
- Halaman detail produk; produk Draft/Archived yang dibuka lewat URL menampilkan "Produk tidak ditemukan".
- Badge **Stok habis**, placeholder bila produk tidak punya gambar.

### Admin dashboard

- **Login** dengan validasi, pesan "Email atau password salah", dan redirect kembali ke halaman yang dituju.
  - **Ingat perangkat ini**: sesi disimpan di `localStorage` (token 30 hari); tanpa itu di `sessionStorage` dan hilang saat browser ditutup.
  - **Lupa kata sandi** → link reset dikirim ke email → halaman **atur kata sandi baru**. Di lingkungan lokal link ada di `storage/logs/laravel.log` backend (lihat README backend).
- **Dashboard**: total produk, jumlah per status, total kategori, dan produk terbaru. Kartu status langsung membuka daftar produk terfilter.
- **Kategori**: tambah, lihat, ubah, hapus dengan dialog konfirmasi. Kategori yang masih punya produk ditolak dengan pesan jelas.
- **Produk**: daftar dengan pencarian, filter kategori & status, urutkan kolom (nama, harga, stok, tanggal ditambahkan), ubah status cepat langsung dari tabel, serta form tambah/ubah.
- **Aksi massal**: centang beberapa produk lalu ubah statusnya sekaligus (mis. Publish semua) atau hapus sekaligus.
- Tombol **Lihat di katalog** pada produk Published membuka halaman produk versi pengunjung di tab baru.
- **Upload gambar dengan crop**: setelah memilih gambar (maks. 10 MB), admin memilih area lewat kotak crop berasio 4:3 (sama dengan gambar di katalog) dengan pegangan di sudut/sisi. Hasilnya dikirim sebagai JPEG maks. 1200 px.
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
├── api/            http.ts (instance Axios + interceptor), auth, catalog, categories, products, dashboard
├── components/     ProductCard, StatCard, StatusTag, ImageCropper, RoofTruss, BrandMark, EmptyState, ...
├── composables/    useDebouncedRef (pencarian), useCountUp (animasi angka dashboard)
├── layouts/        PublicLayout (navbar publik: beranda & katalog), AuthLayout (login & reset), AdminLayout (sidebar + topbar)
├── lib/            format (Rupiah, tanggal), status, toast, token (penyimpanan token)
├── router/         daftar route + guard requiresAuth / guestOnly
├── stores/         auth.ts (Pinia: token, user, login, logout)
├── types/          kontrak data API (Product, Category, Paginated, ...)
└── views/
    ├── HomeView    beranda pengunjung (preloader, kategori, produk terbaru)
    ├── catalog/    CatalogView, ProductDetailView
    ├── auth/       LoginView, ForgotPasswordView, ResetPasswordView
    └── admin/      DashboardView, CategoriesView, ProductsView, ProductFormView
```

### Alur data

```
View → src/api/*.ts → http.ts (Axios, header Authorization: Bearer <token>)
     → Laravel REST API → MySQL
```

Setiap respons mengikuti format Laravel API Resource (`{ data }`, atau `{ data, meta }` untuk daftar berhalaman) dan tipenya didefinisikan di `src/types/index.ts`.
