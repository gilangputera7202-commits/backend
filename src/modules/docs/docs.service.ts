import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { extname, join, resolve } from 'path';
import { AuditService } from '../../common/services/audit.service';
import { AuthenticatedUser } from '../../common/types/auth-user.interface';
import { sanitizePlainText } from '../../common/utils/sanitize.util';
import { slugifyText, uniqueSlug } from '../../common/utils/slug.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateMarkdownDocDto, PatchMarkdownDocDto } from './dto/docs.dto';
import { buildOpenApiDocument } from './openapi.spec';

const ALLOWED_DOC_EXTENSIONS = new Set([
  '.md',
  '.markdown',
  '.txt',
  '.json',
  '.yaml',
  '.yml',
]);

@Injectable()
export class DocsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  getOpenApiSpec() {
    const publicBackendUrl =
      this.configService.get<string>('PUBLIC_BACKEND_URL') ||
      'http://localhost:4000';
    return buildOpenApiDocument(publicBackendUrl);
  }

  private normalizeMarkdownText(raw: string): string {
    return raw
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\u2014/g, '-')
      .trim();
  }

  private extractTitleAndSummary(
    markdown: string,
    fallbackName: string,
  ): { title: string; summary: string } {
    const lines = markdown.split('\n');
    let detectedTitle = '';
    let detectedSummary = '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!detectedTitle && /^#\s+/.test(trimmed)) {
        detectedTitle = trimmed.replace(/^#+\s+/, '').trim();
        continue;
      }
      if (
        !detectedSummary &&
        !trimmed.startsWith('#') &&
        !trimmed.startsWith('```') &&
        !trimmed.startsWith('|') &&
        !trimmed.startsWith('<!--') &&
        !trimmed.startsWith('<')
      ) {
        detectedSummary = trimmed
          .replace(/^>\s*/, '')
          .replace(/[*_`]/g, '')
          .slice(0, 260);
      }
      if (detectedTitle && detectedSummary) break;
    }

    const baseFileTitle = fallbackName
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ');
    return {
      title: (detectedTitle || baseFileTitle || 'Dokumen API').slice(0, 220),
      summary: (
        detectedSummary || 'Dokumentasi teknis dan referensi skema sistem.'
      ).slice(0, 400),
    };
  }

  private async makeUniqueDocSlug(title: string): Promise<string> {
    const base = slugifyText(title);
    const exists = await this.prisma.apiDocDocument.findUnique({
      where: { slug: base },
      select: { id: true },
    });
    if (!exists) return base;
    return uniqueSlug(title);
  }

  private async savePhysicalDocFile(
    slug: string,
    ext: string,
    content: string,
  ): Promise<{ relativeUrl: string; sizeBytes: number }> {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const uploadRoot = resolve(
      process.cwd(),
      this.configService.get<string>('UPLOAD_DIR') || './storage/uploads',
    );
    const targetDir = join(uploadRoot, 'docs', year, month);
    await fs.mkdir(targetDir, { recursive: true });

    const safeExt = ALLOWED_DOC_EXTENSIONS.has(ext) ? ext : '.md';
    const filename = `${slug.slice(0, 80)}-${randomUUID().slice(0, 8)}${safeExt}`;
    const fullPath = join(targetDir, filename);
    const buffer = Buffer.from(content, 'utf8');
    await fs.writeFile(fullPath, buffer);

    return {
      relativeUrl: `/uploads/docs/${year}/${month}/${filename}`,
      sizeBytes: buffer.length,
    };
  }

  async listDocs(tab?: string, q?: string) {
    const where: Prisma.ApiDocDocumentWhereInput = {};
    if (tab && ['guide', 'api', 'tech'].includes(tab)) {
      where.tab = tab;
    }
    const search = q?.trim();
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { summary: { contains: search } },
        { groupName: { contains: search } },
        { originalName: { contains: search } },
      ];
    }

    return this.prisma.apiDocDocument.findMany({
      where,
      include: {
        uploadedBy: { select: { fullName: true, email: true } },
      },
      orderBy: [{ groupName: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getDocRaw(id: string) {
    const doc = await this.prisma.apiDocDocument.findUnique({ where: { id } });
    if (!doc) {
      throw new NotFoundException('Dokumen Markdown tidak ditemukan.');
    }
    return doc;
  }

  async uploadDocFile(
    file: Express.Multer.File | undefined,
    body: {
      title?: string;
      tab?: string;
      groupName?: string;
      summary?: string;
      openapiSpec?: string;
    },
    user: AuthenticatedUser,
    ipAddress?: string,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException(
        'Pilih berkas dokumentasi (.md, .markdown, .txt, .json, atau .yaml) terlebih dahulu.',
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException(
        'Ukuran berkas dokumentasi melebihi batas maksimal 5 MB.',
      );
    }

    const ext = extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_DOC_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        'Ekstensi berkas ditolak. Hanya .md, .markdown, .txt, .json, .yaml, atau .yml yang diizinkan.',
      );
    }

    // Tolak file biner yang disamarkan sebagai teks/markdown
    if (file.buffer.includes(0x00)) {
      throw new BadRequestException(
        'Berkas mengandung byte biner tidak valid. Unggah berkas teks UTF-8 murni.',
      );
    }

    const rawText = this.normalizeMarkdownText(file.buffer.toString('utf8'));
    if (rawText.length < 3) {
      throw new BadRequestException(
        'Isi berkas dokumentasi tidak boleh kosong.',
      );
    }

    let parsedSpec: Prisma.InputJsonValue | undefined;
    let finalMarkdown = rawText;

    if (ext === '.json') {
      try {
        const jsonObj = JSON.parse(rawText) as Record<string, unknown>;
        parsedSpec = jsonObj as Prisma.InputJsonValue;
        const specTitle =
          typeof (jsonObj.info as Record<string, unknown> | undefined)
            ?.title === 'string'
            ? String((jsonObj.info as Record<string, unknown>).title)
            : file.originalname;
        finalMarkdown = `# ${specTitle}\n\nSpesifikasi JSON / OpenAPI terlampir di bawah ini:\n\n\`\`\`json\n${JSON.stringify(jsonObj, null, 2)}\n\`\`\``;
      } catch {
        throw new BadRequestException(
          'Berkas .json tidak valid. Periksa sintaks JSON Anda.',
        );
      }
    } else if (body.openapiSpec?.trim()) {
      try {
        parsedSpec = JSON.parse(body.openapiSpec) as Prisma.InputJsonValue;
      } catch {
        throw new BadRequestException(
          'Kolom skema OpenAPI JSON tambahan tidak memiliki format JSON yang valid.',
        );
      }
    }

    const extracted = this.extractTitleAndSummary(
      finalMarkdown,
      file.originalname || 'dokumen.md',
    );
    const title = body.title?.trim()
      ? sanitizePlainText(body.title).slice(0, 220)
      : extracted.title;
    const summary = body.summary?.trim()
      ? sanitizePlainText(body.summary).slice(0, 400)
      : extracted.summary;
    const tab =
      body.tab && ['guide', 'api', 'tech'].includes(body.tab)
        ? body.tab
        : 'api';
    const groupName = body.groupName?.trim()
      ? sanitizePlainText(body.groupName).slice(0, 100)
      : 'Dokumen .md';

    const slug = await this.makeUniqueDocSlug(title);
    const savedFile = await this.savePhysicalDocFile(slug, ext, finalMarkdown);

    const created = await this.prisma.apiDocDocument.create({
      data: {
        slug,
        title,
        tab,
        groupName,
        summary,
        content: finalMarkdown,
        openapiSpec: parsedSpec ?? Prisma.DbNull,
        originalName: (file.originalname || `${slug}.md`).slice(0, 250),
        mimeType: ext === '.json' ? 'application/json' : 'text/markdown',
        sizeBytes: savedFile.sizeBytes,
        fileUrl: savedFile.relativeUrl,
        uploadedById: user.id,
      },
      include: {
        uploadedBy: { select: { fullName: true, email: true } },
      },
    });

    await this.auditService.record({
      user,
      action: 'DOCS_UPLOAD',
      entity: 'api_doc_documents',
      entityId: created.id,
      summary: `Mengunggah dokumentasi "${created.title}" (${created.originalName}) ke tab ${created.tab}`,
      ipAddress,
    });

    return created;
  }

  async createMarkdownDoc(
    dto: CreateMarkdownDocDto,
    user: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const cleanContent = this.normalizeMarkdownText(dto.content);
    const extracted = this.extractTitleAndSummary(cleanContent, dto.title);
    const title = sanitizePlainText(dto.title).slice(0, 220);
    const summary = dto.summary?.trim()
      ? sanitizePlainText(dto.summary).slice(0, 400)
      : extracted.summary;
    const tab = dto.tab || 'api';
    const groupName = dto.groupName?.trim()
      ? sanitizePlainText(dto.groupName).slice(0, 100)
      : 'Dokumen .md';

    const slug = await this.makeUniqueDocSlug(title);
    const savedFile = await this.savePhysicalDocFile(slug, '.md', cleanContent);

    const created = await this.prisma.apiDocDocument.create({
      data: {
        slug,
        title,
        tab,
        groupName,
        summary,
        content: cleanContent,
        openapiSpec: dto.openapiSpec
          ? (dto.openapiSpec as Prisma.InputJsonValue)
          : Prisma.DbNull,
        originalName: `${slug}.md`,
        mimeType: 'text/markdown',
        sizeBytes: savedFile.sizeBytes,
        fileUrl: savedFile.relativeUrl,
        uploadedById: user.id,
      },
      include: {
        uploadedBy: { select: { fullName: true, email: true } },
      },
    });

    await this.auditService.record({
      user,
      action: 'DOCS_CREATE',
      entity: 'api_doc_documents',
      entityId: created.id,
      summary: `Membuat dokumentasi Markdown "${created.title}"`,
      ipAddress,
    });

    return created;
  }

  async updateDoc(
    id: string,
    dto: PatchMarkdownDocDto,
    user: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.apiDocDocument.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Dokumen Markdown tidak ditemukan.');
    }

    const nextContent = dto.content
      ? this.normalizeMarkdownText(dto.content)
      : existing.content;
    const updated = await this.prisma.apiDocDocument.update({
      where: { id },
      data: {
        title: dto.title ? sanitizePlainText(dto.title) : undefined,
        tab: dto.tab,
        groupName: dto.groupName ? sanitizePlainText(dto.groupName) : undefined,
        summary: dto.summary ? sanitizePlainText(dto.summary) : undefined,
        content: dto.content ? nextContent : undefined,
        sizeBytes: dto.content
          ? Buffer.byteLength(nextContent, 'utf8')
          : undefined,
        openapiSpec:
          dto.openapiSpec !== undefined
            ? (dto.openapiSpec as Prisma.InputJsonValue)
            : undefined,
      },
      include: {
        uploadedBy: { select: { fullName: true, email: true } },
      },
    });

    await this.auditService.record({
      user,
      action: 'DOCS_UPDATE',
      entity: 'api_doc_documents',
      entityId: id,
      summary: `Memperbarui dokumentasi "${updated.title}"`,
      ipAddress,
    });

    return updated;
  }

  async deleteDoc(id: string, user: AuthenticatedUser, ipAddress?: string) {
    const existing = await this.prisma.apiDocDocument.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Dokumen Markdown tidak ditemukan.');
    }

    if (existing.fileUrl) {
      const uploadRoot = resolve(
        process.cwd(),
        this.configService.get<string>('UPLOAD_DIR') || './storage/uploads',
      );
      const rel = existing.fileUrl.replace(/^\/uploads\//, '');
      const diskCandidate = resolve(uploadRoot, rel);
      if (diskCandidate.startsWith(uploadRoot)) {
        await fs.unlink(diskCandidate).catch(() => undefined);
      }
    }

    await this.prisma.apiDocDocument.delete({ where: { id } });

    await this.auditService.record({
      user,
      action: 'DOCS_DELETE',
      entity: 'api_doc_documents',
      entityId: id,
      summary: `Menghapus dokumentasi "${existing.title}" (${existing.originalName})`,
      ipAddress,
    });

    return { deleted: true, id };
  }
}
