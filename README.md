<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../frontend/public/images/brand-marhas-white.png" />
  <source media="(prefers-color-scheme: light)" srcset="../frontend/public/images/brand-marhas-dark.png" />
  <img src="../frontend/public/images/brand-marhas-dark.png" alt="SMK Marhas Margahayu - Backend API" width="400" />
</picture>

<h3>Backend REST API, Authentication, Media Pipeline &amp; MySQL Engine (NestJS 11 + Prisma 6)</h3>

<p>
  <a href="../README.md">Monorepo Root</a> &middot;
  <a href="../TECHNICAL_DOCUMENTATION.md">Panduan Coding</a> &middot;
  <a href="#arsitektur--lifecycle-request">Arsitektur</a> &middot;
  <a href="#keamanan-autentikasi--error-handling">Keamanan &amp; Error Format</a> &middot;
  <a href="#skema-database-24-model-prisma">Database (24 Model)</a> &middot;
  <a href="#api-reference-lengkap">API Reference</a> &middot;
  <a href="#deployment-backup--troubleshooting">Deploy &amp; Backup</a>
</p>

<p>
  <img src="https://img.shields.io/badge/NestJS-11.0-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/Prisma-6.6.0-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 6.6.0" />
  <img src="https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL 8.0" />
  <img src="https://img.shields.io/badge/Argon2id-v0.45-0f6e47?style=for-the-badge" alt="Argon2id" />
  <img src="https://img.shields.io/badge/Sharp-Auto_WebP-99CC00?style=for-the-badge&logo=sharp&logoColor=black" alt="Sharp WebP" />
  <img src="https://img.shields.io/badge/Helmet-8.3.0-111315?style=for-the-badge" alt="Helmet 8.3" />
</p>

</div>

---

Layanan API utama **SMK Marhas Margahayu** yang dibangun di atas **NestJS `11`**, **Prisma ORM `6.6.0`**, **MySQL `8.0`**, **Argon2id**, dan **Sharp `0.35.6`**. Menyediakan API publik berperforma tinggi ber-cache `60 detik`, autentikasi JWT dual-token dengan manajemen sesi perangkat, CMS admin terproteksi RBAC 4 role, audit trail komprehensif, serta mesin pemrosesan media aman berbasis *magic byte*.

---

## Arsitektur & Lifecycle Request

```mermaid
flowchart TB
  REQ[HTTP Request /api/v1/*] --> HELMET[Helmet + CookieParser + CORS Origins]
  HELMET --> THROTTLE[ThrottlerGuard: Global 120 req/60s]
  THROTTLE --> AUTH[JwtAuthGuard: Bearer Token kecuali @Public]
  AUTH --> ROLES[RolesGuard: Cek @Roles vs SUPER_ADMIN bypass]
  ROLES --> PIPE[ValidationPipe: whitelist + forbidNonWhitelisted + transform]
  PIPE --> CTRL[Controller & Service + Sanitasi HTML/Teks]
  CTRL -->|Sukses| RESP[ResponseInterceptor -> success: true, data, timestamp]
  CTRL -->|Error| ERR[AllExceptionsFilter -> userMessage + errorCode + requestId + technicalMessage]
```

### Konfigurasi Bootstrap (`src/main.ts` & `src/app.module.ts`)
- **Proxy Trust**: `app.set('trust proxy', 1)` agar rate limiter & logging IP membaca IP klien asli di balik Railway proxy atau Nginx VPS.
- **Helmet**: Mengaktifkan `crossOriginResourcePolicy: { policy: 'cross-origin' }` agar gambar `/uploads/*` dapat dimuat frontend pada origin berbeda.
- **CORS Strict**: Hanya mengizinkan origin pada env `CORS_ORIGINS` (`credentials: true`, metode `GET,POST,PUT,PATCH,DELETE,OPTIONS`).
- **Static Media Serving**: Melayani `UPLOAD_DIR` di prefix `/uploads/` dengan `maxAge: '365d'` dan `immutable: true`.
- **Global Prefix & Binding**: Seluruh API berawalan `/api/v1` (env `API_PREFIX`) dan mendengarkan pada host `0.0.0.0` (wajib untuk container Railway/Docker).

