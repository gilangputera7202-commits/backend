import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { mkdirSync } from 'fs';
import helmet from 'helmet';
import { resolve } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('SMKMarhasAPI');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);

  const port = configService.get<number>('PORT') || 4000;
  const apiPrefix = configService.get<string>('API_PREFIX') || 'api/v1';
  const uploadDir =
    configService.get<string>('UPLOAD_DIR') || './storage/uploads';
  const corsOriginsRaw =
    configService.get<string>('CORS_ORIGINS') || 'http://localhost:3000';

  const allowedOrigins = corsOriginsRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  // Ensure upload storage folder exists on startup
  const resolvedUploadDir = resolve(process.cwd(), uploadDir);
  mkdirSync(resolvedUploadDir, { recursive: true });

  app.set('trust proxy', 1);

  // HTTP Security Headers (allow cross-origin image loading for /uploads & Swagger UI assets on /docs)
  const defaultHelmet = helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
  const docsHelmet = helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://unpkg.com',
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://unpkg.com',
          'https://fonts.googleapis.com',
        ],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        connectSrc: ["'self'", 'https:', 'http:'],
      },
    },
  });

  const docsRoutePath = `/${apiPrefix}/docs`;
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === docsRoutePath || req.path === `${docsRoutePath}/`) {
      docsHelmet(req, res, next);
      return;
    }
    defaultHelmet(req, res, next);
  });

  // Redirect root backend URL directly to Interactive OpenAPI Swagger UI
  const expressApp = app.getHttpAdapter().getInstance();
  for (const redirectPath of ['/', '/api', `/${apiPrefix}`, '/docs', '/swagger']) {
    expressApp.get(redirectPath, (_req: Request, res: Response) => {
      res.redirect(302, docsRoutePath);
    });
  }

  app.use(cookieParser());

  // Strict CORS Whitelist + HttpOnly Cookie Support
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(
        new Error(`Origin ${origin} tidak diizinkan oleh kebijakan CORS.`),
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  // Strict Input Validation & Mass-Assignment Protection
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Serve local/VPS media uploads with immutable cache headers
  app.useStaticAssets(resolvedUploadDir, {
    prefix: '/uploads/',
    maxAge: '365d',
    immutable: true,
  });

  app.setGlobalPrefix(apiPrefix);
  app.enableShutdownHooks();

  await app.listen(port, '0.0.0.0');
  logger.log(
    `🚀 SMK Marhas Backend API berjalan aman di http://localhost:${port}/${apiPrefix}`,
  );
}

void bootstrap();
