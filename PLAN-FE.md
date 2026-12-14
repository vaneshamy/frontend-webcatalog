# Plan Frontend (Tampilan Dulu) — Kencana Web Catalog

> Turunan dari `backend-webcatalog/PLAN.md` §7. Fokus: membangun seluruh tampilan sesuai requirement
> **sebelum** backend selesai, tanpa melanggar ketentuan "data tidak boleh statis di frontend".

## 0. Prinsip

- **Halaman hanya bicara dengan `src/api/*`**, tidak pernah dengan data langsung.
- Selama backend belum siap, `src/api/*` memakai **mock in-memory** (dengan delay & error buatan) yang
  bentuk datanya **sama persis** dengan kontrak API di `PLAN.md` §5.
- Saklar: `VITE_USE_MOCK=true|false` di `.env`. Saat backend siap → `false`, tanpa mengubah halaman.
- **Sebelum pengumpulan: `VITE_USE_MOCK=false`** dan folder mock boleh dihapus, agar jelas semua data dari API.

## 1. Tech stack (sesuai PDF)

| Kebutuhan | Paket |
|---|---|
| Vue 3 + Vite + TypeScript | sudah ada |
| PrimeVue 4 | `primevue@4` `@primeuix/themes@1` `primeicons@7` (MIT) |
| Tailwind CSS 4 | `tailwindcss` `@tailwindcss/vite` `tailwindcss-primeui` |
| HTTP | `axios` |
| State & routing | `pinia` `vue-router` (sudah ada) |

Tema: preset **Aura** dengan warna primary **merah Kencana** (`definePreset`), font default.

> **Jangan upgrade ke PrimeVue 5 / primeicons 8 / @primeuix/themes 3:** versi itu berlisensi komersial
> (PrimeUI License) dan menampilkan banner "Invalid PrimeUI License" tanpa license key.

## 2. Struktur folder target

```
src/
├── assets/main.css        @import "tailwindcss"; @import "tailwindcss-primeui";
├── theme.ts               preset Aura + primary merah
├── types/index.ts         Category, Product, ProductStatus, Paginated<T>, DashboardSummary, ApiError
├── api/
│   ├── http.ts            axios instance + interceptor (token, 401, toast error)
│   ├── auth.ts  catalog.ts  categories.ts  products.ts  dashboard.ts
│   └── mock/              db.ts (data awal) + implementasi tiap modul, delay 300–600 ms
├── stores/auth.ts         token, user, login(), logout(), isLoggedIn
├── composables/           useDebouncedRef.ts, useApiError.ts (map 422 → error per field)
├── router/index.ts        routes + beforeEach guard
├── layouts/               PublicLayout.vue, AdminLayout.vue
├── components/            StatusTag, ProductCard, StatCard, EmptyState, PriceText
└── views/
    ├── catalog/           CatalogView, ProductDetailView
    ├── auth/              LoginView
    ├── admin/             DashboardView, CategoriesView, ProductsView, ProductFormView
    └── NotFoundView.vue
```

## 3. Tahapan

### Tahap 1 — Fondasi (±1 jam)
- [x] Install paket §1, daftarkan `@tailwindcss/vite` di `vite.config.ts`
- [x] `main.ts`: PrimeVue (preset tema), `ToastService`, `ConfirmationService`, `Tooltip`
- [x] `App.vue` → `<Toast/> <ConfirmDialog/> <RouterView/>`; hapus `stores/counter.ts`
- [x] Tambah `VITE_USE_MOCK=true` ke `.env` & `.env.example`, tipenya ke `env.d.ts`
- **Selesai jika:** tombol PrimeVue + kelas Tailwind tampil benar di halaman kosong.

### Tahap 2 — Tipe, API layer & mock (±1,5 jam)
- [x] `types/index.ts` mengikuti respons API (`ProductStatus = 'draft'|'published'|'archived'`)
- [x] `api/http.ts`: baseURL dari `VITE_API_URL`, header `Authorization: Bearer`,
      401 → logout + ke `/login`, 409/500/network → Toast
- [x] Mock meniru aturan backend agar UI teruji sejak awal:
  - katalog hanya `published`; detail produk non-published → 404
  - hapus kategori berisi produk → 409 "Kategori masih memiliki N produk"
  - nama kategori duplikat / harga negatif → 422 dengan `errors` per field
  - login salah → 422 "Email atau password salah." (akun mock: admin@kencana.test / password123)
