import { Controller, Get, Module } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      database: 'mysql-connected',
      uptimeSeconds: Math.round(process.uptime()),
      service: 'smk-marhas-api',
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
