import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminRole } from '@prisma/client';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../../common/types/auth-user.interface';
import { DocsService } from './docs.service';
import { CreateMarkdownDocDto, PatchMarkdownDocDto } from './dto/docs.dto';

@Controller('docs')
export class PublicDocsController {
  constructor(private readonly docsService: DocsService) {}

  @Public()
  @Get('openapi.json')
  getOpenApiJson(@Res() res: Response) {
    const spec = this.docsService.getOpenApiSpec();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).json(spec);
  }
}

@Controller('admin/docs')
export class AdminDocsController {
  constructor(private readonly docsService: DocsService) {}

  @Get()
  list(@Query('tab') tab?: string, @Query('q') q?: string) {
    return this.docsService.listDocs(tab, q);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body()
    body: {
      title?: string;
      tab?: string;
      groupName?: string;
      summary?: string;
      openapiSpec?: string;
    },
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.docsService.uploadDocFile(file, body, user, req.ip);
  }

  @Post('markdown')
  createMarkdown(
    @Body() dto: CreateMarkdownDocDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.docsService.createMarkdownDoc(dto, user, req.ip);
  }

  @Get(':id/raw')
  async downloadRaw(@Param('id') id: string, @Res() res: Response) {
    const doc = await this.docsService.getDocRaw(id);
    const filename = doc.slug ? `${doc.slug}.md` : 'documentation.md';
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
    );
    res.status(200).send(doc.content);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: PatchMarkdownDocDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.docsService.updateDoc(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.docsService.deleteDoc(id, user, req.ip);
  }
}
