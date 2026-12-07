import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../../common/types/auth-user.interface';
import { MediaService } from './media.service';

@Controller('admin/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get('policy')
  async getPolicy() {
    return this.mediaService.getUploadPolicy();
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('folder') folder: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.mediaService.uploadFile(file, folder, user, req.ip);
  }

  @Get()
  async list(@Query('folder') folder?: string, @Query('limit') limit?: string) {
    return this.mediaService.listAssets(folder, limit ? Number(limit) : 40);
  }

  @Get('library')
  async library(
    @Query('q') q?: string,
    @Query('folder') folder?: string,
    @Query('type') type?: 'all' | 'image' | 'pdf' | 'video',
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    return this.mediaService.listLibrary({
      q,
      folder,
      type,
      skip: skip ? Number(skip) : 0,
      take: take ? Number(take) : 30,
    });
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.mediaService.deleteAsset(id, user, req.ip);
  }
}
