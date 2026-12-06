import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';

const FIELD_LABELS: Record<string, string> = {
  email: 'Email',
  password: 'Kata sandi',
  fullName: 'Nama lengkap',
  applicantName: 'Nama pelamar',
  whatsapp: 'Nomor WhatsApp',
  major: 'Jurusan',
  title: 'Judul',
  slug: 'Slug URL',
  summary: 'Ringkasan',
  content: 'Konten',
  message: 'Pesan',
  firstName: 'Nama depan',
  lastName: 'Nama belakang',
  phone: 'Nomor telepon',
  subject: 'Subjek',
  category: 'Kategori',
  status: 'Status',
  companyName: 'Nama perusahaan',
  imageUrl: 'Gambar',
};

function translateValidationText(raw: string): string {
  const parts = raw.trim().split(' ');
  const rawField = parts[0] || '';
  const fieldLabel = FIELD_LABELS[rawField] || rawField;
  const lower = raw.toLowerCase();

  if (lower.includes('should not exist')) {
    return `Kolom "${fieldLabel}" tidak dikenali oleh sistem.`;
  }
  if (lower.includes('must be an email')) {
    return `${fieldLabel} harus berupa alamat email yang valid.`;
  }
  if (
    lower.includes('should not be empty') ||
    lower.includes('must not be empty')
  ) {
    return `${fieldLabel} wajib diisi.`;
  }
  if (lower.includes('must be longer than or equal to')) {
    const match = raw.match(/equal to (\d+)/);
    return `${fieldLabel} minimal terdiri dari ${match?.[1] || 'beberapa'} karakter.`;
  }
  if (lower.includes('must be shorter than or equal to')) {
    const match = raw.match(/equal to (\d+)/);
    return `${fieldLabel} maksimal ${match?.[1] || 'batas'} karakter.`;
  }
  if (lower.includes('must be a url') || lower.includes('must be an url')) {
    return `${fieldLabel} harus berupa tautan URL yang valid.`;
  }
  if (lower.includes('must be one of the following values')) {
    return `Pilihan ${fieldLabel} tidak sesuai dengan daftar status yang tersedia.`;
  }
  if (lower.includes('must be a string')) {
    return `${fieldLabel} harus berupa teks.`;
  }
  if (
    lower.includes('must be an integer') ||
    lower.includes('must be a number')
  ) {
    return `${fieldLabel} harus berupa angka yang valid.`;
  }
  return raw;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = `ERR-${randomUUID().slice(0, 8).toUpperCase()}`;

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = 'INTERNAL_SERVER_ERROR';
    let userMessage =
      'Terjadi kendala pada server kami. Silakan coba beberapa saat lagi.';
    let technicalMessage = 'Unhandled server error';
    let errors: string[] | undefined;
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();

      if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
        errorCode = 'RATE_LIMIT_EXCEEDED';
        userMessage =
          'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu 1 menit lalu coba lagi.';
        technicalMessage = 'Throttler rate limit exceeded';
      } else if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
        errorCode = 'PAYLOAD_TOO_LARGE';
        userMessage =
          'Ukuran berkas yang dikirim melebihi batas maksimal server.';
        technicalMessage = 'Request payload exceeded limit';
      } else if (statusCode === HttpStatus.UNAUTHORIZED) {
        errorCode = 'AUTH_UNAUTHORIZED';
        userMessage =
          'Sesi masuk Anda telah berakhir atau belum terautentikasi. Silakan masuk kembali.';
      } else if (statusCode === HttpStatus.FORBIDDEN) {
        errorCode = 'AUTH_FORBIDDEN';
        userMessage =
          'Akun Anda tidak memiliki izin untuk melakukan tindakan ini.';
      } else if (statusCode === HttpStatus.NOT_FOUND) {
        errorCode = 'RESOURCE_NOT_FOUND';
        userMessage = 'Data atau halaman yang diminta tidak ditemukan.';
      } else if (statusCode === HttpStatus.BAD_REQUEST) {
        errorCode = 'VALIDATION_ERROR';
        userMessage =
          'Data yang dikirim belum sesuai. Periksa kembali isian formulir Anda.';
      }

      if (typeof resBody === 'string') {
        userMessage = resBody;
        technicalMessage = resBody;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const record = resBody as Record<string, unknown>;
        if (Array.isArray(record.message)) {
          const rawList = record.message.map(String);
          errors = rawList.map(translateValidationText);
          userMessage = errors[0] || userMessage;
          technicalMessage = `Validation failed (${rawList.length} field error)`;
          details = { validationErrors: rawList };
        } else if (typeof record.message === 'string') {
          technicalMessage = record.message;
          const isExpressCannotRoute =
            statusCode === HttpStatus.NOT_FOUND &&
            /^Cannot (GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s/i.test(
              record.message,
            );
          if (
            statusCode !== HttpStatus.TOO_MANY_REQUESTS &&
            !isExpressCannotRoute
          ) {
            userMessage = record.message;
          }
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      errorCode = `PRISMA_${exception.code}`;
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        errorCode = 'UNIQUE_CONSTRAINT';
        userMessage =
          'Data dengan identitas atau slug yang sama sudah terdaftar di sistem.';
        technicalMessage = `Unique constraint failed on ${JSON.stringify(exception.meta?.target ?? 'field')}`;
        details = { target: exception.meta?.target ?? null };
      } else if (exception.code === 'P2003') {
        statusCode = HttpStatus.BAD_REQUEST;
        errorCode = 'FOREIGN_KEY_CONSTRAINT';
        userMessage =
          'Referensi data terkait tidak ditemukan atau masih digunakan oleh data lain.';
        technicalMessage = `Foreign key violation: ${JSON.stringify(exception.meta?.field_name ?? 'unknown')}`;
        details = { field: exception.meta?.field_name ?? null };
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        errorCode = 'RECORD_NOT_FOUND';
        userMessage = 'Data yang diminta tidak ditemukan atau sudah dihapus.';
        technicalMessage =
          typeof exception.meta?.cause === 'string'
            ? exception.meta.cause
            : exception.message;
      } else if (exception.code === 'P2000') {
        statusCode = HttpStatus.BAD_REQUEST;
        errorCode = 'VALUE_TOO_LONG';
        userMessage =
          'Teks pada salah satu kolom terlalu panjang melebihi kapasitas.';
        technicalMessage = exception.message;
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        errorCode = 'DATABASE_REQUEST_ERROR';
        userMessage =
          'Permintaan ke basis data tidak dapat diproses. Silakan periksa kembali data Anda.';
        technicalMessage = `${exception.code}: ${exception.message}`;
      }
    } else if (exception instanceof Error) {
      technicalMessage = exception.message;
      const errWithCode = exception as Error & { code?: string };
      if (
        errWithCode.code === 'LIMIT_FILE_SIZE' ||
        exception.message.toLowerCase().includes('file too large')
      ) {
        statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
        errorCode = 'PAYLOAD_TOO_LARGE';
        userMessage =
          'Ukuran berkas yang diunggah melebihi batas maksimal yang diizinkan server.';
      } else {
        this.logger.error(
          `[${requestId}] ${request.method} ${request.url} -> 500 (${errorCode}): ${exception.message}`,
          exception.stack,
        );
      }
    }

    if (Number(statusCode) >= 400 && Number(statusCode) < 500) {
      this.logger.warn(
        `[${requestId}] ${request.method} ${request.url} -> ${statusCode} (${errorCode}): ${technicalMessage}`,
      );
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      errorCode,
      requestId,
      message: userMessage,
      userMessage,
      technicalMessage,
      ...(errors ? { errors } : {}),
      ...(details ? { details } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
