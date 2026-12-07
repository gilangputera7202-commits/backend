import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { AuditService } from '../../common/services/audit.service';
import { AppCacheService } from '../../common/services/cache.service';
import { AuthenticatedUser } from '../../common/types/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';

type DetectedFileKind = 'jpeg' | 'png' | 'webp' | 'pdf' | 'mp4' | 'webm';

export interface MediaUploadPolicy {
  allowVideoUpload: boolean;
  maxVideoSizeMb: number;
  maxImageSizeMb: number;
  maxDocSizeMb: number;
  allowExternalEmbeds: boolean;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    private readonly cacheService: AppCacheService,
  ) {}

  async getUploadPolicy(): Promise<MediaUploadPolicy> {
    const defaultImageMb =
      this.configService.get<number>('MAX_IMAGE_SIZE_MB') || 5;
    const defaultDocMb =
      this.configService.get<number>('MAX_DOC_SIZE_MB') || 10;

    const defaults: MediaUploadPolicy = {
      allowVideoUpload: true,
      maxVideoSizeMb: 25,
      maxImageSizeMb: defaultImageMb,
      maxDocSizeMb: defaultDocMb,
      allowExternalEmbeds: true,
    };

    const row = await this.prisma.schoolSetting.findUnique({
      where: { key: 'media_upload_policy' },
    });

    if (!row || typeof row.value !== 'object' || row.value === null) {
      return defaults;
    }

    const raw = row.value as Record<string, unknown>;
    const clampMb = (val: unknown, fallback: number, maxVal: number) => {
      const parsed = Number(val);
      if (!Number.isFinite(parsed) || parsed < 1) return fallback;
      return Math.min(Math.round(parsed), maxVal);
    };

    return {
      allowVideoUpload:
        typeof raw.allowVideoUpload === 'boolean'
          ? raw.allowVideoUpload
          : defaults.allowVideoUpload,
      maxVideoSizeMb: clampMb(raw.maxVideoSizeMb, defaults.maxVideoSizeMb, 50),
      maxImageSizeMb: clampMb(raw.maxImageSizeMb, defaults.maxImageSizeMb, 20),
      maxDocSizeMb: clampMb(raw.maxDocSizeMb, defaults.maxDocSizeMb, 25),
      allowExternalEmbeds:
        typeof raw.allowExternalEmbeds === 'boolean'
          ? raw.allowExternalEmbeds
          : defaults.allowExternalEmbeds,
    };
  }

  private detectMagicBytes(buffer: Buffer): DetectedFileKind | null {
    if (buffer.length < 12) return null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'jpeg';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return 'png';
    }

    // WebP: "RIFF" .... "WEBP"
    if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'webp';
    }

    // PDF: "%PDF-"
    if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
      return 'pdf';
    }

    // MP4 / ISO Base Media File Format: bytes 4..8 === "ftyp"
    if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
      return 'mp4';
    }

    // WebM / EBML Matroska: 1A 45 DF A3
    if (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      return 'webm';
    }

    return null;
  }

  async uploadFile(
    file: Express.Multer.File | undefined,
    folderInput: string | undefined,
    user: AuthenticatedUser,
    ipAddress?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Tidak ada berkas yang diunggah.');
    }

    const kind = this.detectMagicBytes(file.buffer);
    if (!kind) {
      throw new BadRequestException(
        'Format biner berkas ditolak. Hanya gambar (JPG, PNG, WebP), dokumen PDF, atau video (MP4, WebM) asli yang diizinkan.',
      );
    }

    const policy = await this.getUploadPolicy();
    const isVideo = kind === 'mp4' || kind === 'webm';
    const isPdf = kind === 'pdf';

    if (isVideo && !policy.allowVideoUpload) {
      throw new ForbiddenException(
        'Fitur unggah video sedang dinonaktifkan di Pengaturan Sistem (Pengaman Media). Aktifkan kembali oleh Super Admin atau gunakan tautan Embed Sosial.',
      );
    }

    const maxImageBytes = policy.maxImageSizeMb * 1024 * 1024;
    const maxDocBytes = policy.maxDocSizeMb * 1024 * 1024;
    const maxVideoBytes = policy.maxVideoSizeMb * 1024 * 1024;

    if (!isPdf && !isVideo && file.size > maxImageBytes) {
      throw new BadRequestException(
        `Ukuran gambar melebihi batas maksimum (${policy.maxImageSizeMb} MB).`,
      );
    }
    if (isPdf && file.size > maxDocBytes) {
      throw new BadRequestException(
        `Ukuran dokumen PDF melebihi batas maksimum (${policy.maxDocSizeMb} MB).`,
      );
    }
    if (isVideo && file.size > maxVideoBytes) {
      throw new BadRequestException(
        `Ukuran video melebihi batas maksimum (${policy.maxVideoSizeMb} MB) sesuai kebijakan Pengaturan Sistem.`,
      );
    }

    const safeFolder =
      (folderInput || 'general')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '')
        .slice(0, 40) || 'general';

    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const uploadRoot = resolve(
      process.cwd(),
      this.configService.get<string>('UPLOAD_DIR') || './storage/uploads',
    );
    const targetDir = join(uploadRoot, year, month);
    await fs.mkdir(targetDir, { recursive: true });

    let filename: string;
    let outputBuffer: Buffer;
    let mimeType: string;
    let width: number | null = null;
    let height: number | null = null;

    if (isPdf) {
      filename = `${randomUUID()}.pdf`;
      outputBuffer = file.buffer;
      mimeType = 'application/pdf';
    } else if (kind === 'mp4') {
      filename = `${randomUUID()}.mp4`;
      outputBuffer = file.buffer;
      mimeType = 'video/mp4';
    } else if (kind === 'webm') {
      filename = `${randomUUID()}.webm`;
      outputBuffer = file.buffer;
      mimeType = 'video/webm';
    } else {
      filename = `${randomUUID()}.webp`;
      try {
        const transformed = await sharp(file.buffer)
          .rotate()
          .resize({ width: 1920, withoutEnlargement: true })
          .webp({ quality: 84 })
          .toBuffer({ resolveWithObject: true });

        outputBuffer = transformed.data;
        mimeType = 'image/webp';
        width = transformed.info.width;
        height = transformed.info.height;
      } catch {
        throw new BadRequestException(
          'Berkas gambar rusak atau tidak valid. Pastikan Anda mengunggah file JPG, PNG, atau WebP asli.',
        );
      }
    }

    const fullDiskPath = join(targetDir, filename);
    await fs.writeFile(fullDiskPath, outputBuffer);

    const relativeUrl = `/uploads/${year}/${month}/${filename}`;
    const backendUrl =
      this.configService.get<string>('PUBLIC_BACKEND_URL') ||
      'http://localhost:4000';

    const asset = await this.prisma.mediaAsset.create({
      data: {
        filename,
        originalName: file.originalname.slice(0, 250),
        mimeType,
        sizeBytes: outputBuffer.length,
        width,
        height,
        url: relativeUrl,
        folder: safeFolder,
        uploadedById: user.id,
      },
    });

    this.cacheService.invalidatePrefix('admin:');

    await this.auditService.record({
      user,
      action: 'MEDIA_UPLOAD',
      entity: 'media_assets',
      entityId: asset.id,
      summary: `Mengunggah berkas "${asset.originalName}" (${Math.round(asset.sizeBytes / 1024)} KB) ke ${relativeUrl}`,
      ipAddress,
    });

    return {
      ...asset,
      fullUrl: `${backendUrl.replace(/\/$/, '')}${relativeUrl}`,
    };
  }

  async listAssets(folder?: string, limit = 40) {
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.mediaAsset.findMany({
      where: folder ? { folder } : undefined,
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async listLibrary(params: {
    q?: string;
    folder?: string;
    type?: 'all' | 'image' | 'pdf' | 'video';
    skip?: number;
    take?: number;
  }) {
    const take = Math.min(Math.max(params.take ?? 30, 1), 100);
    const skip = Math.max(params.skip ?? 0, 0);
    const search = params.q?.trim();

    const where: Record<string, unknown> = {};
    if (params.folder && params.folder !== 'ALL') {
      where.folder = params.folder;
    }
    if (params.type === 'pdf') {
      where.mimeType = 'application/pdf';
    } else if (params.type === 'image') {
      where.mimeType = { startsWith: 'image/' };
    } else if (params.type === 'video') {
      where.mimeType = { startsWith: 'video/' };
    }
    if (search) {
      where.OR = [
        { originalName: { contains: search } },
        { folder: { contains: search } },
        { filename: { contains: search } },
      ];
    }

    const [items, total, agg, folderRows] = await Promise.all([
      this.prisma.mediaAsset.findMany({
        where,
        include: {
          uploadedBy: { select: { fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.mediaAsset.count({ where }),
      this.prisma.mediaAsset.aggregate({
        _count: { _all: true },
        _sum: { sizeBytes: true },
      }),
      this.prisma.mediaAsset.findMany({
        distinct: ['folder'],
        select: { folder: true },
        orderBy: { folder: 'asc' },
      }),
    ]);

    return {
      items,
      total,
      hasMore: skip + items.length < total,
      summary: {
        totalFiles: agg._count._all,
        totalBytes: agg._sum.sizeBytes ?? 0,
        folders: folderRows.map((r) => r.folder || 'general'),
      },
    };
  }

  async deleteAsset(id: string, user: AuthenticatedUser, ipAddress?: string) {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException('Berkas media tidak ditemukan.');
    }

    const uploadRoot = resolve(
      process.cwd(),
      this.configService.get<string>('UPLOAD_DIR') || './storage/uploads',
    );
    const relativeSubPath = asset.url.replace(/^\/uploads\//, '');
    const candidatePath = resolve(uploadRoot, relativeSubPath);

    if (candidatePath.startsWith(uploadRoot)) {
      await fs.unlink(candidatePath).catch(() => undefined);
    }

    await this.prisma.mediaAsset.delete({ where: { id } });

    this.cacheService.invalidatePrefix('admin:');

    await this.auditService.record({
      user,
      action: 'MEDIA_DELETE',
      entity: 'media_assets',
      entityId: id,
      summary: `Menghapus berkas media "${asset.originalName}" (${asset.url})`,
      ipAddress,
    });

    return { deleted: true, id };
  }
}
