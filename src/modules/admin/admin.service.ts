import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  BkkPosterCategory,
  InquiryStatus,
  JobStatus,
  Prisma,
  PublishStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { AuditService } from '../../common/services/audit.service';
import { AppCacheService } from '../../common/services/cache.service';
import { AuthenticatedUser } from '../../common/types/auth-user.interface';
import {
  normalizeEmbedSource,
  sanitizeTargetPages,
} from '../../common/utils/embed.util';
import {
  sanitizePlainText,
  sanitizeRichHtml,
} from '../../common/utils/sanitize.util';
import { slugifyText, uniqueSlug } from '../../common/utils/slug.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAchievementDto,
  CreateAdminUserDto,
  CreateBkkJobDto,
  CreateBkkPosterDto,
  CreateExtracurricularDto,
  CreateFacilityDto,
  CreateFaqDto,
  CreateGalleryDto,
  CreateMediaEmbedDto,
  CreateNewsDto,
  CreatePartnerDto,
  CreateProgramProjectDto,
  CreateTeacherDto,
  CreateTestimonialDto,
  PatchAchievementDto,
  PatchAdminUserDto,
  PatchAnnouncementDto,
  PatchBkkApplicationDto,
  PatchBkkJobDto,
  PatchBkkPosterDto,
  PatchExtracurricularDto,
  PatchFacilityDto,
  PatchFaqDto,
  PatchGalleryDto,
  PatchInquiryDto,
  PatchMediaEmbedDto,
  PatchNewsDto,
  PatchPartnerDto,
  PatchProgramDto,
  PatchProgramProjectDto,
  PatchTeacherDto,
  PatchTestimonialDto,
  UpdateSettingDto,
  UpsertAnnouncementDto,
} from './dto/admin.dto';

