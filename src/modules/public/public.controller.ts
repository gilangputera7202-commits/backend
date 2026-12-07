import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { memoryStorage } from 'multer';
import { Public } from '../../common/decorators/public.decorator';
import {
  CreateBkkApplicationDto,
  CreatePublicInquiryDto,
  RecordAnalyticsHitDto,
} from './dto/public.dto';
import { PublicService } from './public.service';

@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('home')
  getHome() {
    return this.publicService.getHomeData();
  }

  @Get('settings')
  getSettings() {
    return this.publicService.getSettings();
  }

  @Get('sitemap-data')
  getSitemapData() {
    return this.publicService.getSitemapData();
  }

  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('search')
  globalSearch(@Query('q') q?: string) {
    return this.publicService.globalSearch(q);
  }

  @Throttle({ default: { limit: 45, ttl: 60000 } })
  @Post('analytics/hit')
  recordAnalyticsHit(@Body() dto: RecordAnalyticsHitDto) {
    return this.publicService.recordAnalyticsHit(dto.metricKey);
  }

  @Get('announcements')
  getAnnouncements(
    @Query('category') category?: string,
    @Query('q') q?: string,
  ) {
    return this.publicService.getAnnouncements(category, q);
  }

  @Get('announcements/:slug')
  getAnnouncementBySlug(@Param('slug') slug: string) {
    return this.publicService.getAnnouncementBySlug(slug);
  }

  @Get('achievements')
  getAchievements(
    @Query('level') level?: string,
    @Query('year') year?: string,
    @Query('programSlug') programSlug?: string,
    @Query('q') q?: string,
  ) {
    return this.publicService.getAchievements({ level, year, programSlug, q });
  }

  @Get('achievements/:slug')
  getAchievementBySlug(@Param('slug') slug: string) {
    return this.publicService.getAchievementBySlug(slug);
  }

  @Get('news')
  getNews(
    @Query('category') category?: string,
    @Query('sort') sort?: string,
    @Query('q') q?: string,
  ) {
    return this.publicService.getNews(category, sort, q);
  }

  @Get('news/:slug')
  getNewsBySlug(@Param('slug') slug: string) {
    return this.publicService.getNewsBySlug(slug);
  }

  @Get('programs')
  getPrograms() {
    return this.publicService.getPrograms();
  }

  @Get('programs/:slug')
  getProgramBySlug(@Param('slug') slug: string) {
    return this.publicService.getProgramBySlug(slug);
  }

  @Get('bkk-posters')
  getBkkPosters() {
    return this.publicService.getBkkPosters();
  }

  @Get('embeds')
  getMediaEmbeds(@Query('page') page?: string) {
    return this.publicService.getMediaEmbeds(page);
  }

  @Get('bkk-jobs')
  getBkkJobs(
    @Query('major') major?: string,
    @Query('jobType') jobType?: string,
    @Query('cityTag') cityTag?: string,
    @Query('q') q?: string,
  ) {
    return this.publicService.getBkkJobs({ major, jobType, cityTag, q });
  }

  @Get('bkk-jobs/:slug')
  getBkkJobBySlug(@Param('slug') slug: string) {
    return this.publicService.getBkkJobBySlug(slug);
  }

  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @Post('bkk-jobs/:slugOrId/apply')
  @UseInterceptors(
    FileInterceptor('cvFile', {
      storage: memoryStorage(),
      limits: { fileSize: 3 * 1024 * 1024 },
    }),
  )
  applyBkkJob(
    @Param('slugOrId') slugOrId: string,
    @Body() dto: CreateBkkApplicationDto,
    @UploadedFile() cvFile?: Express.Multer.File,
  ) {
    return this.publicService.applyBkkJob(slugOrId, dto, cvFile);
  }

  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Get('bkk-applications/track')
  trackBkkApplication(
    @Query('code') code?: string,
    @Query('whatsapp') whatsapp?: string,
  ) {
    return this.publicService.trackBkkApplication(code, whatsapp);
  }

  @Get('teachers')
  getTeachers() {
    return this.publicService.getTeachers();
  }

  @Get('teachers/:slug')
  getTeacherBySlug(@Param('slug') slug: string) {
    return this.publicService.getTeacherBySlug(slug);
  }

  @Get('facilities')
  getFacilities(@Query('category') category?: string) {
    return this.publicService.getFacilities(category);
  }

  @Get('extracurriculars')
  getExtracurriculars() {
    return this.publicService.getExtracurriculars();
  }

  @Get('extracurriculars/:slug')
  getExtracurricularBySlug(@Param('slug') slug: string) {
    return this.publicService.getExtracurricularBySlug(slug);
  }

  @Get('galleries')
  getGalleries(@Query('category') category?: string) {
    return this.publicService.getGalleries(category);
  }

  @Get('testimonials')
  getTestimonials() {
    return this.publicService.getTestimonials();
  }

  @Get('partners')
  getPartners() {
    return this.publicService.getPartners();
  }

  @Get('faqs')
  getFaqs() {
    return this.publicService.getFaqs();
  }

  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @Post('inquiries')
  submitInquiry(@Body() dto: CreatePublicInquiryDto, @Req() req: Request) {
    return this.publicService.submitInquiry(dto, req.ip);
  }
}