---

## Keamanan, Autentikasi & Error Handling

### 1. Kebijakan Password & Lockout (`AuthService`)
| Parameter | Nilai Terimplementasi | Keterangan |
| :--- | :--- | :--- |
| **Algoritma Hash** | `argon2id` + `sha256` | `argon2id` (`memoryCost: 19456`, `timeCost: 2`) untuk kata sandi user; `sha256` waktu-konstan (`timingSafeEqual`, kompatibel mundur dengan `$argon2`) untuk refresh token acak 320-bit di `AdminSession` agar login & refresh cepat di shared VM. |
| **Access Token JWT** | `20m` (default) | Disertakan via header `Authorization: Bearer <token>`. Payload berisi `sub`, `email`, `role`. |
| **Refresh Token Cookie** | `marhas_rt` (masa berlaku `7 hari`) | `httpOnly: true`, path `/`. Saat `NODE_ENV=production`: `secure: true` dan `sameSite: 'none'`; di dev lokal `sameSite: 'lax'`. |
| **Brute-Force Lockout** | Maks **5 percobaan gagal** -> kunci **15 menit** | Mengisi kolom `failedLoginCount` & `lockedUntil` pada `User`, sekaligus mencatat `AUTH_LOGIN_FAILED` ke `AuditLog`. |
| **Ganti Password** | `ChangePasswordDto` | Minimal **8** karakter, maksimal **128** karakter; memverifikasi kata sandi lama terlebih dahulu. |

### 2. Matriks Role (`RolesGuard`)
- **`SUPER_ADMIN`**: Otomatis lolos pengecekan `@Roles(...)` untuk seluruh endpoint sensitif (kelola user/operator, audit log, hapus permanen, pengaturan).
- **`HUMAS_EDITOR`**: Konten publikasi (berita, pengumuman, prestasi, program/karya, guru/staf, fasilitas, ekskul, galeri, testimoni, FAQ) serta hak hapus aset media (`DELETE /admin/media/:id`).
- **`BKK_OFFICER`**: Pengumuman, lowongan BKK, pipeline lamaran BKK, mitra industri, interaksi kontak, dan unggah media.
- **`SPMB_PANITIA`**: Pengumuman SPMB, interaksi kontak/FAQ, pembaruan pengaturan sekolah (`PUT /admin/settings/:key`), dan unggah media.

### 3. Format Respons Standar & Dual-Audience Error (`AllExceptionsFilter`)

**Respons Sukses (`ResponseInterceptor`):**
```json
{
  "success": true,
  "data": {},
  "timestamp": "2026-12-06T10:00:00.000Z"
}
```

**Respons Error Terstruktur (`AllExceptionsFilter`):**
```json
{
  "success": false,
  "statusCode": 400,
  "errorCode": "VALIDATION_ERROR",
  "requestId": "ERR-A1B2C3D4",
  "message": "Judul minimal terdiri dari 5 karakter.",
  "userMessage": "Judul minimal terdiri dari 5 karakter.",
  "technicalMessage": "Validation failed (1 field error)",
  "errors": ["Judul minimal terdiri dari 5 karakter."],
  "details": { "validationErrors": ["title must be longer than or equal to 5 characters"] },
  "path": "/api/v1/admin/news",
  "timestamp": "2026-12-06T10:00:00.000Z"
}
```