@Injectable()
export class AdminCmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: AppCacheService,
    private readonly audit: AuditService,
  ) {}

  private async makeUniqueSlug(
    checkExists: (slug: string) => Promise<boolean>,
    title: string,
  ): Promise<string> {
    const candidate = slugifyText(title);
    if (!(await checkExists(candidate))) {
      return candidate;
    }
    return uniqueSlug(title);
  }

  private async afterWrite(params: {
    user: AuthenticatedUser;
    action: string;
    entity: string;
    entityId?: string;
    summary: string;
    ip?: string;
  }) {
    this.cache.invalidateAllPublic();
    await this.audit.record({
      user: params.user,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      summary: params.summary,
      ipAddress: params.ip,
    });
  }

  // ==================== DASHBOARD STATS ====================
  async getDashboardStats() {
    return this.cache.getOrSet('admin:dashboard:stats', 15_000, async () => {
      interface ScalarKpiRow {
        announcementsCount: bigint | number;
        announcementsTotal: bigint | number;
        achievementsCount: bigint | number;
        achievementsTotal: bigint | number;
        newsCount: bigint | number;
        newsTotal: bigint | number;
        totalNewsViews: bigint | number | Prisma.Decimal;
        programsCount: bigint | number;
        projectsCount: bigint | number;
        openJobsCount: bigint | number;
        jobsTotal: bigint | number;
        totalApplicationsCount: bigint | number;
        newApplicationsCount: bigint | number;
        teachersCount: bigint | number;
        facilitiesCount: bigint | number;
        extracurricularsCount: bigint | number;
        galleriesCount: bigint | number;
        partnersCount: bigint | number;
        testimonialsCount: bigint | number;
        faqsCount: bigint | number;
        unreadInquiriesCount: bigint | number;
        totalInquiriesCount: bigint | number;
        mediaCount: bigint | number;
        totalMediaBytes: bigint | number | Prisma.Decimal;
      }

      const [
        kpiRows,
        recentInquiries,
        recentApplications,
        recentAuditLogs,
        analyticsRows,
      ] = await Promise.all([
        this.prisma.$queryRaw<ScalarKpiRow[]>`
          SELECT
            (SELECT COUNT(*) FROM announcements WHERE status = 'PUBLISHED') AS announcementsCount,
            (SELECT COUNT(*) FROM announcements) AS announcementsTotal,
            (SELECT COUNT(*) FROM achievements WHERE status = 'PUBLISHED') AS achievementsCount,
            (SELECT COUNT(*) FROM achievements) AS achievementsTotal,
            (SELECT COUNT(*) FROM news_articles WHERE status = 'PUBLISHED') AS newsCount,
            (SELECT COUNT(*) FROM news_articles) AS newsTotal,
            (SELECT COALESCE(SUM(views_count), 0) FROM news_articles) AS totalNewsViews,
            (SELECT COUNT(*) FROM programs WHERE is_active = 1) AS programsCount,
            (SELECT COUNT(*) FROM program_projects) AS projectsCount,
            (SELECT COUNT(*) FROM bkk_jobs WHERE status = 'OPEN') AS openJobsCount,
            (SELECT COUNT(*) FROM bkk_jobs) AS jobsTotal,
            (SELECT COUNT(*) FROM bkk_applications) AS totalApplicationsCount,
            (SELECT COUNT(*) FROM bkk_applications WHERE status = 'NEW') AS newApplicationsCount,
            (SELECT COUNT(*) FROM teachers_staff WHERE is_active = 1) AS teachersCount,
            (SELECT COUNT(*) FROM facilities WHERE is_active = 1) AS facilitiesCount,
            (SELECT COUNT(*) FROM extracurriculars WHERE is_active = 1) AS extracurricularsCount,
            (SELECT COUNT(*) FROM gallery_items) AS galleriesCount,
            (SELECT COUNT(*) FROM industry_partners WHERE is_featured = 1) AS partnersCount,
            (SELECT COUNT(*) FROM testimonials WHERE is_active = 1) AS testimonialsCount,
            (SELECT COUNT(*) FROM faqs WHERE is_active = 1) AS faqsCount,
            (SELECT COUNT(*) FROM contact_inquiries WHERE status = 'UNREAD') AS unreadInquiriesCount,
            (SELECT COUNT(*) FROM contact_inquiries) AS totalInquiriesCount,
            (SELECT COUNT(*) FROM media_assets) AS mediaCount,
            (SELECT COALESCE(SUM(size_bytes), 0) FROM media_assets) AS totalMediaBytes
        `,
        this.prisma.contactInquiry.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.bkkApplication.findMany({
          include: {
            job: { select: { id: true, title: true, companyName: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
        this.prisma.analyticsEventDaily.findMany({
          orderBy: { eventDate: 'desc' },
          take: 35,
        }),
      ]);

      const raw = kpiRows[0];
      const announcementsCount = Number(raw?.announcementsCount ?? 0);
      const announcementsTotal = Number(raw?.announcementsTotal ?? 0);
      const achievementsCount = Number(raw?.achievementsCount ?? 0);
      const achievementsTotal = Number(raw?.achievementsTotal ?? 0);
      const newsCount = Number(raw?.newsCount ?? 0);
      const newsTotal = Number(raw?.newsTotal ?? 0);
      const totalNewsViews = Number(raw?.totalNewsViews ?? 0);
      const programsCount = Number(raw?.programsCount ?? 0);
      const projectsCount = Number(raw?.projectsCount ?? 0);
      const openJobsCount = Number(raw?.openJobsCount ?? 0);
      const jobsTotal = Number(raw?.jobsTotal ?? 0);
      const totalApplicationsCount = Number(raw?.totalApplicationsCount ?? 0);
      const newApplicationsCount = Number(raw?.newApplicationsCount ?? 0);
      const teachersCount = Number(raw?.teachersCount ?? 0);
      const facilitiesCount = Number(raw?.facilitiesCount ?? 0);
      const extracurricularsCount = Number(raw?.extracurricularsCount ?? 0);
      const galleriesCount = Number(raw?.galleriesCount ?? 0);
      const partnersCount = Number(raw?.partnersCount ?? 0);
      const testimonialsCount = Number(raw?.testimonialsCount ?? 0);
      const faqsCount = Number(raw?.faqsCount ?? 0);
      const unreadInquiriesCount = Number(raw?.unreadInquiriesCount ?? 0);
      const totalInquiriesCount = Number(raw?.totalInquiriesCount ?? 0);
      const mediaCount = Number(raw?.mediaCount ?? 0);
      const totalMediaBytes = Number(raw?.totalMediaBytes ?? 0);

      const draftOrPausedCount =
        Math.max(0, announcementsTotal - announcementsCount) +
        Math.max(0, achievementsTotal - achievementsCount) +
        Math.max(0, newsTotal - newsCount) +
        Math.max(0, jobsTotal - openJobsCount);

      const pendingReviewCount =
        unreadInquiriesCount + newApplicationsCount + draftOrPausedCount;

      const publikasiTotal = announcementsCount + achievementsCount + newsCount;
      const karierTotal = openJobsCount + partnersCount + projectsCount;
      const profilTotal =
        programsCount +
        teachersCount +
        facilitiesCount +
        extracurricularsCount +
        galleriesCount +
        testimonialsCount +
        faqsCount;

      const moduleTotalAll =
        pendingReviewCount + publikasiTotal + karierTotal + profilTotal;
      const activeReadyRatio =
        moduleTotalAll > 0
          ? Math.round(
              ((publikasiTotal + karierTotal + profilTotal) / moduleTotalAll) *
                100,
            )
          : 100;

      const dailyMap = new Map<
        string,
        {
          date: string;
          pageViews: number;
          newsReads: number;
          bkkViews: number;
          spmbClicks: number;
        }
      >();
      for (let offset = 6; offset >= 0; offset--) {
        const dt = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
        const d = dt.toISOString().slice(0, 10);
        dailyMap.set(d, {
          date: d,
          pageViews: 0,
          newsReads: 0,
          bkkViews: 0,
          spmbClicks: 0,
        });
      }
      for (const row of analyticsRows) {
        const entry = dailyMap.get(row.eventDate);
        if (!entry) continue;
        if (row.metricKey === 'page_views') entry.pageViews = row.count;
        if (row.metricKey === 'news_reads') entry.newsReads = row.count;
        if (row.metricKey === 'bkk_views') entry.bkkViews = row.count;
        if (row.metricKey === 'spmb_clicks') entry.spmbClicks = row.count;
      }

      const totalPublishedEntities =
        announcementsCount +
        achievementsCount +
        newsCount +
        projectsCount +
        openJobsCount +
        teachersCount +
        facilitiesCount +
        extracurricularsCount +
        galleriesCount +
        partnersCount +
        testimonialsCount +
        faqsCount;

      return {
        kpis: {
          totalPublishedEntities,
          announcementsCount,
          achievementsCount,
          newsCount,
          programsCount,
          projectsCount,
          openJobsCount,
          totalApplicationsCount,
          newApplicationsCount,
          teachersCount,
          facilitiesCount,
          extracurricularsCount,
          galleriesCount,
          partnersCount,
          testimonialsCount,
          faqsCount,
          unreadInquiriesCount,
          totalInquiriesCount,
          mediaCount,
          totalMediaBytes,
          pendingReviewCount,
          draftOrPausedCount,
          moduleReadinessPct: activeReadyRatio,
          totalNewsViews,
        },
        moduleReadiness: {
          readinessPct: activeReadyRatio,
          totalEntities: moduleTotalAll,
          segments: [
            {
              key: 'perhatian',
              label: 'Perlu Tindak Lanjut',
              count: pendingReviewCount,
            },
            {
              key: 'publikasi',
              label: 'Publikasi Aktif',
              count: publikasiTotal,
            },
            {
              key: 'karier',
              label: 'BKK & Industri',
              count: karierTotal,
            },
            {
              key: 'profil',
              label: 'Profil & Akademik',
              count: profilTotal,
            },
          ],
        },
        dailyAnalytics: Array.from(dailyMap.values()),
        recentInquiries,
        recentApplications,
        recentAuditLogs,
      };
    });
  }

  // ==================== 1. ANNOUNCEMENTS ====================
  async listAnnouncements() {
    return this.prisma.announcement.findMany({
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
    });
  }

  async createAnnouncement(
    dto: UpsertAnnouncementDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(
          await this.prisma.announcement.findUnique({ where: { slug: s } }),
        ),
      dto.title,
    );
    const created = await this.prisma.announcement.create({
      data: {
        slug,
        title: sanitizePlainText(dto.title),
        summary: sanitizePlainText(dto.summary),
        content: sanitizeRichHtml(dto.content),
        category: dto.category,
        priority: dto.priority,
        isPinned: dto.isPinned ?? false,
        imageUrl: dto.imageUrl || null,
        attachmentUrl: dto.attachmentUrl || null,
        attachmentLabel: dto.attachmentLabel || null,
        status: dto.status ?? PublishStatus.PUBLISHED,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        authorId: user.id,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_ANNOUNCEMENT',
      entity: 'announcements',
      entityId: created.id,
      summary: `Menambahkan pengumuman "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateAnnouncement(
    id: string,
    dto: PatchAnnouncementDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.announcement.update({
      where: { id },
      data: {
        ...(dto.title !== undefined
          ? { title: sanitizePlainText(dto.title) }
          : {}),
        ...(dto.summary !== undefined
          ? { summary: sanitizePlainText(dto.summary) }
          : {}),
        ...(dto.content !== undefined
          ? { content: sanitizeRichHtml(dto.content) }
          : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
        ...(dto.imageUrl !== undefined
          ? { imageUrl: dto.imageUrl || null }
          : {}),
        ...(dto.attachmentUrl !== undefined
          ? { attachmentUrl: dto.attachmentUrl || null }
          : {}),
        ...(dto.attachmentLabel !== undefined
          ? { attachmentLabel: dto.attachmentLabel || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.expiresAt !== undefined
          ? { expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null }
          : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_ANNOUNCEMENT',
      entity: 'announcements',
      entityId: updated.id,
      summary: `Memperbarui pengumuman "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteAnnouncement(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.announcement.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_ANNOUNCEMENT',
      entity: 'announcements',
      entityId: id,
      summary: `Menghapus pengumuman "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 2. ACHIEVEMENTS ====================
  async listAchievements() {
    return this.prisma.achievement.findMany({
      include: {
        program: {
          select: { id: true, slug: true, shortName: true, code: true },
        },
      },
      orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAchievement(
    dto: CreateAchievementDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(
          await this.prisma.achievement.findUnique({ where: { slug: s } }),
        ),
      `${dto.rankTitle}-${dto.title}-${dto.year}`,
    );
    const created = await this.prisma.achievement.create({
      data: {
        slug,
        title: dto.title,
        rankTitle: dto.rankTitle,
        level: dto.level,
        year: dto.year,
        competitionName: dto.competitionName,
        organizer: dto.organizer,
        studentNames: dto.studentNames,
        programId: dto.programId || null,
        category: dto.category || 'Akademik & Vokasi',
        description: dto.description,
        imageUrl: dto.imageUrl || null,
        certificateUrl: dto.certificateUrl || null,
        isFeatured: dto.isFeatured ?? false,
        status: dto.status ?? PublishStatus.PUBLISHED,
        achievedAt: dto.achievedAt ? new Date(dto.achievedAt) : new Date(),
      },
      include: {
        program: {
          select: { id: true, slug: true, shortName: true, code: true },
        },
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_ACHIEVEMENT',
      entity: 'achievements',
      entityId: created.id,
      summary: `Menambahkan prestasi "${created.rankTitle} - ${created.title}"`,
      ip,
    });
    return created;
  }

  async updateAchievement(
    id: string,
    dto: PatchAchievementDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.achievement.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.rankTitle !== undefined ? { rankTitle: dto.rankTitle } : {}),
        ...(dto.level !== undefined ? { level: dto.level } : {}),
        ...(dto.year !== undefined ? { year: dto.year } : {}),
        ...(dto.competitionName !== undefined
          ? { competitionName: dto.competitionName }
          : {}),
        ...(dto.organizer !== undefined ? { organizer: dto.organizer } : {}),
        ...(dto.studentNames !== undefined
          ? { studentNames: dto.studentNames }
          : {}),
        ...(dto.programId !== undefined
          ? { programId: dto.programId || null }
          : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.imageUrl !== undefined
          ? { imageUrl: dto.imageUrl || null }
          : {}),
        ...(dto.certificateUrl !== undefined
          ? { certificateUrl: dto.certificateUrl || null }
          : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.achievedAt !== undefined
          ? { achievedAt: dto.achievedAt ? new Date(dto.achievedAt) : null }
          : {}),
      },
      include: {
        program: {
          select: { id: true, slug: true, shortName: true, code: true },
        },
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_ACHIEVEMENT',
      entity: 'achievements',
      entityId: updated.id,
      summary: `Memperbarui prestasi "${updated.rankTitle} - ${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteAchievement(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.achievement.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_ACHIEVEMENT',
      entity: 'achievements',
      entityId: id,
      summary: `Menghapus prestasi "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 3. NEWS ARTICLES ====================
  async listNews() {
    return this.prisma.newsArticle.findMany({
      include: {
        mediaEmbed: {
          select: {
            id: true,
            title: true,
            platform: true,
            sourceUrl: true,
            isActive: true,
          },
        },
      },
      orderBy: [{ publishedAt: 'desc' }],
    });
  }

  async createNews(dto: CreateNewsDto, user: AuthenticatedUser, ip?: string) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(
          await this.prisma.newsArticle.findUnique({ where: { slug: s } }),
        ),
      dto.title,
    );

    const normalizedEmbedUrl = dto.embedUrl?.trim()
      ? normalizeEmbedSource(dto.embedUrl).sourceUrl
      : null;

    if (dto.embedId?.trim()) {
      const exists = await this.prisma.mediaEmbed.findUnique({
        where: { id: dto.embedId.trim() },
        select: { id: true },
      });
      if (!exists) {
        throw new BadRequestException(
          'Embed dari Pustaka Embed yang dipilih tidak ditemukan.',
        );
      }
    }

    const created = await this.prisma.newsArticle.create({
      data: {
        slug,
        title: sanitizePlainText(dto.title),
        excerpt: sanitizePlainText(dto.excerpt),
        content: sanitizeRichHtml(dto.content),
        category: sanitizePlainText(dto.category),
        imageUrl: dto.imageUrl,
        authorName: dto.authorName
          ? sanitizePlainText(dto.authorName)
          : user.fullName,
        authorRole: dto.authorRole
          ? sanitizePlainText(dto.authorRole)
          : 'Redaksi SMK Marhas',
        readTime: dto.readTime || '4 mnt baca',
        isFeatured: dto.isFeatured ?? false,
        videoUrl: dto.videoUrl?.trim() || null,
        embedUrl: normalizedEmbedUrl,
        embedId: dto.embedId?.trim() || null,
        status: dto.status ?? PublishStatus.PUBLISHED,
        authorId: user.id,
      },
      include: {
        mediaEmbed: {
          select: {
            id: true,
            title: true,
            platform: true,
            sourceUrl: true,
            isActive: true,
          },
        },
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_NEWS',
      entity: 'news_articles',
      entityId: created.id,
      summary: `Menerbitkan berita "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateNews(
    id: string,
    dto: PatchNewsDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    let normalizedEmbedUrl: string | null | undefined = undefined;
    if (dto.embedUrl !== undefined) {
      normalizedEmbedUrl = dto.embedUrl.trim()
        ? normalizeEmbedSource(dto.embedUrl).sourceUrl
        : null;
    }

    if (dto.embedId !== undefined && dto.embedId.trim()) {
      const exists = await this.prisma.mediaEmbed.findUnique({
        where: { id: dto.embedId.trim() },
        select: { id: true },
      });
      if (!exists) {
        throw new BadRequestException(
          'Embed dari Pustaka Embed yang dipilih tidak ditemukan.',
        );
      }
    }

    const updated = await this.prisma.newsArticle.update({
      where: { id },
      data: {
        ...(dto.title !== undefined
          ? { title: sanitizePlainText(dto.title) }
          : {}),
        ...(dto.excerpt !== undefined
          ? { excerpt: sanitizePlainText(dto.excerpt) }
          : {}),
        ...(dto.content !== undefined
          ? { content: sanitizeRichHtml(dto.content) }
          : {}),
        ...(dto.category !== undefined
          ? { category: sanitizePlainText(dto.category) }
          : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.authorName !== undefined ? { authorName: dto.authorName } : {}),
        ...(dto.authorRole !== undefined ? { authorRole: dto.authorRole } : {}),
        ...(dto.readTime !== undefined ? { readTime: dto.readTime } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.videoUrl !== undefined
          ? { videoUrl: dto.videoUrl.trim() || null }
          : {}),
        ...(normalizedEmbedUrl !== undefined
          ? { embedUrl: normalizedEmbedUrl }
          : {}),
        ...(dto.embedId !== undefined
          ? { embedId: dto.embedId.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: {
        mediaEmbed: {
          select: {
            id: true,
            title: true,
            platform: true,
            sourceUrl: true,
            isActive: true,
          },
        },
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_NEWS',
      entity: 'news_articles',
      entityId: updated.id,
      summary: `Memperbarui berita "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteNews(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.newsArticle.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_NEWS',
      entity: 'news_articles',
      entityId: id,
      summary: `Menghapus berita "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 4. PROGRAMS & PROJECTS ====================
  async listPrograms() {
    return this.prisma.program.findMany({
      include: {
        projects: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { achievements: true, projects: true } },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async updateProgram(
    id: string,
    dto: PatchProgramDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.program.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.shortName !== undefined ? { shortName: dto.shortName } : {}),
        ...(dto.tagline !== undefined ? { tagline: dto.tagline } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.accentColor !== undefined
          ? { accentColor: dto.accentColor }
          : {}),
        ...(dto.heroBgUrl !== undefined ? { heroBgUrl: dto.heroBgUrl } : {}),
        ...(dto.headOfProgram !== undefined
          ? { headOfProgram: dto.headOfProgram }
          : {}),
        ...(dto.quotaInfo !== undefined ? { quotaInfo: dto.quotaInfo } : {}),
        ...(dto.competencies !== undefined
          ? { competencies: dto.competencies }
          : {}),
        ...(dto.careerProspects !== undefined
          ? { careerProspects: dto.careerProspects }
          : {}),
        ...(dto.toolsAndTech !== undefined
          ? { toolsAndTech: dto.toolsAndTech }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_PROGRAM',
      entity: 'programs',
      entityId: updated.id,
      summary: `Memperbarui kurikulum & profil jurusan "${updated.name}"`,
      ip,
    });
    return updated;
  }

  async listProgramProjects(programId?: string) {
    return this.prisma.programProject.findMany({
      where: programId ? { programId } : undefined,
      include: {
        program: {
          select: { id: true, slug: true, shortName: true, code: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createProgramProject(
    dto: CreateProgramProjectDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const created = await this.prisma.programProject.create({
      data: {
        programId: dto.programId,
        title: dto.title,
        studentAuthor: dto.studentAuthor,
        batchYear: dto.batchYear || null,
        description: dto.description,
        imageUrl: dto.imageUrl || null,
        demoUrl: dto.demoUrl || null,
        tags: dto.tags ?? [],
        isFeatured: dto.isFeatured ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_PROJECT',
      entity: 'program_projects',
      entityId: created.id,
      summary: `Menambahkan karya siswa "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateProgramProject(
    id: string,
    dto: PatchProgramProjectDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.programProject.update({
      where: { id },
      data: {
        ...(dto.programId !== undefined ? { programId: dto.programId } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.studentAuthor !== undefined
          ? { studentAuthor: dto.studentAuthor }
          : {}),
        ...(dto.batchYear !== undefined
          ? { batchYear: dto.batchYear || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.imageUrl !== undefined
          ? { imageUrl: dto.imageUrl || null }
          : {}),
        ...(dto.demoUrl !== undefined ? { demoUrl: dto.demoUrl || null } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_PROJECT',
      entity: 'program_projects',
      entityId: updated.id,
      summary: `Memperbarui karya siswa "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteProgramProject(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.programProject.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_PROJECT',
      entity: 'program_projects',
      entityId: id,
      summary: `Menghapus karya siswa "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 5. BKK JOBS & APPLICATIONS ====================
  async listBkkJobs() {
    return this.prisma.bkkJob.findMany({
      include: {
        _count: { select: { applications: true } },
      },
      orderBy: [{ isUrgent: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createBkkJob(
    dto: CreateBkkJobDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(await this.prisma.bkkJob.findUnique({ where: { slug: s } })),
      `${dto.companyName}-${dto.title}`,
    );
    const created = await this.prisma.bkkJob.create({
      data: {
        slug,
        title: dto.title,
        companyName: dto.companyName,
        companyLogo: dto.companyLogo || null,
        partnerId: dto.partnerId || null,
        major: dto.major,
        jobType: dto.jobType,
        location: dto.location,
        cityTag: dto.cityTag || 'Bandung',
        salaryRange: dto.salaryRange,
        quota: dto.quota,
        deadlineLabel: dto.deadlineLabel,
        summary: dto.summary,
        skills: dto.skills ?? [],
        requirements: dto.requirements ?? [],
        documents: dto.documents ?? [],
        isUrgent: dto.isUrgent ?? false,
        status: dto.status ?? JobStatus.OPEN,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_BKK_JOB',
      entity: 'bkk_jobs',
      entityId: created.id,
      summary: `Membuka lowongan BKK "${created.title} - ${created.companyName}"`,
      ip,
    });
    return created;
  }

  async updateBkkJob(
    id: string,
    dto: PatchBkkJobDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.bkkJob.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.companyName !== undefined
          ? { companyName: dto.companyName }
          : {}),
        ...(dto.companyLogo !== undefined
          ? { companyLogo: dto.companyLogo || null }
          : {}),
        ...(dto.partnerId !== undefined
          ? { partnerId: dto.partnerId || null }
          : {}),
        ...(dto.major !== undefined ? { major: dto.major } : {}),
        ...(dto.jobType !== undefined ? { jobType: dto.jobType } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.cityTag !== undefined ? { cityTag: dto.cityTag } : {}),
        ...(dto.salaryRange !== undefined
          ? { salaryRange: dto.salaryRange }
          : {}),
        ...(dto.quota !== undefined ? { quota: dto.quota } : {}),
        ...(dto.deadlineLabel !== undefined
          ? { deadlineLabel: dto.deadlineLabel }
          : {}),
        ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills } : {}),
        ...(dto.requirements !== undefined
          ? { requirements: dto.requirements }
          : {}),
        ...(dto.documents !== undefined ? { documents: dto.documents } : {}),
        ...(dto.isUrgent !== undefined ? { isUrgent: dto.isUrgent } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_BKK_JOB',
      entity: 'bkk_jobs',
      entityId: updated.id,
      summary: `Memperbarui lowongan BKK "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteBkkJob(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.bkkJob.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_BKK_JOB',
      entity: 'bkk_jobs',
      entityId: id,
      summary: `Menghapus lowongan BKK "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  async listBkkApplications(jobId?: string) {
    return this.prisma.bkkApplication.findMany({
      where: jobId ? { jobId } : undefined,
      include: {
        job: {
          select: { id: true, slug: true, title: true, companyName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateBkkApplication(
    id: string,
    dto: PatchBkkApplicationDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.bkkApplication.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.adminNotes !== undefined ? { adminNotes: dto.adminNotes } : {}),
      },
      include: {
        job: { select: { title: true, companyName: true } },
      },
    });
    await this.audit.record({
      user,
      action: 'UPDATE_BKK_APPLICANT',
      entity: 'bkk_applications',
      entityId: updated.id,
      summary: `Memperbarui status pelamar "${updated.applicantName}" menjadi ${updated.status}`,
      ipAddress: ip,
    });
    return updated;
  }

  async deleteBkkApplication(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.bkkApplication.delete({ where: { id } });
    await this.audit.record({
      user,
      action: 'DELETE_BKK_APPLICANT',
      entity: 'bkk_applications',
      entityId: id,
      summary: `Menghapus data pelamar BKK "${deleted.applicantName}"`,
      ipAddress: ip,
    });
    return { deleted: true, id };
  }

  // ==================== 6. TEACHERS & STAFF ====================
  async listTeachers() {
    return this.prisma.teacherStaff.findMany({
      include: {
        reportsTo: {
          select: { id: true, fullName: true, roleTitle: true, unit: true },
        },
      },
      orderBy: [{ orgTier: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createTeacher(
    dto: CreateTeacherDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (candidate) =>
        Boolean(
          await this.prisma.teacherStaff.findUnique({
            where: { slug: candidate },
            select: { id: true },
          }),
        ),
      dto.slug || dto.fullName,
    );

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isFeatured) {
        await tx.teacherStaff.updateMany({
          where: { isFeatured: true },
          data: { isFeatured: false },
        });
      }
      return tx.teacherStaff.create({
        data: {
          slug,
          fullName: dto.fullName,
          nipNuptk: dto.nipNuptk || null,
          roleTitle: dto.roleTitle,
          unit: dto.unit,
          bio: dto.bio || null,
          education: dto.education || null,
          expertise: dto.expertise || null,
          experience: dto.experience || null,
          email: dto.email || null,
          photoUrl: dto.photoUrl || null,
          isFeatured: dto.isFeatured ?? false,
          isLeadership: dto.isLeadership ?? false,
          orgTier: dto.orgTier ?? (dto.isLeadership ? 3 : 4),
          reportsToId: dto.reportsToId || null,
          isActive: dto.isActive ?? true,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
    });

    await this.afterWrite({
      user,
      action: 'CREATE_TEACHER',
      entity: 'teachers_staff',
      entityId: created.id,
      summary: `Menambahkan profil guru/staf "${created.fullName}"`,
      ip,
    });
    return created;
  }

  async updateTeacher(
    id: string,
    dto: PatchTeacherDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    if (dto.reportsToId && dto.reportsToId === id) {
      throw new BadRequestException(
        'Anggota tidak dapat menunjuk dirinya sendiri sebagai atasan langsung.',
      );
    }

    const existing = await this.prisma.teacherStaff.findUnique({
      where: { id },
      select: { slug: true, fullName: true },
    });
    if (!existing) {
      throw new NotFoundException('Profil guru/staf tidak ditemukan.');
    }

    let nextSlug = existing.slug;
    if (dto.slug) {
      nextSlug = await this.makeUniqueSlug(
        async (candidate) =>
          Boolean(
            await this.prisma.teacherStaff.findFirst({
              where: { slug: candidate, NOT: { id } },
              select: { id: true },
            }),
          ),
        dto.slug,
      );
    } else if (!nextSlug) {
      nextSlug = await this.makeUniqueSlug(
        async (candidate) =>
          Boolean(
            await this.prisma.teacherStaff.findFirst({
              where: { slug: candidate, NOT: { id } },
              select: { id: true },
            }),
          ),
        dto.fullName || existing.fullName,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isFeatured) {
        await tx.teacherStaff.updateMany({
          where: { isFeatured: true, NOT: { id } },
          data: { isFeatured: false },
        });
      }
      return tx.teacherStaff.update({
        where: { id },
        data: {
          slug: nextSlug,
          ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
          ...(dto.nipNuptk !== undefined
            ? { nipNuptk: dto.nipNuptk || null }
            : {}),
          ...(dto.roleTitle !== undefined ? { roleTitle: dto.roleTitle } : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
          ...(dto.bio !== undefined ? { bio: dto.bio || null } : {}),
          ...(dto.education !== undefined
            ? { education: dto.education || null }
            : {}),
          ...(dto.expertise !== undefined
            ? { expertise: dto.expertise || null }
            : {}),
          ...(dto.experience !== undefined
            ? { experience: dto.experience || null }
            : {}),
          ...(dto.email !== undefined ? { email: dto.email || null } : {}),
          ...(dto.photoUrl !== undefined
            ? { photoUrl: dto.photoUrl || null }
            : {}),
          ...(dto.isFeatured !== undefined
            ? { isFeatured: dto.isFeatured }
            : {}),
          ...(dto.isLeadership !== undefined
            ? { isLeadership: dto.isLeadership }
            : {}),
          ...(dto.orgTier !== undefined ? { orgTier: dto.orgTier } : {}),
          ...(dto.reportsToId !== undefined
            ? { reportsToId: dto.reportsToId || null }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
      });
    });

    await this.afterWrite({
      user,
      action: 'UPDATE_TEACHER',
      entity: 'teachers_staff',
      entityId: updated.id,
      summary: `Memperbarui profil guru/staf "${updated.fullName}"`,
      ip,
    });
    return updated;
  }

  async deleteTeacher(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.teacherStaff.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_TEACHER',
      entity: 'teachers_staff',
      entityId: id,
      summary: `Menghapus profil guru/staf "${deleted.fullName}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 7. FACILITIES ====================
  async listFacilities() {
    return this.prisma.facility.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createFacility(
    dto: CreateFacilityDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(await this.prisma.facility.findUnique({ where: { slug: s } })),
      dto.title,
    );
    const created = await this.prisma.facility.create({
      data: {
        slug,
        title: dto.title,
        subtitle: dto.subtitle,
        category: dto.category,
        description: dto.description,
        specs: dto.specs ?? [],
        capacity: dto.capacity,
        imageUrl: dto.imageUrl,
        showOnHome: dto.showOnHome ?? true,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_FACILITY',
      entity: 'facilities',
      entityId: created.id,
      summary: `Menambahkan fasilitas "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateFacility(
    id: string,
    dto: PatchFacilityDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.facility.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.specs !== undefined ? { specs: dto.specs } : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.showOnHome !== undefined ? { showOnHome: dto.showOnHome } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_FACILITY',
      entity: 'facilities',
      entityId: updated.id,
      summary: `Memperbarui fasilitas "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteFacility(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.facility.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_FACILITY',
      entity: 'facilities',
      entityId: id,
      summary: `Menghapus fasilitas "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 8. EXTRACURRICULARS ====================
  async listExtracurriculars() {
    return this.prisma.extracurricular.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createExtracurricular(
    dto: CreateExtracurricularDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(
          await this.prisma.extracurricular.findUnique({ where: { slug: s } }),
        ),
      dto.title,
    );
    const created = await this.prisma.extracurricular.create({
      data: {
        slug,
        title: dto.title,
        category: dto.category,
        schedule: dto.schedule,
        coachName: dto.coachName || null,
        description: dto.description,
        achievementsNote: dto.achievementsNote || null,
        imageUrl: dto.imageUrl,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_EXTRACURRICULAR',
      entity: 'extracurriculars',
      entityId: created.id,
      summary: `Menambahkan ekstrakurikuler "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateExtracurricular(
    id: string,
    dto: PatchExtracurricularDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.extracurricular.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.schedule !== undefined ? { schedule: dto.schedule } : {}),
        ...(dto.coachName !== undefined
          ? { coachName: dto.coachName || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.achievementsNote !== undefined
          ? { achievementsNote: dto.achievementsNote || null }
          : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_EXTRACURRICULAR',
      entity: 'extracurriculars',
      entityId: updated.id,
      summary: `Memperbarui ekstrakurikuler "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteExtracurricular(
    id: string,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const deleted = await this.prisma.extracurricular.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_EXTRACURRICULAR',
      entity: 'extracurriculars',
      entityId: id,
      summary: `Menghapus ekstrakurikuler "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 9. GALLERIES ====================
  async listGalleries() {
    return this.prisma.galleryItem.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createGallery(
    dto: CreateGalleryDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const created = await this.prisma.galleryItem.create({
      data: {
        title: dto.title,
        category: dto.category,
        caption: dto.caption || null,
        imageUrl: dto.imageUrl,
        eventDate: dto.eventDate || null,
        isFeatured: dto.isFeatured ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_GALLERY',
      entity: 'gallery_items',
      entityId: created.id,
      summary: `Menambahkan foto galeri "${created.title}"`,
      ip,
    });
    return created;
  }

  async updateGallery(
    id: string,
    dto: PatchGalleryDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.galleryItem.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.caption !== undefined ? { caption: dto.caption || null } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.eventDate !== undefined
          ? { eventDate: dto.eventDate || null }
          : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_GALLERY',
      entity: 'gallery_items',
      entityId: updated.id,
      summary: `Memperbarui foto galeri "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteGallery(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.galleryItem.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_GALLERY',
      entity: 'gallery_items',
      entityId: id,
      summary: `Menghapus foto galeri "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 10. TESTIMONIALS ====================
  async listTestimonials() {
    return this.prisma.testimonial.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createTestimonial(
    dto: CreateTestimonialDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const created = await this.prisma.testimonial.create({
      data: {
        headline: dto.headline,
        quote: dto.quote,
        authorName: dto.authorName,
        authorRole: dto.authorRole,
        imageUrl: dto.imageUrl,
        imageBg: dto.imageBg || 'bg-[#dce9fe]',
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_TESTIMONIAL',
      entity: 'testimonials',
      entityId: created.id,
      summary: `Menambahkan testimoni dari "${created.authorName}"`,
      ip,
    });
    return created;
  }

  async updateTestimonial(
    id: string,
    dto: PatchTestimonialDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.testimonial.update({
      where: { id },
      data: {
        ...(dto.headline !== undefined ? { headline: dto.headline } : {}),
        ...(dto.quote !== undefined ? { quote: dto.quote } : {}),
        ...(dto.authorName !== undefined ? { authorName: dto.authorName } : {}),
        ...(dto.authorRole !== undefined ? { authorRole: dto.authorRole } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.imageBg !== undefined ? { imageBg: dto.imageBg } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_TESTIMONIAL',
      entity: 'testimonials',
      entityId: updated.id,
      summary: `Memperbarui testimoni "${updated.authorName}"`,
      ip,
    });
    return updated;
  }

  async deleteTestimonial(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.testimonial.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_TESTIMONIAL',
      entity: 'testimonials',
      entityId: id,
      summary: `Menghapus testimoni "${deleted.authorName}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 11. INDUSTRY PARTNERS ====================
  async listPartners() {
    return this.prisma.industryPartner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createPartner(
    dto: CreatePartnerDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const slug = await this.makeUniqueSlug(
      async (s) =>
        Boolean(
          await this.prisma.industryPartner.findUnique({ where: { slug: s } }),
        ),
      dto.name,
    );
    const created = await this.prisma.industryPartner.create({
      data: {
        name: dto.name,
        slug,
        logoUrl: dto.logoUrl,
        websiteUrl: dto.websiteUrl || null,
        sector: dto.sector || 'Manufaktur & Teknologi',
        city: dto.city || null,
        isWordmark: dto.isWordmark ?? false,
        marqueeRow: dto.marqueeRow ?? 1,
        isFeatured: dto.isFeatured ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_PARTNER',
      entity: 'industry_partners',
      entityId: created.id,
      summary: `Menambahkan mitra industri "${created.name}"`,
      ip,
    });
    return created;
  }

  async updatePartner(
    id: string,
    dto: PatchPartnerDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.industryPartner.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl } : {}),
        ...(dto.websiteUrl !== undefined
          ? { websiteUrl: dto.websiteUrl || null }
          : {}),
        ...(dto.sector !== undefined ? { sector: dto.sector } : {}),
        ...(dto.city !== undefined ? { city: dto.city || null } : {}),
        ...(dto.isWordmark !== undefined ? { isWordmark: dto.isWordmark } : {}),
        ...(dto.marqueeRow !== undefined ? { marqueeRow: dto.marqueeRow } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_PARTNER',
      entity: 'industry_partners',
      entityId: updated.id,
      summary: `Memperbarui mitra industri "${updated.name}"`,
      ip,
    });
    return updated;
  }

  async deletePartner(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.industryPartner.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_PARTNER',
      entity: 'industry_partners',
      entityId: id,
      summary: `Menghapus mitra industri "${deleted.name}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 12. FAQS ====================
  async listFaqs() {
    return this.prisma.faq.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createFaq(dto: CreateFaqDto, user: AuthenticatedUser, ip?: string) {
    const created = await this.prisma.faq.create({
      data: {
        question: dto.question,
        answer: dto.answer,
        category: dto.category || 'SPMB & Umum',
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.afterWrite({
      user,
      action: 'CREATE_FAQ',
      entity: 'faqs',
      entityId: created.id,
      summary: `Menambahkan FAQ "${created.question}"`,
      ip,
    });
    return created;
  }

  async updateFaq(
    id: string,
    dto: PatchFaqDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.faq.update({
      where: { id },
      data: {
        ...(dto.question !== undefined ? { question: dto.question } : {}),
        ...(dto.answer !== undefined ? { answer: dto.answer } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_FAQ',
      entity: 'faqs',
      entityId: updated.id,
      summary: `Memperbarui FAQ "${updated.question}"`,
      ip,
    });
    return updated;
  }

  async deleteFaq(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.faq.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_FAQ',
      entity: 'faqs',
      entityId: id,
      summary: `Menghapus FAQ "${deleted.question}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 13. CONTACT INQUIRIES ====================
  async listInquiries() {
    return this.prisma.contactInquiry.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateInquiry(
    id: string,
    dto: PatchInquiryDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const updated = await this.prisma.contactInquiry.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.internalNotes !== undefined
          ? { internalNotes: dto.internalNotes }
          : {}),
      },
    });
    await this.audit.record({
      user,
      action: 'UPDATE_INQUIRY',
      entity: 'contact_inquiries',
      entityId: updated.id,
      summary: `Memperbarui status pesan kontak dari "${updated.firstName}" (${updated.status})`,
      ipAddress: ip,
    });
    return updated;
  }

  async deleteInquiry(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.contactInquiry.delete({ where: { id } });
    await this.audit.record({
      user,
      action: 'DELETE_INQUIRY',
      entity: 'contact_inquiries',
      entityId: id,
      summary: `Menghapus pesan kontak dari "${deleted.firstName} (${deleted.email})"`,
      ipAddress: ip,
    });
    return { deleted: true, id };
  }

  // ==================== 14. SCHOOL SETTINGS ====================
  async listSettings() {
    return this.prisma.schoolSetting.findMany({
      orderBy: { key: 'asc' },
    });
  }

  async updateSetting(
    key: string,
    dto: UpdateSettingDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const saved = await this.prisma.schoolSetting.upsert({
      where: { key },
      update: {
        value: dto.value as Prisma.InputJsonValue,
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
      create: {
        key,
        value: dto.value as Prisma.InputJsonValue,
        description: dto.description || null,
      },
    });
    await this.afterWrite({
      user,
      action: 'UPDATE_SETTING',
      entity: 'school_settings',
      entityId: key,
      summary: `Memperbarui konfigurasi sistem "${key}"`,
      ip,
    });
    return saved;
  }

  // ==================== 15. USERS (SUPER_ADMIN) ====================
  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        avatarUrl: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createUser(
    dto: CreateAdminUserDto,
    actor: AuthenticatedUser,
    ip?: string,
  ) {
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const created = await this.prisma.user.create({
      data: {
        email: dto.email.trim().toLowerCase(),
        passwordHash,
        fullName: dto.fullName,
        role: dto.role,
        isActive: dto.isActive ?? true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    await this.audit.record({
      user: actor,
      action: 'CREATE_ADMIN_USER',
      entity: 'users',
      entityId: created.id,
      summary: `Menambahkan akun operator "${created.email}" (${created.role})`,
      ipAddress: ip,
    });
    return created;
  }

  async updateUser(
    id: string,
    dto: PatchAdminUserDto,
    actor: AuthenticatedUser,
    ip?: string,
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Akun operator tidak ditemukan.');
    }
    if (existing.id === actor.id && dto.isActive === false) {
      throw new BadRequestException(
        'Anda tidak dapat menonaktifkan akun Anda sendiri.',
      );
    }

    let passwordHash: string | undefined;
    if (dto.password) {
      passwordHash = await argon2.hash(dto.password, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    await this.audit.record({
      user: actor,
      action: 'UPDATE_ADMIN_USER',
      entity: 'users',
      entityId: updated.id,
      summary: `Memperbarui akun operator "${updated.email}"`,
      ipAddress: ip,
    });
    return updated;
  }

  async deleteUser(id: string, actor: AuthenticatedUser, ip?: string) {
    if (id === actor.id) {
      throw new BadRequestException(
        'Anda tidak dapat menghapus akun yang sedang aktif digunakan.',
      );
    }
    const deleted = await this.prisma.user.delete({ where: { id } });
    await this.audit.record({
      user: actor,
      action: 'DELETE_ADMIN_USER',
      entity: 'users',
      entityId: id,
      summary: `Menghapus akun operator "${deleted.email}"`,
      ipAddress: ip,
    });
    return { deleted: true, id };
  }

  // ==================== 16. BKK POSTERS (4-10 SHOWCASE) ====================
  async listBkkPosters() {
    return this.prisma.bkkPoster.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createBkkPoster(
    dto: CreateBkkPosterDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const willBeActive = dto.isActive ?? true;
    if (willBeActive) {
      const activeCount = await this.prisma.bkkPoster.count({
        where: { isActive: true },
      });
      if (activeCount >= 10) {
        throw new BadRequestException(
          'Maksimal 10 poster lowongan BKK aktif yang dapat dipajang secara bersamaan. Nonaktifkan atau hapus salah satu poster terlebih dahulu.',
        );
      }
    }

    const created = await this.prisma.bkkPoster.create({
      data: {
        title: sanitizePlainText(dto.title),
        companyName: sanitizePlainText(dto.companyName),
        category: dto.category ?? BkkPosterCategory.LOWONGAN,
        imageUrl: dto.imageUrl.trim(),
        caption: dto.caption ? sanitizePlainText(dto.caption) : null,
        linkUrl: dto.linkUrl?.trim() || null,
        isActive: willBeActive,
        sortOrder: dto.sortOrder ?? 0,
      },
    });

    await this.afterWrite({
      user,
      action: 'CREATE_BKK_POSTER',
      entity: 'bkk_posters',
      entityId: created.id,
      summary: `Menambahkan poster lowongan BKK "${created.title}" (${created.companyName})`,
      ip,
    });
    return created;
  }

  async updateBkkPoster(
    id: string,
    dto: PatchBkkPosterDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const existing = await this.prisma.bkkPoster.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Poster lowongan BKK tidak ditemukan.');
    }

    if (dto.isActive === true && !existing.isActive) {
      const activeCount = await this.prisma.bkkPoster.count({
        where: { isActive: true },
      });
      if (activeCount >= 10) {
        throw new BadRequestException(
          'Maksimal 10 poster lowongan BKK aktif yang dapat dipajang secara bersamaan. Nonaktifkan poster lain terlebih dahulu.',
        );
      }
    }

    const updated = await this.prisma.bkkPoster.update({
      where: { id },
      data: {
        ...(dto.title !== undefined
          ? { title: sanitizePlainText(dto.title) }
          : {}),
        ...(dto.companyName !== undefined
          ? { companyName: sanitizePlainText(dto.companyName) }
          : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl.trim() } : {}),
        ...(dto.caption !== undefined
          ? { caption: dto.caption ? sanitizePlainText(dto.caption) : null }
          : {}),
        ...(dto.linkUrl !== undefined
          ? { linkUrl: dto.linkUrl?.trim() || null }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.afterWrite({
      user,
      action: 'UPDATE_BKK_POSTER',
      entity: 'bkk_posters',
      entityId: updated.id,
      summary: `Memperbarui poster lowongan BKK "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteBkkPoster(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.bkkPoster.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_BKK_POSTER',
      entity: 'bkk_posters',
      entityId: id,
      summary: `Menghapus poster lowongan BKK "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 17. REUSABLE MEDIA EMBEDS ====================
  async listMediaEmbeds() {
    return this.prisma.mediaEmbed.findMany({
      include: {
        _count: { select: { newsArticles: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createMediaEmbed(
    dto: CreateMediaEmbedDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const { sourceUrl, platform } = normalizeEmbedSource(dto.sourceUrl);
    const duplicate = await this.prisma.mediaEmbed.findUnique({
      where: { sourceUrl },
      select: { id: true, title: true },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Tautan embed ini sudah tersimpan di Pustaka Embed ("${duplicate.title}"). Gunakan fitur pilih ulang (re-use) atau edit halaman tujuan pada item tersebut.`,
      );
    }

    const targetPages = sanitizeTargetPages(dto.targetPages);
    const created = await this.prisma.mediaEmbed.create({
      data: {
        title: sanitizePlainText(dto.title),
        platform,
        sourceUrl,
        caption: dto.caption ? sanitizePlainText(dto.caption) : null,
        thumbnailUrl: dto.thumbnailUrl?.trim() || null,
        targetPages,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
      include: {
        _count: { select: { newsArticles: true } },
      },
    });

    await this.afterWrite({
      user,
      action: 'CREATE_MEDIA_EMBED',
      entity: 'media_embeds',
      entityId: created.id,
      summary: `Menambahkan embed reusable "${created.title}" (${created.platform})`,
      ip,
    });
    return created;
  }

  async updateMediaEmbed(
    id: string,
    dto: PatchMediaEmbedDto,
    user: AuthenticatedUser,
    ip?: string,
  ) {
    const existing = await this.prisma.mediaEmbed.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Data Pustaka Embed tidak ditemukan.');
    }

    let nextSourceUrl: string | undefined;
    let nextPlatform = existing.platform;
    if (dto.sourceUrl !== undefined) {
      const normalized = normalizeEmbedSource(dto.sourceUrl);
      nextSourceUrl = normalized.sourceUrl;
      nextPlatform = normalized.platform;

      if (nextSourceUrl !== existing.sourceUrl) {
        const duplicate = await this.prisma.mediaEmbed.findUnique({
          where: { sourceUrl: nextSourceUrl },
          select: { id: true },
        });
        if (duplicate) {
          throw new BadRequestException(
            'Tautan embed tujuan sudah terdaftar pada entri Pustaka Embed lain.',
          );
        }
      }
    }

    const updated = await this.prisma.mediaEmbed.update({
      where: { id },
      data: {
        ...(dto.title !== undefined
          ? { title: sanitizePlainText(dto.title) }
          : {}),
        ...(nextSourceUrl !== undefined
          ? { sourceUrl: nextSourceUrl, platform: nextPlatform }
          : {}),
        ...(dto.caption !== undefined
          ? { caption: dto.caption ? sanitizePlainText(dto.caption) : null }
          : {}),
        ...(dto.thumbnailUrl !== undefined
          ? { thumbnailUrl: dto.thumbnailUrl?.trim() || null }
          : {}),
        ...(dto.targetPages !== undefined
          ? { targetPages: sanitizeTargetPages(dto.targetPages) }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
      include: {
        _count: { select: { newsArticles: true } },
      },
    });

    await this.afterWrite({
      user,
      action: 'UPDATE_MEDIA_EMBED',
      entity: 'media_embeds',
      entityId: updated.id,
      summary: `Memperbarui embed reusable "${updated.title}"`,
      ip,
    });
    return updated;
  }

  async deleteMediaEmbed(id: string, user: AuthenticatedUser, ip?: string) {
    const deleted = await this.prisma.mediaEmbed.delete({ where: { id } });
    await this.afterWrite({
      user,
      action: 'DELETE_MEDIA_EMBED',
      entity: 'media_embeds',
      entityId: id,
      summary: `Menghapus embed reusable "${deleted.title}"`,
      ip,
    });
    return { deleted: true, id };
  }

  // ==================== 18. AUDIT LOGS ====================
  async listAuditLogs(limit = 60) {
    const take = Math.min(Math.max(limit, 1), 200);
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take,
    });
  }
}
