import { Module } from '@nestjs/common';
import { AdminCmsController } from './admin.controller';
import { AdminCmsService } from './admin.service';

@Module({
  controllers: [AdminCmsController],
  providers: [AdminCmsService],
})
export class AdminCmsModule {}
