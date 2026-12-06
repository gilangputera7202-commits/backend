import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { AuditService } from '../../common/services/audit.service';
import { AuthenticatedUser } from '../../common/types/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';

type DetectedFileKind = 'jpeg' | 'png' | 'webp' | 'pdf';

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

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
        'Format biner berkas ditolak. Hanya gambar (JPG, PNG, WebP) atau dokumen PDF asli yang diizinkan.',
      );
    }

    const maxImageBytes =
      (this.configService.get<number>('MAX_IMAGE_SIZE_MB') || 5) * 1024 * 1024;
    const maxDocBytes =
      (this.configService.get<number>('MAX_DOC_SIZE_MB') || 10) * 1024 * 1024;

    if (kind !== 'pdf' && file.size > maxImageBytes) {
      throw new BadRequestException(
        'Ukuran gambar melebihi batas maksimum (5 MB).',
      );
    }
    if (kind === 'pdf' && file.size > maxDocBytes) {
      throw new BadRequestException(
        'Ukuran dokumen PDF melebihi batas maksimum (10 MB).',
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

    if (kind === 'pdf') {
      filename = `${randomUUID()}.pdf`;
      outputBuffer = file.buffer;
      mimeType = 'application/pdf';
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
    type?: 'all' | 'image' | 'pdf';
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
