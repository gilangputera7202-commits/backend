import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../types/auth-user.interface';

export interface CreateAuditParams {
  user?: AuthenticatedUser;
  actorEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(params: CreateAuditParams): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: params.user?.id ?? null,
          actorEmail: params.user?.email ?? params.actorEmail ?? null,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId ?? null,
          summary: params.summary.slice(0, 500),
          metadata: params.metadata,
          ipAddress: params.ipAddress?.slice(0, 64) ?? null,
          userAgent: params.userAgent?.slice(0, 500) ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(
        `Gagal mencatat audit log [${params.action} ${params.entity}]: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
