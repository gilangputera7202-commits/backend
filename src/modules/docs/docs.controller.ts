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
import type { Request, Response } from 'express';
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
  @Get()
  getSwaggerUi(@Res() res: Response) {
    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SMK Marhas Margahayu API - Swagger OpenAPI 3.1</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
    .swagger-ui .topbar { background-color: #0b2340; padding: 12px 20px; }
    .swagger-ui .topbar .download-url-wrapper { display: none; }
    .marhas-banner { background: #0b2340; color: #fff; padding: 14px 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid rgba(255,255,255,0.12); }
    .marhas-banner h1 { margin: 0; font-size: 16px; font-weight: 700; letter-spacing: -0.01em; }
    .marhas-banner p { margin: 2px 0 0; font-size: 12px; color: #cbd5e1; }
    .marhas-banner a { color: #0b2340; background: #fff; text-decoration: none; font-size: 12px; font-weight: 600; padding: 7px 14px; border-radius: 999px; }
  </style>
</head>
<body>
  <div class="marhas-banner">
    <div>
      <h1>SMK Marhas Margahayu - OpenAPI 3.1 Swagger UI</h1>
      <p>Dokumentasi interaktif REST API Publik &amp; Admin CMS</p>
    </div>
    <a href="/api/v1/docs/openapi.json" target="_blank" rel="noopener">Unduh openapi.json</a>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
  <script>
    window.addEventListener('load', function () {
      window.ui = SwaggerUIBundle({
        url: '/api/v1/docs/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'BaseLayout'
      });
    });
  </script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(html);
  }

  @Public()
  @Get('openapi.json')
  getOpenApiJson(@Req() req: Request, @Res() res: Response) {
    const spec = this.docsService.getOpenApiSpec() as {
      servers?: Array<{ url: string; description: string }>;
      [key: string]: unknown;
    };
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = req.get('host');
    const dynamicServers = host
      ? [
          {
            url: `${proto}://${host}/api/v1`,
            description: 'Active Server',
          },
          ...(spec.servers || []).filter((s) => !s.url.includes(host)),
        ]
      : spec.servers;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).json({ ...spec, servers: dynamicServers });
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
