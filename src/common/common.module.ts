import { Global, Module } from '@nestjs/common';
import { AuditService } from './services/audit.service';
import { AppCacheService } from './services/cache.service';

@Global()
@Module({
  providers: [AppCacheService, AuditService],
  exports: [AppCacheService, AuditService],
})
export class CommonModule {}