| `errorCode` | HTTP | Kondisi Pemicu | Pesan Pengguna (`userMessage`) |
| :--- | :--- | :--- | :--- |
| `VALIDATION_ERROR` | `400` | Input gagal DTO `ValidationPipe` / field asing (`forbidNonWhitelisted`) | Diterjemahkan ke bahasa Indonesia per nama kolom (misal `Judul wajib diisi.`). |
| `UNIQUE_CONSTRAINT` | `409` | Prisma `P2002` (slug/email/kode duplikat) | `"Data dengan identitas atau slug yang sama sudah terdaftar di sistem."` |
| `FOREIGN_KEY_CONSTRAINT` | `400` | Prisma `P2003` (relasi ID tidak ditemukan/dipakai) | `"Referensi data terkait tidak ditemukan atau masih digunakan oleh data lain."` |
| `RECORD_NOT_FOUND` / `RESOURCE_NOT_FOUND` | `404` | Prisma `P2025` atau `NotFoundException` | `"Data yang diminta tidak ditemukan atau sudah dihapus."` |
| `VALUE_TOO_LONG` | `400` | Prisma `P2000` melebihi panjang `VarChar` | `"Teks pada salah satu kolom terlalu panjang melebihi kapasitas."` |
| `RATE_LIMIT_EXCEEDED` | `429` | Melebihi kuota `@Throttle` atau global 120 req/60s | `"Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu 1 menit lalu coba lagi."` |
| `PAYLOAD_TOO_LARGE` | `413` | File upload melewati batas Multer `10 MB` (`LIMIT_FILE_SIZE`) | `"Ukuran berkas yang dikirim melebihi batas maksimal server."` |
| `AUTH_UNAUTHORIZED` | `401` | Token JWT hilang/kedaluwarsa atau cookie refresh tidak valid | `"Sesi masuk Anda telah berakhir atau belum terautentikasi. Silakan masuk kembali."` |
| `AUTH_FORBIDDEN` | `403` | Role akun tidak memiliki izin endpoint (`RolesGuard`) | `"Akun Anda tidak memiliki izin untuk melakukan tindakan ini."` |
| `INTERNAL_SERVER_ERROR` | `500` | Kesalahan tak terduga (stack dicatat bersama `requestId`) | `"Terjadi kendala pada server kami. Silakan coba beberapa saat lagi."` |

### 4. Pipeline Media Upload Aman & Pengaman Video (`MediaService`)
1. **Pemeriksaan Biner Nyata (*Magic Bytes*)**: Tidak mengandalkan ekstensi nama file. Hanya mengizinkan `JPEG` (`FF D8 FF`), `PNG` (`89 50 4E 47`), `WebP` (`RIFF....WEBP`), `PDF` (`%PDF-`), serta video `MP4` (`ftyp`) dan `WebM` (`1A 45 DF A3`).
2. **Batas Ukuran & Toggle Pengaman**: Ceiling Multer `50 MB`; kebijakan dinamis dibaca dari `school_settings['media_upload_policy']` (`allowVideoUpload`, `maxVideoSizeMb` default `25 MB`, `maxImageSizeMb` default `5 MB`, `maxDocSizeMb` default `10 MB`, `allowExternalEmbeds`). Jika `allowVideoUpload` dimatikan di `/admin/pengaturan`, unggahan video langsung ditolak `403 Forbidden`.
3. **Pemrosesan Otomatis**: Seluruh gambar diputar sesuai EXIF (`rotate()`), diperkecil proporsional maksimal lebar **`1920px`** tanpa membesarkan gambar kecil (`withoutEnlargement: true`), lalu dikonversi ke **`WebP` kualitas `84`** menggunakan `sharp`.
4. **Penyimpanan Terorganisir**: Disimpan di `UPLOAD_DIR/YYYY/MM/<uuid>.webp|pdf|mp4|webm`, direkam ke model `MediaAsset` lengkap dengan dimensi `width` x `height`, `sizeBytes`, `folder` tersanitasi (`[a-z0-9-_]`), dan log audit `MEDIA_UPLOAD`.

---

## Skema Database (24 Model Prisma)

Seluruh skema berada pada `backend/prisma/schema.prisma` menggunakan provider `mysql`:

