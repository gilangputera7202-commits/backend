# SMK Marhas Margahayu - Backend API Documentation

Layanan REST API resmi **SMK Marhas Margahayu Bandung** dibangun menggunakan **NestJS 11**, **TypeScript**, **Prisma ORM 6.6.0**, dan **MySQL 8.0**. Layanan ini melayani portal publik Next.js serta seluruh modul CMS pada panel admin.

- **Base URL Lokal**: `http://localhost:4000/api/v1`
- **Global API Prefix**: `api/v1` (dikonfigurasi melalui env `API_PREFIX`, default `api/v1`)
- **Healthcheck Endpoint**: `GET /api/v1/health`

---

## Daftar Isi

1. [Arsitektur & Keamanan](#1-arsitektur--keamanan)
2. [Peran Pengguna & Hak Akses (RBAC)](#2-peran-pengguna--hak-akses-rbac)
3. [Variabel Environment (.env)](#3-variabel-environment-env)
4. [Format Respons & Penanganan Error](#4-format-respons--penanganan-error)
5. [Referensi Lengkap Endpoint API](#5-referensi-lengkap-endpoint-api)
6. [Upload Media & Penyimpanan](#6-upload-media--penyimpanan)
7. [Database, Migrasi, Indexing & Seeding](#7-database-migrasi-indexing--seeding)
8. [Perintah Menjalankan & Troubleshooting](#8-perintah-menjalankan--troubleshooting)

---

## 1. Arsitektur & Keamanan

Setiap request yang masuk ke backend melewati pipeline pengamanan berlapis di `src/main.ts` dan `src/app.module.ts`:

- **Helmet Security Headers**: Aktif dengan `crossOriginResourcePolicy: cross-origin` agar aset gambar `/uploads/*` tetap dapat dimuat oleh frontend dari origin terpisah.
- **CORS Strict Whitelist**: Hanya mengizinkan origin yang tercantum di `CORS_ORIGINS` dengan dukungan `credentials: true` untuk refresh cookie admin.
- **Global ValidationPipe**: Mengaktifkan `whitelist: true`, `forbidNonWhitelisted: true`, dan `transform: true` untuk menolak field asing yang tidak terdaftar di DTO.
- **Global Rate Limiting (`ThrottlerGuard`)**: Batas default `120 request / 60 detik`, serta batas khusus lebih ketat pada endpoint sensitif (`login`, `refresh`, `search`, `apply`, `track`, `inquiries`).
- **Hashing Kata Sandi (`Argon2`)**: Seluruh kata sandi admin disimpan menggunakan `argon2`.
- **Dual-Token JWT + Session Tracking**:
  - `accessToken` dikirim di body login/refresh untuk header `Authorization: Bearer <token>`.
  - `refreshToken` disimpan di tabel `admin_sessions` (hanya hash yang tersimpan) dan dikirim lewat cookie `httpOnly` bernama `marhas_rt` (`SameSite=None; Secure` saat `NODE_ENV=production`, `SameSite=Lax` di development).
- **HTML Allowlist Sanitization**: Seluruh konten rich HTML berita & pengumuman disaring memakai `sanitizeRichHtml` dan `sanitizePlainText` di `src/common/utils/sanitize.util.ts`.

---

## 2. Peran Pengguna & Hak Akses (RBAC)

Endpoint `/admin/*` diproteksi oleh `JwtAuthGuard` dan `RolesGuard` secara global (kecuali yang bertanda `@Public()`).

| Role | Hak Akses Modul |
| :--- | :--- |
| `SUPER_ADMIN` | Akses penuh ke seluruh modul CMS, pengaturan sekolah, manajemen akun operator, dan penghapusan media |
| `HUMAS_EDITOR` | Berita, Pengumuman, Prestasi, Jurusan & Karya Siswa, Guru & Staf, Fasilitas, Ekskul, Galeri, Testimoni, Mitra, FAQ, Kotak Masuk, Pustaka Media (termasuk hapus) |
| `BKK_OFFICER` | Pengumuman, Bursa Kerja Khusus (Lowongan BKK), Verifikasi & Pengelolaan Pelamar BKK, Mitra Industri, Unggah Media |
| `SPMB_PANITIA` | Pengumuman, FAQ, Kotak Masuk Publik, Pembaruan Pengaturan Sekolah/SPMB (`PUT /admin/settings/:key`), Unggah Media |

*Catatan: Semua operator yang terautentikasi dapat mengakses `GET /admin/dashboard/stats`, `GET /admin/settings`, `GET /admin/audit-logs`, `GET /admin/media`, dan `GET /admin/media/library`.*

---

## 3. Variabel Environment (.env)

Lihat template lengkap pada [backend/.env.example](.env.example).

| Variabel | Wajib | Default / Contoh | Keterangan |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Ya | `production` | Mengatur mode keamanan cookie (`Secure; SameSite=None` di production) |
| `PORT` | Tidak | `4000` | Port HTTP server (otomatis di-inject Railway di production) |
| `API_PREFIX` | Tidak | `api/v1` | Prefix rute REST API |
| `DATABASE_URL` | Ya | `mysql://user:pass@host:3306/db` | Connection string MySQL 8.0 (divalidasi harus diawali `mysql://`) |
| `JWT_ACCESS_SECRET` | Ya | minimal 32 karakter | Kunci penandatangan Access JWT |
| `JWT_REFRESH_SECRET` | Ya | minimal 32 karakter (harus beda) | Kunci penandatangan Refresh JWT |
| `JWT_ACCESS_EXPIRES_IN` | Tidak | `20m` | Masa berlaku Access Token |
| `JWT_REFRESH_EXPIRES_DAYS` | Tidak | `7` | Masa berlaku Refresh Cookie & sesi database (hari) |
| `CORS_ORIGINS` | Ya (prod) | `https://frontend.up.railway.app` | Daftar origin frontend dipisah koma |
| `UPLOAD_DIR` | Tidak | `./storage/uploads` | Folder penyimpanan file; di Railway set ke `/app/storage/uploads` |
| `MAX_IMAGE_SIZE_MB` | Tidak | `5` | Batas maksimum upload gambar (MB) |
| `MAX_DOC_SIZE_MB` | Tidak | `10` | Batas maksimum upload PDF (MB) |
| `PUBLIC_BACKEND_URL` | Ya | `https://backend.up.railway.app` | URL publik backend untuk membentuk `fullUrl` upload |
| `INITIAL_ADMIN_EMAIL` | Seed | `admin@smkmarhas.sch.id` | Email Super Admin awal saat `prisma db seed` |
| `INITIAL_ADMIN_PASSWORD` | Seed | minimal 8 karakter kuat | Password Super Admin awal saat `prisma db seed` |
| `INITIAL_ADMIN_NAME` | Seed | `Super Admin SMK Marhas` | Nama tampilan Super Admin awal |

---

## 4. Format Respons & Penanganan Error

### Respons Sukses (`ResponseTransformInterceptor`)
Seluruh respons sukses dibungkus otomatis ke dalam envelope seragam:

```json
{
  "success": true,
  "data": {},
  "timestamp": "2026-12-06T09:30:00.000Z"
}
```

### Respons Error Terstruktur (`AllExceptionsFilter`)
Backend mengembalikan format error ganda agar **pengguna akhir menerima pesan ramah**, sementara **teknisi/operator mendapat detail pelacakan lengkap**:

```json
{
  "success": false,
  "statusCode": 400,
  "errorCode": "VALIDATION_ERROR",
  "requestId": "ERR-5214A5FC",
  "message": "Nama depan minimal 2 karakter.",
  "userMessage": "Nama depan minimal 2 karakter.",
  "technicalMessage": "Validation failed (3 field error)",
  "errors": [
    "Nama depan minimal 2 karakter.",
    "Alamat email tidak valid."
  ],
  "details": {
    "validationErrors": ["..."]
  },
  "path": "/api/v1/public/inquiries",
  "timestamp": "2026-12-06T09:30:00.000Z"
}
```

| `errorCode` | HTTP | Arti & Penanganan |
| :--- | :---: | :--- |
| `VALIDATION_ERROR` | `400` | Input form/DTO atau berkas gambar tidak valid |
| `FOREIGN_KEY_CONSTRAINT` | `400` | Relasi ID induk (`programId`, `jobId`, dll.) tidak valid atau masih dipakai |
| `VALUE_TOO_LONG` | `400` | Panjang teks melebihi kapasitas kolom database |
| `AUTH_UNAUTHORIZED` | `401` | Token tidak ada, kedaluwarsa, atau email/password salah |
| `AUTH_FORBIDDEN` | `403` | Role akun tidak diizinkan mengakses endpoint terkait |
| `RESOURCE_NOT_FOUND` / `RECORD_NOT_FOUND` | `404` | Endpoint atau ID data tidak ditemukan di database |
| `UNIQUE_CONSTRAINT` | `409` | Duplikasi data unik (misal slug atau email sudah terdaftar) |
| `PAYLOAD_TOO_LARGE` | `413` | Ukuran berkas melebihi limit server (`LIMIT_FILE_SIZE`) |
| `RATE_LIMIT_EXCEEDED` | `429` | Melebihi batas permintaan per menit (`ThrottlerGuard`) |
| `INTERNAL_SERVER_ERROR` | `500` | Gangguan internal; cocokkan `requestId` (`ERR-XXXX`) di log server |

---

## 5. Referensi Lengkap Endpoint API

Semua path di bawah diawali prefix `/api/v1`.

### A. Kesehatan Sistem (`Health`)
| Method | Endpoint | Auth | Keterangan |
| :---: | :--- | :--- | :--- |
| `GET` | `/health` | Publik | Cek status layanan & eksekusi query `SELECT 1` ke MySQL |

### B. Autentikasi & Sesi (`Auth`)
| Method | Endpoint | Auth | Rate Limit | Keterangan |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Publik | 8 / mnt | Masuk admin, set cookie `marhas_rt`, return `accessToken` + profil |
| `POST` | `/auth/refresh` | Publik | 20 / mnt | Rotasi token baru memakai cookie `marhas_rt` atau body `refreshToken` |
| `POST` | `/auth/logout` | Publik | Default | Menghapus sesi di DB dan membersihkan cookie `marhas_rt` |
| `GET` | `/auth/me` | Bearer | Default | Mengambil profil operator yang sedang aktif |
| `PATCH` | `/auth/password` | Bearer | Default | Mengganti kata sandi operator (memerlukan kata sandi lama) |
| `GET` | `/auth/sessions` | Bearer | Default | Melihat daftar sesi perangkat aktif milik akun saat ini |
| `DELETE` | `/auth/sessions/:id` | Bearer | Default | Mencabut sesi perangkat tertentu secara jarak jauh |

### C. Portal Publik (`Public` - Tanpa Token, Ter-Cache)
| Method | Endpoint | Query / Body Utama | Keterangan |
| :---: | :--- | :--- | :--- |
| `GET` | `/public/home` | - | Agregasi data beranda (settings, highlight, berita, pengumuman, mitra, dll.) |
| `GET` | `/public/settings` | - | Konfigurasi publik sekolah (identitas, kontak, SPMB, statistik) |
| `GET` | `/public/sitemap-data` | - | Daftar slug dinamis (`news`, `announcements`, `achievements`, `jobs`) |
| `GET` | `/public/search` | `?q=...` | Pencarian global lintas modul (rate limit `30 / mnt`) |
| `POST` | `/public/analytics/hit` | `{ metricKey }` | Pencatat hit analitik harian (`45 / mnt`) |
| `GET` | `/public/announcements` | `?category=&q=` | Daftar pengumuman resmi berstatus `PUBLISHED` |
| `GET` | `/public/announcements/:slug` | - | Detail pengumuman berdasarkan slug |
| `GET` | `/public/achievements` | `?level=&year=&programSlug=&q=` | Daftar prestasi siswa & kejuaraan |
| `GET` | `/public/achievements/:slug` | - | Detail prestasi |
| `GET` | `/public/news` | `?category=&sort=&q=` | Daftar artikel berita sekolah |
| `GET` | `/public/news/:slug` | - | Detail artikel berita + increment views |
| `GET` | `/public/programs` | - | Program keahlian aktif (`PPLG`, `Teknik Mesin`) |
| `GET` | `/public/programs/:slug` | - | Detail kompetensi, prospek karier, alat, & karya siswa per jurusan |
| `GET` | `/public/bkk-jobs` | `?major=&jobType=&cityTag=&q=` | Lowongan aktif Bursa Kerja Khusus (`OPEN`) |
| `GET` | `/public/bkk-jobs/:slug` | - | Detail lowongan BKK |
| `POST` | `/public/bkk-jobs/:slugOrId/apply` | `multipart/form-data` + `cvFile` (PDF maks. 3 MB) | Kirim lamaran alumni + generate tracking code `MRH-BKK-...` (`6 / mnt`) |
| `GET` | `/public/bkk-applications/track` | `?code=&whatsapp=` | Lacak status seleksi pelamar (`15 / mnt`) |
| `GET` | `/public/teachers` | - | Direktori guru, manajemen, & struktur organisasi aktif |
| `GET` | `/public/teachers/:slug` | - | Profil detail guru/staf, biodata standar, & kutipan motivasi |
| `GET` | `/public/facilities` | `?category=` | Sarana & prasarana Kampus 1 & Kampus 2 |
| `GET` | `/public/extracurriculars` | - | Daftar ekstrakurikuler aktif |
| `GET` | `/public/galleries` | `?category=` | Galeri foto & dokumentasi video |
| `GET` | `/public/testimonials` | - | Testimoni alumni & mitra |
| `GET` | `/public/partners` | - | Daftar mitra industri |
| `GET` | `/public/faqs` | - | Pertanyaan umum SPMB & sekolah |
| `POST` | `/public/inquiries` | JSON (`firstName`, `email`, `message`, ...) | Kirim pesan dari halaman Kontak (`6 / mnt`) |

### D. Panel Admin CMS & Pustaka Media (`Admin` - Wajib Bearer JWT)
Seluruh endpoint di bawah berada pada prefix `/api/v1/admin` dan mengikuti matriks RBAC:

- **Dashboard & Sistem**:
  - `GET /admin/dashboard/stats` -> KPI terhitung langsung dari DB, `moduleReadiness` (4 segmen kesiapan modul), `dailyAnalytics` 7 hari, antrean terbaru, & audit log.
  - `GET /admin/settings` & `PUT /admin/settings/:key` -> Konfigurasi sekolah & SPMB.
  - `GET /admin/audit-logs?limit=60` -> Jejak aktivitas operator.
  - `GET|POST|PATCH|DELETE /admin/users` (`SUPER_ADMIN`) -> Manajemen akun operator.
- **Pustaka Media (`/admin/media`)**:
  - `POST /admin/media/upload` -> Upload file (`multipart/form-data`: `file`, `folder`), validasi magic bytes, konversi gambar ke WebP, return `{ ...asset, fullUrl }`.
  - `GET /admin/media?folder=&limit=40` -> Daftar cepat media untuk modal pemilih berkas.
  - `GET /admin/media/library?q=&folder=&type=all|image|pdf&skip=0&take=30` -> Endpoint Google Drive Pustaka Media (terpaginasi, search, filter tipe/folder, ringkasan ukuran total).
  - `DELETE /admin/media/:id` (`SUPER_ADMIN`, `HUMAS_EDITOR`) -> Hapus file fisik & metadata database.
- **Modul Konten CRUD (`GET`, `POST`, `PATCH /:id`, `DELETE /:id`)**:
  - `/admin/announcements` (`ALL_ROLES`)
  - `/admin/achievements` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/news` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/programs` (`GET`, `PATCH /:id`) & `/admin/program-projects` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/bkk-jobs` (`SUPER_ADMIN`, `BKK_OFFICER`)
  - `/admin/bkk-applications` (`GET`, `PATCH /:id`, `DELETE /:id` - `SUPER_ADMIN`, `BKK_OFFICER`)
  - `/admin/teachers` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/facilities` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/extracurriculars` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/galleries` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/testimonials` (`SUPER_ADMIN`, `HUMAS_EDITOR`)
  - `/admin/partners` (`SUPER_ADMIN`, `HUMAS_EDITOR`, `BKK_OFFICER`)
  - `/admin/faqs` (`SUPER_ADMIN`, `HUMAS_EDITOR`, `SPMB_PANITIA`)
  - `/admin/inquiries` (`GET`, `PATCH /:id`, `DELETE /:id` - `SUPER_ADMIN`, `HUMAS_EDITOR`, `SPMB_PANITIA`)

---

## 6. Upload Media & Penyimpanan

1. File divalidasi berdasarkan **magic bytes** asli (bukan hanya ekstensi):
   - Gambar: `JPEG` (`FF D8 FF`), `PNG` (`89 50 4E 47`), `WebP` (`RIFF....WEBP`) -> otomatis diputar sesuai EXIF, di-resize maks lebar `1920px`, dan dikonversi ke WebP (`quality: 84`) menggunakan `sharp`.
   - Dokumen: `PDF` (`%PDF-`).
2. Berkas disimpan pada struktur `<UPLOAD_DIR>/<tahun>/<bulan>/<uuid>.(webp|pdf)` dan disajikan publik pada route statis `/uploads/*`.
3. Di **Railway**, wajib memasang **Volume** di `/app/storage/uploads` dan menyamakan `UPLOAD_DIR=/app/storage/uploads` agar berkas unggahan permanen antar deployment.

---

## 7. Database, Migrasi, Indexing & Seeding

Skema berada di [prisma/schema.prisma](prisma/schema.prisma) dengan `7` migrasi resmi di `prisma/migrations/`:

```bash
# Generate Prisma Client
npm run prisma:generate

# Terapkan migrasi di environment produksi / Railway (otomatis jalan via npm run start:railway)
npm run prisma:deploy

# Isi data awal sekolah, 54 guru/staf, berita, pengumuman, & Super Admin (jalankan sekali)
npm run prisma:seed
```

---

## 8. Perintah Menjalankan & Troubleshooting

```bash
# Development mode (hot-reload)
npm run start:dev

# Lint & Typecheck
npm run lint
npx tsc --noEmit

# Build produksi (prisma generate + nest build)
npm run build

# Jalankan hasil build produksi
npm run start:prod
```

### Troubleshooting Cepat untuk Teknisi
- **Database gagal terhubung saat startup**: Pastikan `DATABASE_URL` diawali `mysql://` dan service MySQL aktif.
- **Refresh login admin gagal di production**: Pastikan `NODE_ENV=production` aktif, `CORS_ORIGINS` persis mencantumkan origin `https://...` frontend tanpa trailing slash, dan kedua layanan berjalan di HTTPS.
- **Melacak laporan bug dari user**: Minta user mencatat `requestId` (format `ERR-XXXXXXXX`) atau lihat detail teknis di toast/alert error panel admin, lalu cocokkan pada log stdout backend.
