import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AchievementLevel,
  AnnouncementCategory,
  EmbedPlatform,
  JobMajor,
  JobStatus,
  JobType,
  Prisma,
  PublishStatus,
} from '@prisma/client';
import { randomBytes, randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { AppCacheService } from '../../common/services/cache.service';
import { sanitizePlainText } from '../../common/utils/sanitize.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateBkkApplicationDto,
  CreatePublicInquiryDto,
} from './dto/public.dto';

@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: AppCacheService,
    private readonly configService: ConfigService,
  ) {}

  async recordAnalyticsHit(
    metricKey: 'page_views' | 'news_reads' | 'bkk_views' | 'spmb_clicks',
  ) {
    const eventDate = new Date().toISOString().slice(0, 10);
    await this.prisma.analyticsEventDaily
      .upsert({
        where: { eventDate_metricKey: { eventDate, metricKey } },
        update: { count: { increment: 1 } },
        create: { eventDate, metricKey, count: 1 },
      })
      .catch(() => undefined);
    return { recorded: true };
  }

  async getHomeData() {
    return this.cache.getOrSet('public:home', 60_000, async () => {
      const now = new Date();
      const [
        settingsRows,
        pinnedAnnouncements,
        featuredAchievements,
        latestNews,
        facilities,
        partners,
        testimonials,
        faqs,
        programs,
      ] = await Promise.all([
        this.prisma.schoolSetting.findMany(),
        this.prisma.announcement.findMany({
          where: {
            status: PublishStatus.PUBLISHED,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
          take: 4,
        }),
        this.prisma.achievement.findMany({
          where: { status: PublishStatus.PUBLISHED },
          include: {
            program: { select: { slug: true, shortName: true, code: true } },
          },
          orderBy: [
            { isFeatured: 'desc' },
            { year: 'desc' },
            { createdAt: 'desc' },
          ],
          take: 6,
        }),
        this.prisma.newsArticle.findMany({
          where: { status: PublishStatus.PUBLISHED },
          orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }],
          take: 4,
        }),
        this.prisma.facility.findMany({
          where: { isActive: true, showOnHome: true },
          orderBy: { sortOrder: 'asc' },
          take: 8,
        }),
        this.prisma.industryPartner.findMany({
          where: { isFeatured: true },
          orderBy: { sortOrder: 'asc' },
        }),
        this.prisma.testimonial.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        }),
        this.prisma.faq.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        }),
        this.prisma.program.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        }),
      ]);

      const settings: Record<string, unknown> = {};
      for (const row of settingsRows) {
        settings[row.key] = row.value;
      }

      return {
        settings,
        pinnedAnnouncements,
        featuredAchievements,
        latestNews,
        facilities,
        partners,
        testimonials,
        faqs,
        programs,
      };
    });
  }

  async getSettings() {
    return this.cache.getOrSet('public:settings', 60_000, async () => {
      const rows = await this.prisma.schoolSetting.findMany();
      const map: Record<string, unknown> = {};
      for (const row of rows) {
        map[row.key] = row.value;
      }
      return map;
    });
  }

  async getSitemapData() {
    return this.cache.getOrSet('public:sitemap', 60_000, async () => {
      const now = new Date();
      const [news, announcements, achievements, jobs, extracurriculars] =
        await Promise.all([
          this.prisma.newsArticle.findMany({
            where: { status: PublishStatus.PUBLISHED },
            select: { slug: true, updatedAt: true },
            orderBy: { publishedAt: 'desc' },
          }),
          this.prisma.announcement.findMany({
            where: {
              status: PublishStatus.PUBLISHED,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { slug: true, updatedAt: true },
            orderBy: { publishedAt: 'desc' },
          }),
          this.prisma.achievement.findMany({
            where: { status: PublishStatus.PUBLISHED },
            select: { slug: true, updatedAt: true },
            orderBy: { year: 'desc' },
          }),
          this.prisma.bkkJob.findMany({
            where: {
              status: JobStatus.OPEN,
              OR: [{ deadline: null }, { deadline: { gte: now } }],
            },
            select: { slug: true, updatedAt: true },
            orderBy: { createdAt: 'desc' },
          }),
          this.prisma.extracurricular.findMany({
            where: { isActive: true },
            select: { slug: true, updatedAt: true },
            orderBy: { sortOrder: 'asc' },
          }),
        ]);

      return { news, announcements, achievements, jobs, extracurriculars };
    });
  }

  async globalSearch(rawQuery?: string) {
    const q = (rawQuery || '').trim();
    if (q.length < 2) {
      return {
        news: [],
        announcements: [],
        jobs: [],
        achievements: [],
        facilities: [],
      };
    }

    const now = new Date();
    const [news, announcements, jobs, achievements, facilities] =
      await Promise.all([
        this.prisma.newsArticle.findMany({
          where: {
            status: PublishStatus.PUBLISHED,
            OR: [
              { title: { contains: q } },
              { excerpt: { contains: q } },
              { category: { contains: q } },
            ],
          },
          select: {
            slug: true,
            title: true,
            category: true,
            publishedAt: true,
          },
          take: 5,
          orderBy: { publishedAt: 'desc' },
        }),
        this.prisma.announcement.findMany({
          where: {
            status: PublishStatus.PUBLISHED,
            AND: [
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              {
                OR: [{ title: { contains: q } }, { summary: { contains: q } }],
              },
            ],
          },
          select: {
            slug: true,
            title: true,
            category: true,
            priority: true,
          },
          take: 4,
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
        }),
        this.prisma.bkkJob.findMany({
          where: {
            status: JobStatus.OPEN,
            AND: [
              { OR: [{ deadline: null }, { deadline: { gte: now } }] },
              {
                OR: [
                  { title: { contains: q } },
                  { companyName: { contains: q } },
                  { location: { contains: q } },
                ],
              },
            ],
          },
          select: {
            slug: true,
            title: true,
            companyName: true,
            location: true,
          },
          take: 5,
          orderBy: [{ isUrgent: 'desc' }, { createdAt: 'desc' }],
        }),
        this.prisma.achievement.findMany({
          where: {
            status: PublishStatus.PUBLISHED,
            OR: [
              { title: { contains: q } },
              { studentNames: { contains: q } },
              { competitionName: { contains: q } },
              { rankTitle: { contains: q } },
            ],
          },
          select: {
            slug: true,
            title: true,
            rankTitle: true,
            level: true,
            year: true,
          },
          take: 4,
          orderBy: { year: 'desc' },
        }),
        this.prisma.facility.findMany({
          where: {
            isActive: true,
            OR: [
              { title: { contains: q } },
              { category: { contains: q } },
              { description: { contains: q } },
            ],
          },
          select: {
            slug: true,
            title: true,
            category: true,
          },
          take: 4,
          orderBy: { sortOrder: 'asc' },
        }),
      ]);

    return { news, announcements, jobs, achievements, facilities };
  }

  async getAnnouncements(category?: string, search?: string) {
    const cacheKey = `public:announcements:${category || 'all'}:${search || ''}`;
    return this.cache.getOrSet(cacheKey, 45_000, async () => {
      const now = new Date();
      const andClauses: Prisma.AnnouncementWhereInput[] = [
        { status: PublishStatus.PUBLISHED },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ];

      if (
        category &&
        Object.values(AnnouncementCategory).includes(
          category as AnnouncementCategory,
        )
      ) {
        andClauses.push({ category: category as AnnouncementCategory });
      }
      if (search?.trim()) {
        const q = search.trim();
        andClauses.push({
          OR: [
            { title: { contains: q } },
            { summary: { contains: q } },
            { content: { contains: q } },
          ],
        });
      }
      return this.prisma.announcement.findMany({
        where: { AND: andClauses },
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      });
    });
  }

  async getAnnouncementBySlug(slug: string) {
    const now = new Date();
    const item = await this.prisma.announcement.findFirst({
      where: {
        slug,
        status: PublishStatus.PUBLISHED,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });
    if (!item) {
      throw new NotFoundException(
        'Pengumuman tidak ditemukan atau telah berakhir.',
      );
    }
    void this.recordAnalyticsHit('page_views');
    return item;
  }

  async getAchievements(params: {
    level?: string;
    year?: string;
    programSlug?: string;
    q?: string;
  }) {
    const cacheKey = `public:achievements:${params.level || ''}:${params.year || ''}:${params.programSlug || ''}:${params.q || ''}`;
    return this.cache.getOrSet(cacheKey, 45_000, async () => {
      const where: Prisma.AchievementWhereInput = {
        status: PublishStatus.PUBLISHED,
      };
      if (
        params.level &&
        Object.values(AchievementLevel).includes(
          params.level as AchievementLevel,
        )
      ) {
        where.level = params.level as AchievementLevel;
      }
      if (params.year && !Number.isNaN(Number(params.year))) {
        where.year = Number(params.year);
      }
      if (params.programSlug) {
        where.program = { slug: params.programSlug };
      }
      if (params.q?.trim()) {
        const q = params.q.trim();
        where.OR = [
          { title: { contains: q } },
          { competitionName: { contains: q } },
          { studentNames: { contains: q } },
          { rankTitle: { contains: q } },
        ];
      }
      return this.prisma.achievement.findMany({
        where,
        include: {
          program: {
            select: {
              id: true,
              slug: true,
              name: true,
              shortName: true,
              code: true,
            },
          },
        },
        orderBy: [
          { isFeatured: 'desc' },
          { year: 'desc' },
          { createdAt: 'desc' },
        ],
      });
    });
  }

  async getAchievementBySlug(slug: string) {
    const item = await this.prisma.achievement.findFirst({
      where: { slug, status: PublishStatus.PUBLISHED },
      include: {
        program: {
          select: {
            id: true,
            slug: true,
            name: true,
            shortName: true,
            code: true,
          },
        },
      },
    });
    if (!item) {
      throw new NotFoundException('Data prestasi tidak ditemukan.');
    }
    void this.recordAnalyticsHit('page_views');
    return item;
  }

  async getNews(category?: string, sort?: string, q?: string) {
    const cacheKey = `public:news:${category || ''}:${sort || ''}:${q || ''}`;
    return this.cache.getOrSet(cacheKey, 30_000, async () => {
      const where: Prisma.NewsArticleWhereInput = {
        status: PublishStatus.PUBLISHED,
      };
      if (category && category !== 'Semua') {
        where.category = category;
      }
      if (q?.trim()) {
        const term = q.trim();
        where.OR = [
          { title: { contains: term } },
          { excerpt: { contains: term } },
          { authorName: { contains: term } },
        ];
      }

      let orderBy: Prisma.NewsArticleOrderByWithRelationInput = {
        publishedAt: 'desc',
      };
      if (sort === 'oldest') orderBy = { publishedAt: 'asc' };
      if (sort === 'popular') orderBy = { viewsCount: 'desc' };

      const allowExternal = await this.isExternalEmbedAllowed();
      const rows = await this.prisma.newsArticle.findMany({
        where,
        include: {
          mediaEmbed: {
            select: {
              id: true,
              title: true,
              platform: true,
              sourceUrl: true,
              caption: true,
              thumbnailUrl: true,
              isActive: true,
            },
          },
        },
        orderBy,
      });

      return rows.map((article) => ({
        ...article,
        embedUrl:
          allowExternal || article.embedUrl?.startsWith('/uploads/')
            ? article.embedUrl
            : null,
        mediaEmbed:
          article.mediaEmbed &&
          article.mediaEmbed.isActive &&
          (allowExternal ||
            article.mediaEmbed.platform === EmbedPlatform.VIDEO_UPLOAD)
            ? article.mediaEmbed
            : null,
      }));
    });
  }

  private async isExternalEmbedAllowed(): Promise<boolean> {
    const row = await this.prisma.schoolSetting.findUnique({
      where: { key: 'media_upload_policy' },
      select: { value: true },
    });
    if (!row || typeof row.value !== 'object' || row.value === null) {
      return true;
    }
    const raw = row.value as Record<string, unknown>;
    return typeof raw.allowExternalEmbeds === 'boolean'
      ? raw.allowExternalEmbeds
      : true;
  }

  async getNewsBySlug(slug: string) {
    const article = await this.prisma.newsArticle.findFirst({
      where: { slug, status: PublishStatus.PUBLISHED },
      include: {
        mediaEmbed: {
          select: {
            id: true,
            title: true,
            platform: true,
            sourceUrl: true,
            caption: true,
            thumbnailUrl: true,
            isActive: true,
          },
        },
      },
    });
    if (!article) {
      throw new NotFoundException('Artikel berita tidak ditemukan.');
    }

    const allowExternal = await this.isExternalEmbedAllowed();

    // Increment view counter & daily analytics in background
    void this.prisma.newsArticle
      .update({
        where: { id: article.id },
        data: { viewsCount: { increment: 1 } },
      })
      .catch(() => undefined);
    void this.recordAnalyticsHit('news_reads');

    const safeEmbedUrl =
      allowExternal || article.embedUrl?.startsWith('/uploads/')
        ? article.embedUrl
        : null;
    const safeMediaEmbed =
      article.mediaEmbed &&
      article.mediaEmbed.isActive &&
      (allowExternal ||
        article.mediaEmbed.platform === EmbedPlatform.VIDEO_UPLOAD)
        ? article.mediaEmbed
        : null;

    return {
      ...article,
      embedUrl: safeEmbedUrl,
      mediaEmbed: safeMediaEmbed,
    };
  }

  async getBkkPosters() {
    return this.cache.getOrSet('public:bkk-posters', 60_000, async () =>
      this.prisma.bkkPoster.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        take: 10,
      }),
    );
  }

  async getMediaEmbeds(page?: string) {
    const pageKey = (page || '').trim().toLowerCase();
    const cacheKey = `public:embeds:${pageKey || 'all'}`;
    return this.cache.getOrSet(cacheKey, 60_000, async () => {
      const allowExternal = await this.isExternalEmbedAllowed();
      const rows = await this.prisma.mediaEmbed.findMany({
        where: {
          isActive: true,
          ...(!allowExternal ? { platform: EmbedPlatform.VIDEO_UPLOAD } : {}),
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      });

      if (!pageKey) {
        return rows;
      }

      return rows.filter((item) => {
        const targets = Array.isArray(item.targetPages)
          ? item.targetPages.map((entry) => String(entry).toLowerCase())
          : [];
        return targets.includes(pageKey);
      });
    });
  }

  async getPrograms() {
    return this.cache.getOrSet('public:programs', 60_000, async () =>
      this.prisma.program.findMany({
        where: { isActive: true },
        include: {
          projects: { orderBy: { sortOrder: 'asc' } },
          achievements: {
            where: { status: PublishStatus.PUBLISHED },
            orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
          },
        },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async getProgramBySlug(slug: string) {
    return this.cache.getOrSet(`public:program:${slug}`, 60_000, async () => {
      const program = await this.prisma.program.findUnique({
        where: { slug },
        include: {
          projects: { orderBy: { sortOrder: 'asc' } },
          achievements: {
            where: { status: PublishStatus.PUBLISHED },
            orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
          },
        },
      });
      if (!program) {
        throw new NotFoundException('Program keahlian tidak ditemukan.');
      }
      return program;
    });
  }

  async getBkkJobs(params: {
    major?: string;
    jobType?: string;
    cityTag?: string;
    q?: string;
  }) {
    const cacheKey = `public:bkk:${params.major || ''}:${params.jobType || ''}:${params.cityTag || ''}:${params.q || ''}`;
    return this.cache.getOrSet(cacheKey, 30_000, async () => {
      const now = new Date();
      const andClauses: Prisma.BkkJobWhereInput[] = [
        { status: JobStatus.OPEN },
        { OR: [{ deadline: null }, { deadline: { gte: now } }] },
      ];

      if (
        params.major &&
        Object.values(JobMajor).includes(params.major as JobMajor)
      ) {
        andClauses.push({ major: params.major as JobMajor });
      }
      if (
        params.jobType &&
        Object.values(JobType).includes(params.jobType as JobType)
      ) {
        andClauses.push({ jobType: params.jobType as JobType });
      }
      if (params.cityTag && params.cityTag !== 'Semua Lokasi') {
        andClauses.push({ cityTag: params.cityTag });
      }
      if (params.q?.trim()) {
        const q = params.q.trim();
        andClauses.push({
          OR: [
            { title: { contains: q } },
            { companyName: { contains: q } },
            { summary: { contains: q } },
          ],
        });
      }

      return this.prisma.bkkJob.findMany({
        where: { AND: andClauses },
        include: {
          _count: { select: { applications: true } },
        },
        orderBy: [{ isUrgent: 'desc' }, { createdAt: 'desc' }],
      });
    });
  }

  async getBkkJobBySlug(slug: string) {
    const job = await this.prisma.bkkJob.findFirst({
      where: { slug, status: JobStatus.OPEN },
      include: {
        partner: true,
        _count: { select: { applications: true } },
      },
    });
    if (!job) {
      throw new NotFoundException(
        'Lowongan kerja tidak ditemukan atau telah ditutup.',
      );
    }
    void this.recordAnalyticsHit('bkk_views');
    return job;
  }

  private async saveApplicantCvPdf(
    cvFile: Express.Multer.File,
  ): Promise<string> {
    if (
      !cvFile.buffer ||
      cvFile.buffer.length < 8 ||
      cvFile.buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new BadRequestException(
        'Berkas CV wajib berformat dokumen PDF asli (maksimal 3 MB).',
      );
    }
    if (cvFile.size > 3 * 1024 * 1024) {
      throw new BadRequestException(
        'Ukuran berkas CV PDF melebihi batas 3 MB.',
      );
    }

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const uploadRoot = resolve(
      process.cwd(),
      this.configService.get<string>('UPLOAD_DIR') || './storage/uploads',
    );
    const targetDir = join(uploadRoot, 'cv', year, month);
    await fs.mkdir(targetDir, { recursive: true });

    const filename = `${randomUUID()}.pdf`;
    await fs.writeFile(join(targetDir, filename), cvFile.buffer);
    return `/uploads/cv/${year}/${month}/${filename}`;
  }

  private async generateTrackingCode(): Promise<string> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = `MRH-BKK-${randomBytes(3).toString('hex').toUpperCase()}`;
      const existing = await this.prisma.bkkApplication.findUnique({
        where: { trackingCode: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }
    return `MRH-BKK-${Date.now().toString(36).toUpperCase()}`;
  }

  async applyBkkJob(
    slugOrId: string,
    dto: CreateBkkApplicationDto,
    cvFile?: Express.Multer.File,
  ) {
    if (dto.website && dto.website.trim().length > 0) {
      return { submitted: true };
    }

    const now = new Date();
    const job = await this.prisma.bkkJob.findFirst({
      where: {
        OR: [{ id: slugOrId }, { slug: slugOrId }],
        status: JobStatus.OPEN,
      },
    });
    if (!job || (job.deadline && job.deadline < now)) {
      throw new BadRequestException(
        'Lowongan kerja tidak ditemukan atau sudah melewati batas pendaftaran.',
      );
    }

    const digitsOnly = dto.whatsapp.replace(/[^0-9]/g, '');
    const tailDigits = digitsOnly.slice(-8);
    if (tailDigits.length >= 7) {
      const existingApps = await this.prisma.bkkApplication.findMany({
        where: { jobId: job.id },
        select: { id: true, whatsapp: true, trackingCode: true },
      });
      const dup = existingApps.find((row) =>
        row.whatsapp.replace(/[^0-9]/g, '').endsWith(tailDigits),
      );
      if (dup) {
        throw new BadRequestException(
          `Nomor WhatsApp ini sudah terdaftar pada lowongan tersebut${dup.trackingCode ? ` (Kode Lamaran: ${dup.trackingCode})` : ''}.`,
        );
      }
    }

    let cvUrl: string | null = null;
    if (cvFile && cvFile.buffer && cvFile.size > 0) {
      cvUrl = await this.saveApplicantCvPdf(cvFile);
    }

    const trackingCode = await this.generateTrackingCode();

    const created = await this.prisma.bkkApplication.create({
      data: {
        trackingCode,
        jobId: job.id,
        applicantName: sanitizePlainText(dto.applicantName),
        whatsapp: sanitizePlainText(dto.whatsapp),
        email: dto.email ? sanitizePlainText(dto.email.toLowerCase()) : null,
        batchClass: dto.batchClass ? sanitizePlainText(dto.batchClass) : null,
        major: sanitizePlainText(dto.major),
        cvUrl,
        portfolioUrl: dto.portfolioUrl
          ? sanitizePlainText(dto.portfolioUrl)
          : null,
        coverNote: dto.coverNote ? sanitizePlainText(dto.coverNote) : null,
      },
    });

    this.cache.invalidatePrefix('admin:');

    return {
      submitted: true,
      applicationId: created.id,
      trackingCode,
      jobTitle: job.title,
      companyName: job.companyName,
    };
  }

  async trackBkkApplication(rawCode?: string, rawWhatsapp?: string) {
    const code = (rawCode || '').trim().toUpperCase();
    const waDigits = (rawWhatsapp || '').replace(/[^0-9]/g, '');

    if (!code || waDigits.length < 6) {
      throw new BadRequestException(
        'Masukkan Kode Lamaran (contoh: MRH-BKK-270101) beserta minimal 6 digit terakhir nomor WhatsApp Anda.',
      );
    }

    const application = await this.prisma.bkkApplication.findUnique({
      where: { trackingCode: code },
      include: {
        job: {
          select: {
            slug: true,
            title: true,
            companyName: true,
            location: true,
            jobType: true,
          },
        },
      },
    });

    const storedDigits = application?.whatsapp.replace(/[^0-9]/g, '') || '';
    const tailCheck = waDigits.slice(-6);

    if (!application || !storedDigits.endsWith(tailCheck)) {
      throw new NotFoundException(
        'Data lamaran tidak ditemukan. Pastikan Kode Lamaran dan nomor WhatsApp sesuai.',
      );
    }

    return {
      trackingCode: application.trackingCode,
      applicantName: application.applicantName,
      major: application.major,
      batchClass: application.batchClass,
      status: application.status,
      adminNotes: application.adminNotes,
      hasCv: Boolean(application.cvUrl),
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
      job: application.job,
    };
  }

  async getTeachers() {
    return this.cache.getOrSet('public:teachers', 60_000, async () =>
      this.prisma.teacherStaff.findMany({
        where: { isActive: true },
        include: {
          reportsTo: {
            select: { id: true, slug: true, fullName: true, roleTitle: true },
          },
          subordinates: {
            where: { isActive: true },
            orderBy: [{ orgTier: 'asc' }, { sortOrder: 'asc' }],
            select: {
              id: true,
              slug: true,
              fullName: true,
              roleTitle: true,
              unit: true,
              orgTier: true,
            },
          },
        },
        orderBy: [
          { isFeatured: 'desc' },
          { orgTier: 'asc' },
          { sortOrder: 'asc' },
        ],
      }),
    );
  }

  async getTeacherBySlug(slugOrId: string) {
    return this.cache.getOrSet(
      `public:teachers:detail:${slugOrId}`,
      60_000,
      async () => {
        const teacher = await this.prisma.teacherStaff.findFirst({
          where: {
            isActive: true,
            OR: [{ slug: slugOrId }, { id: slugOrId }],
          },
          include: {
            reportsTo: {
              select: {
                id: true,
                slug: true,
                fullName: true,
                roleTitle: true,
                unit: true,
                photoUrl: true,
              },
            },
            subordinates: {
              where: { isActive: true },
              orderBy: [{ orgTier: 'asc' }, { sortOrder: 'asc' }],
              select: {
                id: true,
                slug: true,
                fullName: true,
                roleTitle: true,
                unit: true,
                orgTier: true,
                photoUrl: true,
              },
            },
          },
        });
        if (!teacher) {
          throw new NotFoundException('Profil guru atau staf tidak ditemukan.');
        }
        return teacher;
      },
    );
  }

  async getFacilities(category?: string) {
    return this.cache.getOrSet(
      `public:facilities:${category || 'all'}`,
      60_000,
      async () =>
        this.prisma.facility.findMany({
          where: {
            isActive: true,
            ...(category && category !== 'Semua' ? { category } : {}),
          },
          orderBy: { sortOrder: 'asc' },
        }),
    );
  }

  async getExtracurriculars() {
    return this.cache.getOrSet('public:extracurriculars', 60_000, async () =>
      this.prisma.extracurricular.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async getExtracurricularBySlug(slugOrId: string) {
    return this.cache.getOrSet(
      `public:extracurriculars:detail:${slugOrId}`,
      60_000,
      async () => {
        const item = await this.prisma.extracurricular.findFirst({
          where: {
            isActive: true,
            OR: [{ slug: slugOrId }, { id: slugOrId }],
          },
        });
        if (!item) {
          throw new NotFoundException('Data ekstrakurikuler tidak ditemukan.');
        }
        return item;
      },
    );
  }

  async getGalleries(category?: string) {
    return this.cache.getOrSet(
      `public:galleries:${category || 'all'}`,
      60_000,
      async () =>
        this.prisma.galleryItem.findMany({
          where: category && category !== 'Semua' ? { category } : undefined,
          orderBy: { sortOrder: 'asc' },
        }),
    );
  }

  async getTestimonials() {
    return this.cache.getOrSet('public:testimonials', 60_000, async () =>
      this.prisma.testimonial.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async getPartners() {
    return this.cache.getOrSet('public:partners', 60_000, async () =>
      this.prisma.industryPartner.findMany({
        where: { isFeatured: true },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async getFaqs() {
    return this.cache.getOrSet('public:faqs', 60_000, async () =>
      this.prisma.faq.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    );
  }

  async submitInquiry(dto: CreatePublicInquiryDto, ipAddress?: string) {
    if (dto.website && dto.website.trim().length > 0) {
      return { submitted: true };
    }

    const inquiry = await this.prisma.contactInquiry.create({
      data: {
        firstName: sanitizePlainText(dto.firstName),
        lastName: dto.lastName ? sanitizePlainText(dto.lastName) : null,
        email: sanitizePlainText(dto.email.toLowerCase()),
        phone: dto.phone ? sanitizePlainText(dto.phone) : null,
        subject: dto.subject
          ? sanitizePlainText(dto.subject)
          : 'Pesan Website Publik',
        message: sanitizePlainText(dto.message),
        ipAddress: ipAddress?.slice(0, 64) ?? null,
      },
    });

    this.cache.invalidatePrefix('admin:');

    return {
      submitted: true,
      inquiryId: inquiry.id,
      message:
        'Pesan Anda berhasil diterima oleh tim layanan informasi SMK Marhas.',
    };
  }
}