| Kelompok | Model Prisma (Nama Tabel) | Keterangan & Indeks Utama |
| :--- | :--- | :--- |
| **Auth & Audit** | `User` (`users`), `AdminSession` (`admin_sessions`), `AuditLog` (`audit_logs`) | Akun operator + lockout, hash sesi refresh (`[userId, expiresAt]`, `[revokedAt, expiresAt]`, `[refreshTokenHash]`), histori aksi (`[createdAt]`, `[entity, createdAt]`, `[userId, createdAt]`). |
| **Aset Drive, Embed & Docs** | `MediaAsset` (`media_assets`), `MediaEmbed` (`media_embeds`), `ApiDocDocument` (`api_doc_documents`) | Katalog gambar WebP, PDF & video (`[folder, createdAt]`, `[mimeType, createdAt]`), Pustaka Embed reusable lintas halaman (`[isActive, sortOrder]`, `[platform, isActive]`), serta dokumen `.md` & OpenAPI (`[tab, groupName, createdAt]`). |
| **Publikasi** | `Announcement` (`announcements`), `NewsArticle` (`news_articles`), `Achievement` (`achievements`) | Pengumuman ber-pin & kadaluwarsa (`[status, isPinned, publishedAt]`), berita dengan `videoUrl`, `embedUrl`, & relasi `embedId` (`[status, publishedAt]`, `[embedId]`), prestasi (`[status, year, level]`). |
| **Akademik & Karya** | `Program` (`programs`), `ProgramProject` (`program_projects`) | Profil jurusan `PPLG` & `TEKNIK_MESIN` (`[isActive, sortOrder]`) dan relasi karya siswa (`[programId, sortOrder]`). |
| **Bursa Kerja (BKK)** | `IndustryPartner` (`industry_partners`), `BkkJob` (`bkk_jobs`), `BkkApplication` (`bkk_applications`), `BkkPoster` (`bkk_posters`) | Mitra DUDI (`[isFeatured, sortOrder]`), lowongan (`[status, createdAt]`, `[status, major, jobType]`), lamaran ber-`trackingCode` (`[jobId, status]`), serta etalase 4-10 poster lowongan hero atas (`[isActive, sortOrder]`). |
| **Profil Sekolah** | `TeacherStaff` (`teachers_staff`), `Facility` (`facilities`), `Extracurricular` (`extracurriculars`), `GalleryItem` (`gallery_items`) | Hierarki organisasi self-relation `OrgHierarchy` (`[isActive, orgTier, sortOrder]`, `[reportsToId]`), sarana `KAMPUS_1`/`2`, ekskul, galeri foto/video. |
| **Layanan & Metrik** | `Testimonial` (`testimonials`), `Faq` (`faqs`), `ContactInquiry` (`contact_inquiries`), `SchoolSetting` (`school_settings`), `AnalyticsEventDaily` (`analytics_events_daily`) | Testimoni, FAQ, kotak masuk, setting JSON (`general_info`, `contact_info`, `spmb_config`, `hero_stats`, `home_stats`, `media_upload_policy`), dan agregat kunjungan harian unik per `(eventDate, metricKey)`. |

<details>
<summary><strong>Daftar 15 Enum Prisma &amp; 9 Migrasi Produksi</strong></summary>

**Enums:** `AdminRole`, `PublishStatus`, `AnnouncementCategory`, `AnnouncementPriority`, `AchievementLevel`, `JobMajor`, `JobType`, `JobStatus`, `ApplicationStatus`, `InquiryStatus`, `gallery_items_media_type`, `facilities_campus`, `extracurriculars_status`, `BkkPosterCategory`, `EmbedPlatform`.

**Riwayat 7 Migrasi (`backend/prisma/migrations/`):**
1. `20261129175328_init_smk_marhas`
2. `20261204132400_phase2_zero_gap_upgrades`
3. `20261204150000_phase3_visual_overhaul`
4. `20261205003000_facility_campus_and_gallery_video`
5. `20261206101000_teacher_hierarchy_biodata`
6. `20261206124500_announcement_image_url`
7. `20261206142000_performance_indexes`

</details>

---

## API Reference Lengkap

Base prefix default: `/api/v1`. Semua endpoint kecuali `@Public()` wajib menyertakan `Authorization: Bearer <accessToken>`.

### 1. Health & Auth Endpoints

