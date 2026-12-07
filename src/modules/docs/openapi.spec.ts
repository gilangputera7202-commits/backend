export function buildOpenApiDocument(publicBackendUrl: string) {
  const cleanOrigin = (publicBackendUrl || 'http://localhost:4000').replace(
    /\/$/,
    '',
  );

  return {
    openapi: '3.1.0',
    info: {
      title: 'SMK Marhas Margahayu - Official Portal, BKK, SPMB & CMS API',
      version: '1.0.0',
      description:
        'Spesifikasi lengkap REST API SMK Marhas Margahayu mencakup autentikasi Argon2id + JWT HttpOnly Cookie, portal publik ber-cache 60 detik, rekrutmen BKK, Pustaka Media WebP/PDF, serta upload dokumentasi Markdown (.md).',
      contact: {
        name: 'Tim IT SMK Marhas Margahayu',
        email: 'smkmarhasmargahayu2004@gmail.com',
      },
    },
    servers: [
      {
        url: `${cleanOrigin}/api/v1`,
        description: 'Active API Server (/api/v1)',
      },
    ],
    tags: [
      {
        name: 'Health & Spec',
        description: 'Status database & spesifikasi OpenAPI 3.1',
      },
      {
        name: 'Auth & Sessions',
        description:
          'Login Argon2id, JWT Bearer, Cookie marhas_rt & sesi perangkat',
      },
      {
        name: 'Public Portal',
        description:
          'Endpoint publik untuk Next.js SSR, pencarian, analitik & pelamar BKK',
      },
      {
        name: 'Admin Dashboard',
        description: 'KPI real-time & rasio kesiapan modul sekolah',
      },
      {
        name: 'Admin Publications',
        description: 'CRUD Pengumuman, Berita Sekolah & Prestasi Siswa',
      },
      {
        name: 'Admin Programs',
        description: 'Program Keahlian (PPLG, Teknik Mesin) & Karya Siswa',
      },
      {
        name: 'Admin BKK',
        description: 'Lowongan kerja, pipeline pelamar & export CSV',
      },
      {
        name: 'Admin School Profile',
        description:
          'Guru/Bagan Organisasi, Sarana Kampus 1/2, Ekskul & Galeri',
      },
      {
        name: 'Admin Interactions',
        description: 'Kotak Masuk, Mitra Industri, Testimoni & FAQ',
      },
      {
        name: 'Admin Media Drive',
        description:
          'Upload biner aman (Magic Byte + Sharp WebP/PDF) & Pustaka Drive',
      },
      {
        name: 'Admin Docs & Markdown',
        description: 'Upload & kelola dokumentasi .md / skema OpenAPI',
      },
      {
        name: 'Admin System',
        description: 'Pengaturan sekolah, Akun Operator & Audit Log',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'JWT Access Token (20 menit) dari POST /auth/login atau /auth/refresh',
        },
        refreshCookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'marhas_rt',
          description: 'Cookie HttpOnly Refresh Token (7 hari)',
        },
      },
      schemas: {
        ApiErrorEnvelope: {
          type: 'object',
          required: [
            'success',
            'statusCode',
            'errorCode',
            'requestId',
            'message',
            'userMessage',
            'technicalMessage',
            'path',
            'timestamp',
          ],
          properties: {
            success: { type: 'boolean', const: false },
            statusCode: { type: 'integer', example: 400 },
            errorCode: {
              type: 'string',
              enum: [
                'VALIDATION_ERROR',
                'AUTH_UNAUTHORIZED',
                'AUTH_FORBIDDEN',
                'RESOURCE_NOT_FOUND',
                'RECORD_NOT_FOUND',
                'UNIQUE_CONSTRAINT',
                'FOREIGN_KEY_CONSTRAINT',
                'VALUE_TOO_LONG',
                'DATABASE_REQUEST_ERROR',
                'PAYLOAD_TOO_LARGE',
                'RATE_LIMIT_EXCEEDED',
                'INTERNAL_SERVER_ERROR',
              ],
            },
            requestId: { type: 'string', example: 'ERR-8A2F19C0' },
            message: { type: 'string' },
            userMessage: { type: 'string' },
            technicalMessage: { type: 'string' },
            errors: { type: 'array', items: { type: 'string' } },
            details: { type: 'object', additionalProperties: true },
            path: { type: 'string' },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
        AdminUser: {
          type: 'object',
          required: ['id', 'email', 'fullName', 'role'],
          properties: {
            id: { type: 'string' },
            email: { type: 'string', format: 'email' },
            fullName: { type: 'string' },
            role: {
              type: 'string',
              enum: [
                'SUPER_ADMIN',
                'HUMAS_EDITOR',
                'BKK_OFFICER',
                'SPMB_PANITIA',
              ],
            },
            avatarUrl: { type: ['string', 'null'] },
          },
        },
        LoginDto: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', maxLength: 191 },
            password: { type: 'string', minLength: 6, maxLength: 128 },
          },
        },
        ChangePasswordDto: {
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string', minLength: 6, maxLength: 128 },
            newPassword: { type: 'string', minLength: 8, maxLength: 128 },
          },
        },
        UpsertAnnouncementDto: {
          type: 'object',
          required: ['title', 'summary', 'content'],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 255 },
            summary: { type: 'string', minLength: 5 },
            content: { type: 'string', minLength: 5 },
            category: {
              type: 'string',
              enum: ['SPMB', 'AKADEMIK', 'BKK', 'PRESTASI', 'UMUM'],
            },
            priority: {
              type: 'string',
              enum: ['NORMAL', 'IMPORTANT', 'URGENT'],
            },
            isPinned: { type: 'boolean' },
            imageUrl: { type: 'string', maxLength: 500 },
            attachmentUrl: { type: 'string', maxLength: 500 },
            attachmentLabel: { type: 'string', maxLength: 150 },
            status: {
              type: 'string',
              enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
            },
            expiresAt: { type: 'string', format: 'date-time' },
          },
        },
        CreateNewsDto: {
          type: 'object',
          required: ['title', 'excerpt', 'content', 'category', 'imageUrl'],
          properties: {
            title: { type: 'string', minLength: 4, maxLength: 255 },
            excerpt: { type: 'string', minLength: 8 },
            content: { type: 'string', minLength: 15 },
            category: { type: 'string', maxLength: 80 },
            imageUrl: { type: 'string', maxLength: 500 },
            authorName: { type: 'string', maxLength: 150 },
            authorRole: { type: 'string', maxLength: 150 },
            readTime: { type: 'string', maxLength: 40 },
            isFeatured: { type: 'boolean' },
            videoUrl: {
              type: 'string',
              maxLength: 500,
              description: 'URL video unggahan (/uploads/YYYY/MM/uuid.mp4|webm)',
            },
            embedUrl: {
              type: 'string',
              maxLength: 12000,
              description:
                'URL Instagram/YouTube/TikTok atau potongan HTML blockquote Instagram',
            },
            embedId: {
              type: 'string',
              maxLength: 100,
              description: 'ID relasi MediaEmbed reusable dari Pustaka Embed',
            },
            status: {
              type: 'string',
              enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
            },
          },
        },
        CreateBkkPosterDto: {
          type: 'object',
          required: ['title', 'companyName', 'imageUrl'],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 200 },
            companyName: { type: 'string', minLength: 2, maxLength: 180 },
            category: {
              type: 'string',
              enum: ['LOWONGAN', 'MAGANG', 'CAMPUS_HIRING', 'INFO_BKK'],
            },
            imageUrl: { type: 'string', minLength: 3, maxLength: 500 },
            caption: { type: 'string', maxLength: 2000 },
            linkUrl: { type: 'string', maxLength: 500 },
            isActive: { type: 'boolean' },
            sortOrder: { type: 'integer' },
          },
        },
        CreateMediaEmbedDto: {
          type: 'object',
          required: ['title', 'sourceUrl'],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 220 },
            sourceUrl: {
              type: 'string',
              minLength: 5,
              maxLength: 12000,
              description:
                'URL Instagram Reel/Post, YouTube, TikTok, path /uploads/... video, atau HTML blockquote Instagram',
            },
            caption: { type: 'string', maxLength: 4000 },
            thumbnailUrl: { type: 'string', maxLength: 500 },
            targetPages: {
              type: 'array',
              items: {
                type: 'string',
                enum: [
                  'home',
                  'berita',
                  'pengumuman',
                  'prestasi',
                  'jurusan-pplg',
                  'jurusan-teknik-mesin',
                  'bursa-kerja',
                  'ekstrakurikuler',
                  'fasilitas',
                  'galeri',
                  'guru-staf',
                ],
              },
            },
            isActive: { type: 'boolean' },
            sortOrder: { type: 'integer' },
          },
        },
        MediaUploadPolicy: {
          type: 'object',
          required: [
            'allowVideoUpload',
            'maxVideoSizeMb',
            'maxImageSizeMb',
            'maxDocSizeMb',
            'allowExternalEmbeds',
          ],
          properties: {
            allowVideoUpload: { type: 'boolean', example: true },
            maxVideoSizeMb: { type: 'integer', minimum: 1, maximum: 50, example: 25 },
            maxImageSizeMb: { type: 'integer', minimum: 1, maximum: 20, example: 5 },
            maxDocSizeMb: { type: 'integer', minimum: 1, maximum: 25, example: 10 },
            allowExternalEmbeds: { type: 'boolean', example: true },
          },
        },
        CreateAchievementDto: {
          type: 'object',
          required: [
            'title',
            'rankTitle',
            'year',
            'competitionName',
            'organizer',
            'studentNames',
            'description',
          ],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 255 },
            rankTitle: { type: 'string', minLength: 2, maxLength: 120 },
            level: {
              type: 'string',
              enum: ['KABUPATEN', 'PROVINSI', 'NASIONAL', 'INTERNASIONAL'],
            },
            year: { type: 'integer', minimum: 2000, maximum: 2100 },
            competitionName: { type: 'string', minLength: 3, maxLength: 220 },
            organizer: { type: 'string', minLength: 2, maxLength: 200 },
            studentNames: { type: 'string', minLength: 2, maxLength: 255 },
            programId: { type: 'string' },
            category: { type: 'string', maxLength: 100 },
            description: { type: 'string', minLength: 5 },
            imageUrl: { type: 'string', maxLength: 500 },
            certificateUrl: { type: 'string', maxLength: 500 },
            isFeatured: { type: 'boolean' },
            status: {
              type: 'string',
              enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
            },
            achievedAt: { type: 'string', format: 'date-time' },
          },
        },
        CreateBkkJobDto: {
          type: 'object',
          required: [
            'title',
            'companyName',
            'location',
            'salaryRange',
            'quota',
            'deadlineLabel',
            'summary',
          ],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 220 },
            companyName: { type: 'string', minLength: 2, maxLength: 180 },
            companyLogo: { type: 'string', maxLength: 500 },
            partnerId: { type: 'string' },
            major: { type: 'string', enum: ['SEMUA', 'PPLG', 'TEKNIK_MESIN'] },
            jobType: { type: 'string', enum: ['FULL_TIME', 'MAGANG_PKL'] },
            location: { type: 'string', maxLength: 150 },
            cityTag: { type: 'string', maxLength: 80 },
            salaryRange: { type: 'string', maxLength: 150 },
            quota: { type: 'string', maxLength: 80 },
            deadlineLabel: { type: 'string', maxLength: 80 },
            summary: { type: 'string', minLength: 5 },
            skills: { type: 'array', items: { type: 'string' } },
            requirements: { type: 'array', items: { type: 'string' } },
            documents: { type: 'array', items: { type: 'string' } },
            isUrgent: { type: 'boolean' },
            status: { type: 'string', enum: ['OPEN', 'CLOSED', 'DRAFT'] },
          },
        },
        CreateBkkApplicationDto: {
          type: 'object',
          required: ['applicantName', 'whatsapp', 'major'],
          properties: {
            applicantName: { type: 'string', minLength: 2, maxLength: 160 },
            whatsapp: { type: 'string', minLength: 8, maxLength: 40 },
            email: { type: 'string', format: 'email', maxLength: 191 },
            batchClass: { type: 'string', maxLength: 80 },
            major: { type: 'string', minLength: 2, maxLength: 80 },
            portfolioUrl: { type: 'string', maxLength: 500 },
            coverNote: { type: 'string', maxLength: 2000 },
            cv: {
              type: 'string',
              format: 'binary',
              description: 'PDF CV maks 3 MB',
            },
            website: {
              type: 'string',
              description: 'Honeypot anti-bot (wajib kosong)',
            },
          },
        },
        PatchBkkApplicationDto: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['NEW', 'REVIEWING', 'INTERVIEW', 'ACCEPTED', 'REJECTED'],
            },
            adminNotes: { type: 'string' },
          },
        },
        CreateTeacherDto: {
          type: 'object',
          required: ['fullName', 'roleTitle', 'unit'],
          properties: {
            fullName: { type: 'string', minLength: 2, maxLength: 160 },
            slug: { type: 'string', maxLength: 191 },
            nipNuptk: { type: 'string', maxLength: 60 },
            roleTitle: { type: 'string', maxLength: 160 },
            unit: { type: 'string', maxLength: 120 },
            bio: { type: 'string' },
            education: { type: 'string', maxLength: 255 },
            expertise: { type: 'string', maxLength: 255 },
            experience: { type: 'string' },
            email: { type: 'string', maxLength: 160 },
            photoUrl: { type: 'string', maxLength: 500 },
            isFeatured: { type: 'boolean' },
            isLeadership: { type: 'boolean' },
            orgTier: { type: 'integer', minimum: 1, maximum: 4 },
            reportsToId: { type: 'string', maxLength: 191 },
            isActive: { type: 'boolean' },
            sortOrder: { type: 'integer' },
          },
        },
        CreatePublicInquiryDto: {
          type: 'object',
          required: ['firstName', 'email', 'message'],
          properties: {
            firstName: { type: 'string', minLength: 2, maxLength: 100 },
            lastName: { type: 'string', maxLength: 100 },
            email: { type: 'string', format: 'email', maxLength: 191 },
            phone: { type: 'string', maxLength: 50 },
            subject: { type: 'string', maxLength: 200 },
            message: { type: 'string', minLength: 8, maxLength: 3000 },
            website: { type: 'string', description: 'Honeypot anti-bot' },
          },
        },
        CreateMarkdownDocDto: {
          type: 'object',
          required: ['title', 'content'],
          properties: {
            title: { type: 'string', minLength: 2, maxLength: 220 },
            tab: {
              type: 'string',
              enum: ['guide', 'api', 'tech'],
              default: 'api',
            },
            groupName: { type: 'string', maxLength: 100 },
            summary: { type: 'string', maxLength: 400 },
            content: { type: 'string', minLength: 5 },
            openapiSpec: { type: 'object', additionalProperties: true },
          },
        },
        ApiDocDocument: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            title: { type: 'string' },
            tab: { type: 'string', enum: ['guide', 'api', 'tech'] },
            groupName: { type: 'string' },
            summary: { type: ['string', 'null'] },
            content: { type: 'string' },
            openapiSpec: { type: ['object', 'null'] },
            originalName: { type: 'string' },
            mimeType: { type: 'string' },
            sizeBytes: { type: 'integer' },
            fileUrl: { type: ['string', 'null'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        MediaAsset: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            filename: { type: 'string' },
            originalName: { type: 'string' },
            mimeType: { type: 'string' },
            sizeBytes: { type: 'integer' },
            width: { type: ['integer', 'null'] },
            height: { type: ['integer', 'null'] },
            url: { type: 'string' },
            folder: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Extracurricular: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            title: { type: 'string' },
            category: { type: 'string' },
            schedule: { type: 'string' },
            coachName: { type: ['string', 'null'] },
            description: { type: 'string' },
            achievementsNote: { type: ['string', 'null'] },
            imageUrl: { type: 'string' },
            objectives: { type: 'array', items: { type: 'string' } },
            activities: { type: 'array', items: { type: 'string' } },
            gallery_images: { type: 'array', items: { type: 'string' } },
            isActive: { type: 'boolean' },
            sortOrder: { type: 'integer' },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['Health & Spec'],
          summary: 'Cek kesehatan server API & koneksi MySQL (SELECT 1)',
          responses: { '200': { description: 'Healthy status' } },
        },
      },
      '/docs/openapi.json': {
        get: {
          tags: ['Health & Spec'],
          summary: 'Unduh spesifikasi lengkap OpenAPI 3.1.0 JSON',
          responses: { '200': { description: 'OpenAPI 3.1.0 JSON document' } },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth & Sessions'],
          summary: 'Login operator (rate limit 8 req/60s, lockout 5x/15m)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LoginDto' },
              },
            },
          },
          responses: {
            '200': { description: 'Access token + Set-Cookie marhas_rt' },
            '401': {
              description: 'Kredensial salah atau akun terkunci',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiErrorEnvelope' },
                },
              },
            },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Auth & Sessions'],
          summary: 'Rotasi refresh token via cookie HttpOnly marhas_rt',
          security: [{ refreshCookieAuth: [] }],
          responses: {
            '200': { description: 'New access token & rotated cookie' },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Auth & Sessions'],
          summary: 'Cabut sesi aktif & hapus cookie marhas_rt',
          responses: { '200': { description: 'Logged out' } },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Auth & Sessions'],
          summary: 'Profil operator yang sedang login',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'AdminUser profile' } },
        },
      },
      '/auth/password': {
        patch: {
          tags: ['Auth & Sessions'],
          summary: 'Ganti kata sandi akun aktif',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChangePasswordDto' },
              },
            },
          },
          responses: { '200': { description: 'Password updated' } },
        },
      },
      '/auth/sessions': {
        get: {
          tags: ['Auth & Sessions'],
          summary: 'Daftar perangkat yang masih memiliki sesi aktif',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Active sessions list' } },
        },
      },
      '/public/home': {
        get: {
          tags: ['Public Portal'],
          summary: 'Agregat lengkap halaman beranda (cache 60 detik)',
          responses: { '200': { description: 'Aggregated home data' } },
        },
      },
      '/public/search': {
        get: {
          tags: ['Public Portal'],
          summary: 'Pencarian global lintas modul',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: { '200': { description: 'Search results' } },
        },
      },
      '/public/bkk-posters': {
        get: {
          tags: ['Public Portal'],
          summary:
            'Daftar poster lowongan kerja BKK aktif (maks 10 poster) untuk etalase atas /bursa-kerja',
          responses: { '200': { description: 'Active BKK posters list' } },
        },
      },
      '/public/embeds': {
        get: {
          tags: ['Public Portal'],
          summary:
            'Daftar embed media reusable (Instagram Reels, YouTube, TikTok, Video Upload) berdasarkan target halaman',
          parameters: [
            {
              name: 'page',
              in: 'query',
              required: false,
              schema: { type: 'string', example: 'berita' },
            },
          ],
          responses: { '200': { description: 'Active reusable media embeds list' } },
        },
      },
      '/public/bkk-jobs/{slugOrId}/apply': {
        post: {
          tags: ['Public Portal'],
          summary: 'Kirim lamaran kerja BKK dengan CV PDF (maks 3 MB)',
          parameters: [
            {
              name: 'slugOrId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  $ref: '#/components/schemas/CreateBkkApplicationDto',
                },
              },
            },
          },
          responses: { '201': { description: 'Tracking code generated' } },
        },
      },
      '/public/inquiries': {
        post: {
          tags: ['Public Portal'],
          summary: 'Kirim pesan kotak masuk dari halaman /kontak',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreatePublicInquiryDto' },
              },
            },
          },
          responses: { '201': { description: 'Inquiry recorded' } },
        },
      },
      '/public/extracurriculars': {
        get: {
          tags: ['Public Portal'],
          summary: 'Daftar seluruh ekstrakurikuler aktif',
          responses: { '200': { description: 'Extracurricular list' } },
        },
      },
      '/public/extracurriculars/{slug}': {
        get: {
          tags: ['Public Portal'],
          summary:
            'Rincian lengkap satu ekstrakurikuler berdasarkan slug atau ID',
          parameters: [
            {
              name: 'slug',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Extracurricular detail',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Extracurricular' },
                },
              },
            },
            '404': { description: 'Data ekstrakurikuler tidak ditemukan' },
          },
        },
      },
      '/admin/dashboard/stats': {
        get: {
          tags: ['Admin Dashboard'],
          summary: 'KPI real-time, 4 segmen kesiapan modul & analitik harian',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'DashboardStats payload' } },
        },
      },
      '/admin/announcements': {
        get: {
          tags: ['Admin Publications'],
          summary: 'Daftar pengumuman admin',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Announcements list' } },
        },
        post: {
          tags: ['Admin Publications'],
          summary: 'Buat pengumuman baru',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/UpsertAnnouncementDto' },
              },
            },
          },
          responses: { '201': { description: 'Announcement created' } },
        },
      },
      '/admin/news': {
        get: {
          tags: ['Admin Publications'],
          summary: 'Daftar berita sekolah',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'News list' } },
        },
        post: {
          tags: ['Admin Publications'],
          summary: 'Terbitkan artikel berita baru',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateNewsDto' },
              },
            },
          },
          responses: { '201': { description: 'News article created' } },
        },
      },
      '/admin/achievements': {
        get: {
          tags: ['Admin Publications'],
          summary: 'Daftar prestasi siswa',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Achievements list' } },
        },
        post: {
          tags: ['Admin Publications'],
          summary: 'Tambah prestasi siswa baru',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateAchievementDto' },
              },
            },
          },
          responses: { '201': { description: 'Achievement created' } },
        },
      },
      '/admin/bkk-jobs': {
        get: {
          tags: ['Admin BKK'],
          summary: 'Daftar lowongan kerja BKK',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'BKK jobs list' } },
        },
        post: {
          tags: ['Admin BKK'],
          summary: 'Buat lowongan kerja BKK baru',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateBkkJobDto' },
              },
            },
          },
          responses: { '201': { description: 'BKK job created' } },
        },
      },
      '/admin/bkk-applications/{id}': {
        patch: {
          tags: ['Admin BKK'],
          summary: 'Ubah status seleksi pelamar atau catatan wawancara',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PatchBkkApplicationDto' },
              },
            },
          },
          responses: { '200': { description: 'Application updated' } },
        },
      },
      '/admin/teachers': {
        get: {
          tags: ['Admin School Profile'],
          summary: 'Daftar guru & struktur organisasi',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Teachers list' } },
        },
        post: {
          tags: ['Admin School Profile'],
          summary: 'Tambah guru/staf baru beserta posisi orgTier & reportsToId',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateTeacherDto' },
              },
            },
          },
          responses: { '201': { description: 'Teacher created' } },
        },
      },
      '/admin/bkk-posters': {
        get: {
          tags: ['Admin BKK'],
          summary: 'Daftar seluruh poster lowongan BKK (4-10 etalase aktif)',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'BKK posters list' } },
        },
        post: {
          tags: ['Admin BKK'],
          summary:
            'Tambah poster lowongan BKK baru (dibatasi maksimal 10 poster aktif)',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateBkkPosterDto' },
              },
            },
          },
          responses: { '201': { description: 'BKK poster created' } },
        },
      },
      '/admin/bkk-posters/{id}': {
        patch: {
          tags: ['Admin BKK'],
          summary: 'Perbarui poster lowongan BKK atau status aktif/urutan',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'BKK poster updated' } },
        },
        delete: {
          tags: ['Admin BKK'],
          summary: 'Hapus poster lowongan BKK',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'BKK poster deleted' } },
        },
      },
      '/admin/embeds': {
        get: {
          tags: ['Admin Media Drive'],
          summary:
            'Daftar Pustaka Embed reusable (Instagram/YouTube/TikTok/Video) beserta jumlah pemakaian artikel',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: 'Reusable embeds list' } },
        },
        post: {
          tags: ['Admin Media Drive'],
          summary:
            'Simpan embed baru ke Pustaka Embed (mendukung tempel URL langsung atau kode HTML blockquote Instagram)',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateMediaEmbedDto' },
              },
            },
          },
          responses: { '201': { description: 'Reusable embed created' } },
        },
      },
      '/admin/embeds/{id}': {
        patch: {
          tags: ['Admin Media Drive'],
          summary: 'Perbarui caption, halaman target, atau status aktif embed reusable',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Reusable embed updated' } },
        },
        delete: {
          tags: ['Admin Media Drive'],
          summary: 'Hapus item dari Pustaka Embed reusable',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Reusable embed deleted' } },
        },
      },
      '/admin/media/policy': {
        get: {
          tags: ['Admin Media Drive'],
          summary:
            'Baca kebijakan pengaman unggahan media (toggle video, batas MB video/gambar/PDF, toggle embed eksternal)',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'Active media upload policy',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/MediaUploadPolicy' },
                },
              },
            },
          },
        },
      },
      '/admin/media/upload': {
        post: {
          tags: ['Admin Media Drive'],
          summary:
            'Unggah gambar (auto-WebP <=1920px), PDF, atau video MP4/WebM (mengikuti kebijakan pengaman Pengaturan)',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['file'],
                  properties: {
                    file: { type: 'string', format: 'binary' },
                    folder: { type: 'string', example: 'news' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'MediaAsset uploaded' } },
        },
      },
      '/admin/media/library': {
        get: {
          tags: ['Admin Media Drive'],
          summary: 'Query paginasi & filter Pustaka Media Drive (termasuk video)',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'folder', in: 'query', schema: { type: 'string' } },
            {
              name: 'type',
              in: 'query',
              schema: { type: 'string', enum: ['all', 'image', 'pdf', 'video'] },
            },
            { name: 'skip', in: 'query', schema: { type: 'integer' } },
            { name: 'take', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Paginated media library' } },
        },
      },
      '/admin/docs': {
        get: {
          tags: ['Admin Docs & Markdown'],
          summary:
            'Daftar seluruh dokumentasi .md & skema OpenAPI yang diunggah',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'tab',
              in: 'query',
              schema: { type: 'string', enum: ['guide', 'api', 'tech'] },
            },
            { name: 'q', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'List of ApiDocDocument' } },
        },
      },
      '/admin/docs/upload': {
        post: {
          tags: ['Admin Docs & Markdown'],
          summary:
            'Unggah berkas dokumentasi .md / .markdown / .json / .yaml (maks 5 MB)',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['file'],
                  properties: {
                    file: {
                      type: 'string',
                      format: 'binary',
                      description:
                        'Berkas .md, .markdown, .txt, .json, atau .yaml',
                    },
                    title: { type: 'string' },
                    tab: { type: 'string', enum: ['guide', 'api', 'tech'] },
                    groupName: { type: 'string' },
                    summary: { type: 'string' },
                    openapiSpec: {
                      type: 'string',
                      description: 'String JSON skema OpenAPI opsional',
                    },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'ApiDocDocument stored' } },
        },
      },
      '/docs': {
        get: {
          tags: ['Public'],
          summary:
            'Halaman Interaktif Swagger UI OpenAPI 3.1 (tujuan redirect dari root /)',
          responses: {
            '200': { description: 'Interactive Swagger UI HTML' },
          },
        },
      },
      '/admin/docs/markdown': {
        post: {
          tags: ['Admin Docs & Markdown'],
          summary:
            'Simpan dokumentasi Markdown & skema OpenAPI langsung via JSON',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateMarkdownDocDto' },
              },
            },
          },
          responses: { '201': { description: 'ApiDocDocument created' } },
        },
      },
      '/admin/docs/{id}': {
        patch: {
          tags: ['Admin Docs & Markdown'],
          summary: 'Perbarui dokumen Markdown / skema OpenAPI',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: { '200': { description: 'Document updated' } },
        },
        delete: {
          tags: ['Admin Docs & Markdown'],
          summary: 'Hapus dokumen .md dari database & disk',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: { '200': { description: 'Document deleted' } },
        },
      },
    },
  };
}
