import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { AuditService } from '../../common/services/audit.service';
import { AuthenticatedUser } from '../../common/types/auth-user.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { ChangePasswordDto, LoginDto } from './dto/auth.dto';

export interface SessionResult {
  accessToken: string;
  refreshTokenCookie: string;
  expiresIn: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    avatarUrl: string | null;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private async hashSecret(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  /**
   * High-entropy 320-bit CSPRNG refresh tokens use constant-time SHA-256 instead of
   * a second 19 MB Argon2id pass, cutting login & refresh CPU latency on shared VMs
   * while remaining backward-compatible with legacy $argon2 session hashes.
   */
  private hashRefreshToken(rawSecret: string): string {
    return `sha256:${createHash('sha256').update(rawSecret).digest('hex')}`;
  }

  private async verifyRefreshToken(
    storedHash: string,
    rawSecret: string,
  ): Promise<boolean> {
    if (storedHash.startsWith('sha256:')) {
      const expectedHex = storedHash.slice(7);
      const actualHex = createHash('sha256').update(rawSecret).digest('hex');
      if (expectedHex.length !== actualHex.length) return false;
      return timingSafeEqual(
        Buffer.from(expectedHex, 'utf8'),
        Buffer.from(actualHex, 'utf8'),
      );
    }
    return argon2.verify(storedHash, rawSecret);
  }

  async login(
    dto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<SessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Email atau kata sandi tidak valid.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const waitMinutes = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000,
      );
      throw new ForbiddenException(
        `Akun dikunci sementara karena percobaan login berulang. Coba lagi dalam ${waitMinutes} menit.`,
      );
    }

    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword) {
      const nextCount = user.failedLoginCount + 1;
      const shouldLock = nextCount >= 5;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: nextCount,
          lockedUntil: shouldLock
            ? new Date(Date.now() + 15 * 60 * 1000)
            : null,
        },
      });

      await this.auditService.record({
        actorEmail: normalizedEmail,
        action: 'AUTH_LOGIN_FAILED',
        entity: 'users',
        entityId: user.id,
        summary: `Gagal login ke akun ${normalizedEmail} (percobaan ke-${nextCount}).`,
        ipAddress,
        userAgent,
      });

      throw new UnauthorizedException('Email atau kata sandi tidak valid.');
    }

    const [, session] = await Promise.all([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
      }),
      this.issueSessionTokens(
        {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          avatarUrl: user.avatarUrl,
        },
        ipAddress,
        userAgent,
      ),
      this.auditService.record({
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
        action: 'AUTH_LOGIN_SUCCESS',
        entity: 'users',
        entityId: user.id,
        summary: `${user.fullName} (${user.role}) berhasil masuk ke Dashboard Admin.`,
        ipAddress,
        userAgent,
      }),
    ]);

    return session;
  }

  async refresh(
    rawCompositeToken: string | undefined,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<SessionResult> {
    if (!rawCompositeToken || !rawCompositeToken.includes('.')) {
      throw new UnauthorizedException('Refresh token tidak ditemukan.');
    }

    const dotIdx = rawCompositeToken.indexOf('.');
    const sessionId = rawCompositeToken.slice(0, dotIdx);
    const rawSecret = rawCompositeToken.slice(dotIdx + 1);

    const sessionRecord = await this.prisma.adminSession.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (
      !sessionRecord ||
      sessionRecord.revokedAt ||
      sessionRecord.expiresAt <= new Date() ||
      !sessionRecord.user.isActive
    ) {
      throw new UnauthorizedException(
        'Sesi telah kedaluwarsa. Silakan login ulang.',
      );
    }

    const validSecret = await this.verifyRefreshToken(
      sessionRecord.refreshTokenHash,
      rawSecret,
    );
    if (!validSecret) {
      // Possible token theft: revoke all active sessions for this user
      await this.prisma.adminSession.updateMany({
        where: { userId: sessionRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Token sesi tidak sah. Seluruh sesi dicabut.',
      );
    }

    // Rotate refresh session & issue new tokens in parallel
    const [, nextSession] = await Promise.all([
      this.prisma.adminSession.update({
        where: { id: sessionRecord.id },
        data: { revokedAt: new Date() },
      }),
      this.issueSessionTokens(
        {
          id: sessionRecord.user.id,
          email: sessionRecord.user.email,
          fullName: sessionRecord.user.fullName,
          role: sessionRecord.user.role,
          avatarUrl: sessionRecord.user.avatarUrl,
        },
        ipAddress,
        userAgent,
      ),
    ]);

    return nextSession;
  }

  async logout(
    rawCompositeToken: string | undefined,
    user?: AuthenticatedUser,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    if (rawCompositeToken && rawCompositeToken.includes('.')) {
      const sessionId = rawCompositeToken.split('.')[0];
      await this.prisma.adminSession
        .update({
          where: { id: sessionId },
          data: { revokedAt: new Date() },
        })
        .catch(() => undefined);
    }

    if (user) {
      await this.auditService.record({
        user,
        action: 'AUTH_LOGOUT',
        entity: 'users',
        entityId: user.id,
        summary: `${user.fullName} keluar dari sesi Dashboard Admin.`,
        ipAddress,
        userAgent,
      });
    }
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        avatarUrl: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('Profil pengguna tidak ditemukan.');
    }
    return user;
  }

  async changePassword(
    user: AuthenticatedUser,
    dto: ChangePasswordDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ message: string }> {
    const record = await this.prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!record) {
      throw new UnauthorizedException('Pengguna tidak ditemukan.');
    }

    const matches = await argon2.verify(
      record.passwordHash,
      dto.currentPassword,
    );
    if (!matches) {
      throw new BadRequestException('Kata sandi saat ini tidak sesuai.');
    }

    const newHash = await this.hashSecret(dto.newPassword);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    await this.auditService.record({
      user,
      action: 'AUTH_PASSWORD_CHANGED',
      entity: 'users',
      entityId: user.id,
      summary: `${user.fullName} memperbarui kata sandi akunnya.`,
      ipAddress,
      userAgent,
    });

    return { message: 'Kata sandi berhasil diperbarui.' };
  }

  async listActiveSessions(userId: string, currentSessionId: string | null) {
    const rows = await this.prisma.adminSession.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    return rows.map((row) => ({
      id: row.id,
      ipAddress: row.ipAddress || 'Lokal / Tidak diketahui',
      userAgent: row.userAgent || 'Peramban Web',
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      isCurrent: currentSessionId === row.id,
    }));
  }

  async revokeSession(
    sessionId: string,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ) {
    const session = await this.prisma.adminSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new BadRequestException('Sesi perangkat tidak ditemukan.');
    }
    if (session.userId !== actor.id && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Anda tidak berwenang mencabut sesi operator lain.',
      );
    }

    await this.prisma.adminSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    await this.auditService.record({
      user: actor,
      action: 'AUTH_SESSION_REVOKED',
      entity: 'admin_sessions',
      entityId: sessionId,
      summary: `${actor.fullName} mencabut sesi perangkat aktif (${session.ipAddress || 'IP lokal'}).`,
      ipAddress,
    });

    return { revoked: true, id: sessionId };
  }

  private async issueSessionTokens(
    user: {
      id: string;
      email: string;
      fullName: string;
      role: string;
      avatarUrl: string | null;
    },
    ipAddress?: string,
    userAgent?: string,
  ): Promise<SessionResult> {
    const expiresIn =
      this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '20m';
    const refreshDays =
      this.configService.get<number>('JWT_REFRESH_EXPIRES_DAYS') || 7;

    const rawRefreshSecret = randomBytes(40).toString('hex');
    const refreshTokenHash = this.hashRefreshToken(rawRefreshSecret);
    const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

    const [accessToken, createdSession] = await Promise.all([
      this.jwtService.signAsync(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
        },
        {
          secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
          expiresIn: expiresIn as `${number}m`,
        },
      ),
      this.prisma.adminSession.create({
        data: {
          userId: user.id,
          refreshTokenHash,
          ipAddress: ipAddress?.slice(0, 64) ?? null,
          userAgent: userAgent?.slice(0, 500) ?? null,
          expiresAt,
        },
      }),
    ]);

    return {
      accessToken,
      refreshTokenCookie: `${createdSession.id}.${rawRefreshSecret}`,
      expiresIn,
      user,
    };
  }
}