| Method | Path | Rate Limit / Auth | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | `@Public()` | Menjalankan `SELECT 1` MySQL dan mengembalikan status `{ status: 'healthy', database: 'mysql-connected', uptimeSeconds, service }`. |
| `POST` | `/api/v1/auth/login` | `@Public()`, `8/60s` | Login email + password. Mengembalikan `accessToken` + data `user` serta menyetel cookie `marhas_rt`. |
| `POST` | `/api/v1/auth/refresh` | `@Public()`, `20/60s` | Memutar refresh token dari cookie `marhas_rt` atau body `refreshToken` menjadi pasangan token baru. |
| `POST` | `/api/v1/auth/logout` | `@Public()` | Mencabut sesi `marhas_rt` saat ini dan menghapus cookie dari browser. |
| `GET` | `/api/v1/auth/me` | JWT Required | Profil pengguna admin yang sedang login. |
| `PATCH` | `/api/v1/auth/password` | JWT Required | Ganti kata sandi akun aktif (`newPassword` 8-128 karakter). |
| `GET` | `/api/v1/auth/sessions` | JWT Required | Daftar sesi perangkat yang masih aktif milik akun saat ini (`isCurrent` flag). |
| `DELETE` | `/api/v1/auth/sessions/:id` | JWT Required | Cabut sesi perangkat tertentu dari jarak jauh. |

### 2. Public Endpoints (`@Public()`, Prefix `/api/v1/public`)