- **Selesai jika:** `await getProducts()` di console mengembalikan data berpaginasi.

### Tahap 3 — Router, auth store, layout (±1 jam)
- [x] Routes sesuai `PLAN.md` §7 + `/:pathMatch(.*)*` → NotFound
- [x] Guard: `meta.requiresAuth` tanpa token → `/login?redirect=…`; `meta.guestOnly` saat login → `/admin`
- [x] `PublicLayout`: header (logo teks KENCANA + link Login Admin), footer
- [x] `AdminLayout`: sidebar (Dashboard, Kategori, Produk), topbar (nama admin, Logout),
      sidebar jadi `Drawer` di layar kecil
- **Selesai jika:** buka `/admin` tanpa login → diarahkan ke `/login`.

### Tahap 4 — Login (±30 menit)
- [x] `Card` + `InputText` email + `Password` + `Button :loading`
- [x] Validasi klien (wajib isi, format email) + `Message` untuk error server
- [x] Sukses → ke `redirect` query atau `/admin`
- Ikuti preferensi: **satu layar tanpa scroll, judul menonjol, teks minimal.**

### Tahap 5 — Katalog publik (±2 jam)
- [x] `CatalogView`: `InputText` search (debounce 400 ms) + `Select` kategori (dengan jumlah produk),
      grid `ProductCard` responsif (1/2/3/4 kolom), `Paginator`
- [x] search/kategori/page disinkronkan ke query URL (bisa refresh & share)
- [x] `ProductCard`: gambar (placeholder jika kosong), nama, kategori, harga format Rupiah,
      badge "Stok habis" bila `stock = 0`
- [x] `ProductDetailView`: gambar besar, info lengkap, tombol kembali; 404 → pesan "Produk tidak ditemukan"
- [x] State: `Skeleton` saat loading, `EmptyState` saat hasil kosong

### Tahap 6 — Admin (±4 jam)
- [x] **Dashboard**: 4 `StatCard` (total produk, published, draft, archived) + total kategori,
      tabel/list 5 produk terbaru dengan `StatusTag`
- [x] **Kategori**: `DataTable` (nama, deskripsi, jumlah produk, aksi), `Dialog` form tambah/ubah,
      hapus via `ConfirmDialog`; kategori berisi produk → toast peringatan (cek klien) dan
      409 dari server tetap ditangani interceptor bila data di layar usang
- [x] **Produk (list)**: `DataTable` lazy + paginasi server, search (debounce) + `Select` kategori +
      `Select` status, query di URL; kolom gambar, nama, kategori, harga, stok, status;
      ubah status cepat dari tabel (`Select` kecil → PATCH), aksi edit/hapus
- [x] **Produk (form)** create & edit satu komponen: `InputText` nama, `Select` kategori,
      `InputNumber` harga (Rupiah) & stok (min 0), `Textarea` deskripsi,
      `SelectButton` status, upload gambar (input file + preview, jpg/png/webp ≤ 2 MB);
      error 422 tampil di bawah field; tombol Simpan `:loading`; batal → kembali ke list

### Tahap 7 — Poles (±1 jam)
- [x] Cek responsif (mobile 375 px, tablet, desktop)
- [x] Semua tombol aksi punya loading & disable saat proses; tidak ada double-submit
- [x] Matikan mock sementara (`VITE_USE_MOCK=false`, backend mati) → aplikasi tetap hidup + Toast error
      (toast yang sama dalam 3 detik digabung jadi satu)
- [x] `npm run type-check` dan `npm run lint` bersih

### Tahap 8 — Sambung ke backend (setelah API siap)
- [ ] `VITE_USE_MOCK=false`, uji skenario video demo (`PLAN.md` §12)
- [ ] Sesuaikan tipe jika respons Laravel berbeda dari mock
- [ ] Hapus `src/api/mock/` dan saklarnya

## 4. Jadwal (menyesuaikan deadline 16 Des 23.59)

| Waktu | Kerjaan |
|---|---|
| 15 Des pagi–siang | Tahap 1–4 |
| 15 Des sore–malam | Tahap 5–6 |
| 16 Des pagi | Tahap 7 + **backend** (`PLAN.md` hari 1–2) |
| 16 Des sore | Tahap 8, README, video, kirim email |

**Risiko:** mendahulukan tampilan berarti backend menumpuk di hari terakhir. Jika 15 Des malam
tahap 6 belum selesai, potong fitur opsional (ubah status dari tabel, badge stok) dan mulai backend.
