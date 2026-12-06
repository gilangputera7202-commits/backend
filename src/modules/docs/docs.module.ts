import { Module } from '@nestjs/common';
import { AdminDocsController, PublicDocsController } from './docs.controller';
import { DocsService } from './docs.service';

@Module({
  controllers: [PublicDocsController, AdminDocsController],
  providers: [DocsService],
})
export class DocsModule {}