| Method | Path | Limit / Cache | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/public/home` | Cache `60s` | Payload agregat beranda: settings, highlight jurusan, pengumuman, prestasi, berita, fasilitas, galeri, mitra, testimoni, FAQ. |
| `GET` | `/public/settings` | Publik | Peta key-value `school_settings` untuk layout, kontak, dan portal SPMB. |
| `GET` | `/public/sitemap-data` | Publik | Daftar slug berita, pengumuman, prestasi, lowongan, guru, dan jurusan untuk `sitemap.xml`. |
| `GET` | `/public/search` | `30/60s` | Pencarian lintas berita, pengumuman, prestasi, program, lowongan BKK, dan guru (`?q=...`). |
| `POST` | `/public/analytics/hit` | `45/60s` | Menambah counter harian (`page_views`, `news_reads`, `bkk_views`, `spmb_clicks`). |
| `GET` | `/public/announcements` & `/:slugOrId` | Publik | Daftar & detail pengumuman `PUBLISHED` yang belum kedaluwarsa (`?category=&limit=`). |
| `GET` | `/public/achievements` & `/:slugOrId` | Publik | Daftar & detail prestasi `PUBLISHED` (`?level=&year=&programCode=&limit=`). |
| `GET` | `/public/news` & `/:slugOrId` | Publik | Daftar & detail berita `PUBLISHED` + otomatis menambah `viewsCount`. |
| `GET` | `/public/programs` & `/:slug` | Publik | Daftar & detail jurusan (`pplg`, `teknik-mesin`) beserta `projects`. |
| `GET` | `/public/bkk-jobs` & `/:slugOrId` | Publik | Daftar & detail lowongan BKK (`?major=&jobType=&status=&q=`). |
| `POST` | `/public/bkk-jobs/:slugOrId/apply` | `6/60s` | Mengirim lamaran BKK (`multipart/form-data`, CV PDF maks `3 MB` diverifikasi `%PDF-`, plus honeypot `website`). |
| `GET` | `/public/bkk-applications/track` | `15/60s` | Lacak status lamaran menggunakan `?code=<trackingCode>&whatsapp=...`. |
| `GET` | `/public/teachers` & `/:slugOrId` | Publik | Daftar guru aktif, struktur hierarki pimpinan, serta detail biodata staf. |
| `GET` | `/public/facilities` | Publik | Sarana sekolah (`?campus=KAMPUS_1|KAMPUS_2`). |
| `GET` | `/public/extracurriculars` & `/:slug` | Publik | Daftar & rincian lengkap ekstrakurikuler aktif. |
| `GET` | `/public/galleries` | Publik | Galeri foto/video (`?category=&mediaType=PHOTO|VIDEO`). |
| `GET` | `/public/testimonials`, `/partners`, `/faqs` | Publik | Testimoni, logo mitra industri, dan FAQ aktif. |
| `POST` | `/public/inquiries` | `6/60s` | Mengirim pesan dari halaman `/kontak` (dengan proteksi honeypot `website`). |

### 3. Admin CMS & Media Drive Endpoints (`/api/v1/admin/*`)

Setiap operasi tulis pada `/admin/*` otomatis mengeksekusi `afterWrite`: menghapus cache publik (`cache.invalidateAllPublic()`) dan mencatat aktivitas ke tabel `AuditLog`.

| Modul | Endpoints | Role Diizinkan |
| :--- | :--- | :--- |
| **Dashboard Stats** | `GET /admin/dashboard/stats` | Semua Role (`kpis`, `moduleReadiness`, `dailyAnalytics`, `recent*`) |
| **Pengumuman** | `GET / POST /admin/announcements`, `PATCH / DELETE /admin/announcements/:id` | Semua Role (Hapus: `SUPER_ADMIN`, `HUMAS_EDITOR`, `SPMB_PANITIA`) |
| **Berita Sekolah** | `GET / POST /admin/news`, `PATCH / DELETE /admin/news/:id` | `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **Prestasi Siswa** | `GET / POST /admin/achievements`, `PATCH / DELETE /admin/achievements/:id` | `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **Program & Karya** | `GET /admin/programs`, `PATCH /admin/programs/:id`, `GET / POST /admin/program-projects`, `PATCH / DELETE /admin/program-projects/:id` | `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **BKK & Pelamar** | `GET / POST /admin/bkk-jobs`, `PATCH / DELETE /admin/bkk-jobs/:id`, `GET /admin/bkk-applications`, `PATCH / DELETE /admin/bkk-applications/:id`, `GET /admin/bkk-applications/export` (CSV) | `SUPER_ADMIN`, `BKK_OFFICER` |
| **Guru, Sarana, Ekskul, Galeri** | `GET / POST / PATCH / DELETE /admin/teachers`, `/admin/facilities`, `/admin/extracurriculars`, `/admin/galleries` | `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **Mitra, Testimoni, FAQ** | `GET / POST / PATCH / DELETE /admin/partners`, `/admin/testimonials`, `/admin/faqs` | Partners: Super/Humas/BKK; Testimoni & FAQ: Super/Humas/SPMB |
| **Kotak Masuk** | `GET /admin/inquiries`, `PATCH /admin/inquiries/:id`, `DELETE /admin/inquiries/:id` | Baca/Update: Semua Role; Hapus: `SUPER_ADMIN` |
| **Pustaka Media (Drive)** | `POST /admin/media/upload`, `GET /admin/media`, `GET /admin/media/library` (`?q=&folder=&type=&skip=&take=`), `DELETE /admin/media/:id` | Upload/List/Library: Semua Role; Hapus: `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **Dokumentasi `.md` & OpenAPI** | `GET /docs/openapi.json` (`@Public()`), `GET /admin/docs`, `POST /admin/docs/upload` (`.md`/`.json`/`.yaml`), `POST /admin/docs/markdown`, `GET /admin/docs/:id/raw`, `PATCH / DELETE /admin/docs/:id` | OpenAPI JSON: Publik; Upload/Baca: Semua Role; Edit/Hapus: `SUPER_ADMIN`, `HUMAS_EDITOR` |
| **Pengaturan, Operator & Audit** | `GET /admin/settings`, `PUT /admin/settings/:key`, `GET / POST / PATCH / DELETE /admin/users`, `GET /admin/audit-logs` | Settings GET: Semua Role; PUT Settings: Super/SPMB; Operator CRUD: `SUPER_ADMIN`; Audit Log: Semua Role |

---

## Environment Variables (`src/config/env.validation.ts`)

| Variabel | Aturan Validasi Ketat | Default |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |
| `PORT` | Integer `1..65535` | `4000` |
| `API_PREFIX` | String non-empty | `api/v1` |
| `DATABASE_URL` | Wajib diawali **`mysql://`** | - |
| `JWT_ACCESS_SECRET` | String min **32 karakter** | - |
| `JWT_REFRESH_SECRET` | String min **32 karakter** & **tidak boleh sama** dengan `JWT_ACCESS_SECRET` | - |
| `JWT_ACCESS_EXPIRES_IN` | Durasi token akses JWT | `20m` |
| `JWT_REFRESH_EXPIRES_DAYS` | Integer hari berlaku sesi | `7` |
| `CORS_ORIGINS` | Daftar origin dipisah koma | `http://localhost:3000` |
| `UPLOAD_DIR` | Lokasi penyimpanan file upload | `./storage/uploads` |
| `MAX_IMAGE_SIZE_MB` | Batas MB foto sebelum diproses Sharp | `5` |
| `MAX_DOC_SIZE_MB` | Batas MB berkas PDF admin | `10` |
| `PUBLIC_BACKEND_URL` | Origin publik backend untuk menyusun `fullUrl` upload | `http://localhost:4000` |

---

## Deployment, Backup & Troubleshooting

### Skrip Backend (`backend/package.json`)
```bash
npm install
npx prisma generate
npx prisma migrate deploy     # Terapkan seluruh 7 migrasi ke MySQL
npx prisma db seed            # Jalankan hanya sekali saat inisialisasi DB baru
npm run build                 # prisma generate && nest build -> dist/main
npm run start:railway         # prisma migrate deploy && node dist/main
npm run start:dev             # Mode pengembangan watch
```

### Deploy Railway (`backend/railway.json`)
- **Root Directory**: `backend`
- **Build Command**: `npm run build`
- **Start Command**: `npm run start:railway`
- **Healthcheck**: `/api/v1/health` (`timeout: 60s`)
- **Railway Volume (Wajib)**: Pasang Volume ke `/app/storage/uploads` dan set `UPLOAD_DIR=/app/storage/uploads` agar media dan CV pelamar aman antar-deploy.
- Panduan penuh langkah per langkah ada di [`../RAILWAY_DEPLOYMENT.md`](../RAILWAY_DEPLOYMENT.md).

### Deploy VPS & Otomasi Backup (`scripts/backup-mysql.sh`)
- Proses manajer PM2 tersedia siap pakai di [`ecosystem.config.cjs`](./ecosystem.config.cjs).
- Skrip backup otomatis [`../scripts/backup-mysql.sh`](../scripts/backup-mysql.sh) melakukan dump MySQL terkompresi dan arsip direktori `storage/uploads/` dengan rotasi retensi `14 hari`.
- Panduan lengkap Nginx + Certbot + Cron tersedia di [`../VPS_DEPLOYMENT.md`](../VPS_DEPLOYMENT.md).

<details>
<summary><strong>Troubleshooting Cepat Masalah Umum Produksi</strong></summary>

| Gejala | Penyebab Umum | Solusi Cepat |
| :--- | :--- | :--- |
| Server crash langsung saat startup | `DATABASE_URL` tidak diawali `mysql://` atau `JWT_*_SECRET` kurang dari 32 karakter / bernilai identik | Periksa output log validasi `env.validation.ts`, pastikan dua secret dihasilkan acak berbeda (`openssl rand -hex 32`). |
| Login admin berhasil tapi langsung logout setelah reload (Railway) | Cookie `marhas_rt` ditolak CORS atau browser karena `CORS_ORIGINS` belum memuat domain frontend HTTPS | Pastikan `CORS_ORIGINS` berisi domain persis frontend tanpa garis miring akhir, dan kedua service memakai `https://`. |
| Gambar `/uploads/...` hilang setelah redeploy | Volume persisten belum di-mount di Railway | Pasang Railway Volume ke `/app/storage/uploads` dan samakan variabel `UPLOAD_DIR=/app/storage/uploads`. |
| Admin menerima pesan `AUTH_FORBIDDEN` atau akun terkunci | Role operator tidak mencakup modul terkait, atau gagal login 5 kali berturut-turut (lockout 15 menit) | Cek `role` user pada tab Akun Operator (hanya Super Admin) atau tunggu 15 menit hingga `lockedUntil` berakhir. |

</details>
