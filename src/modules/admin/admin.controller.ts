import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { AdminRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../../common/types/auth-user.interface';
import { AdminCmsService } from './admin.service';
import {
  CreateAchievementDto,
  CreateAdminUserDto,
  CreateBkkJobDto,
  CreateBkkPosterDto,
  CreateExtracurricularDto,
  CreateFacilityDto,
  CreateFaqDto,
  CreateGalleryDto,
  CreateMediaEmbedDto,
  CreateNewsDto,
  CreatePartnerDto,
  CreateProgramProjectDto,
  CreateTeacherDto,
  CreateTestimonialDto,
  PatchAchievementDto,
  PatchAdminUserDto,
  PatchAnnouncementDto,
  PatchBkkApplicationDto,
  PatchBkkJobDto,
  PatchBkkPosterDto,
  PatchExtracurricularDto,
  PatchFacilityDto,
  PatchFaqDto,
  PatchGalleryDto,
  PatchInquiryDto,
  PatchMediaEmbedDto,
  PatchNewsDto,
  PatchPartnerDto,
  PatchProgramDto,
  PatchProgramProjectDto,
  PatchTeacherDto,
  PatchTestimonialDto,
  UpdateSettingDto,
  UpsertAnnouncementDto,
} from './dto/admin.dto';

@Controller('admin')
export class AdminCmsController {
  constructor(private readonly adminService: AdminCmsService) {}

  // Overview KPIs - Accessible by all authenticated roles
  @Get('dashboard/stats')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  // 1. Announcements - Accessible by all editorial & unit roles
  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Get('announcements')
  listAnnouncements() {
    return this.adminService.listAnnouncements();
  }

  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Post('announcements')
  createAnnouncement(
    @Body() dto: UpsertAnnouncementDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createAnnouncement(dto, user, req.ip);
  }

  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Patch('announcements/:id')
  updateAnnouncement(
    @Param('id') id: string,
    @Body() dto: PatchAnnouncementDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateAnnouncement(id, dto, user, req.ip);
  }

  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Delete('announcements/:id')
  deleteAnnouncement(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteAnnouncement(id, user, req.ip);
  }

  // 2. Achievements - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('achievements')
  listAchievements() {
    return this.adminService.listAchievements();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('achievements')
  createAchievement(
    @Body() dto: CreateAchievementDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createAchievement(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('achievements/:id')
  updateAchievement(
    @Param('id') id: string,
    @Body() dto: PatchAchievementDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateAchievement(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('achievements/:id')
  deleteAchievement(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteAchievement(id, user, req.ip);
  }

  // 3. News - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('news')
  listNews() {
    return this.adminService.listNews();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('news')
  createNews(
    @Body() dto: CreateNewsDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createNews(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('news/:id')
  updateNews(
    @Param('id') id: string,
    @Body() dto: PatchNewsDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateNews(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('news/:id')
  deleteNews(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteNews(id, user, req.ip);
  }

  // 4. Programs & Student Projects - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('programs')
  listPrograms() {
    return this.adminService.listPrograms();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('programs/:id')
  updateProgram(
    @Param('id') id: string,
    @Body() dto: PatchProgramDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateProgram(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('program-projects')
  listProgramProjects(@Query('programId') programId?: string) {
    return this.adminService.listProgramProjects(programId);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('program-projects')
  createProgramProject(
    @Body() dto: CreateProgramProjectDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createProgramProject(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('program-projects/:id')
  updateProgramProject(
    @Param('id') id: string,
    @Body() dto: PatchProgramProjectDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateProgramProject(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('program-projects/:id')
  deleteProgramProject(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteProgramProject(id, user, req.ip);
  }

  // 5. BKK Jobs & Applications - SUPER_ADMIN & BKK_OFFICER
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Get('bkk-jobs')
  listBkkJobs() {
    return this.adminService.listBkkJobs();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Post('bkk-jobs')
  createBkkJob(
    @Body() dto: CreateBkkJobDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createBkkJob(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Patch('bkk-jobs/:id')
  updateBkkJob(
    @Param('id') id: string,
    @Body() dto: PatchBkkJobDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateBkkJob(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Delete('bkk-jobs/:id')
  deleteBkkJob(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteBkkJob(id, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Get('bkk-applications')
  listBkkApplications(@Query('jobId') jobId?: string) {
    return this.adminService.listBkkApplications(jobId);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Patch('bkk-applications/:id')
  updateBkkApplication(
    @Param('id') id: string,
    @Body() dto: PatchBkkApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateBkkApplication(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Delete('bkk-applications/:id')
  deleteBkkApplication(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteBkkApplication(id, user, req.ip);
  }

  // 5b. BKK Job Posters (4-10 Showcase) - SUPER_ADMIN & BKK_OFFICER
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Get('bkk-posters')
  listBkkPosters() {
    return this.adminService.listBkkPosters();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Post('bkk-posters')
  createBkkPoster(
    @Body() dto: CreateBkkPosterDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createBkkPoster(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Patch('bkk-posters/:id')
  updateBkkPoster(
    @Param('id') id: string,
    @Body() dto: PatchBkkPosterDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateBkkPoster(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.BKK_OFFICER)
  @Delete('bkk-posters/:id')
  deleteBkkPoster(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteBkkPoster(id, user, req.ip);
  }

  // 5c. Reusable Media Embeds (Instagram/YouTube/TikTok/Video) - All admin roles can read/create/edit
  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Get('embeds')
  listMediaEmbeds() {
    return this.adminService.listMediaEmbeds();
  }

  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Post('embeds')
  createMediaEmbed(
    @Body() dto: CreateMediaEmbedDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createMediaEmbed(dto, user, req.ip);
  }

  @Roles(
    AdminRole.SUPER_ADMIN,
    AdminRole.HUMAS_EDITOR,
    AdminRole.BKK_OFFICER,
    AdminRole.SPMB_PANITIA,
  )
  @Patch('embeds/:id')
  updateMediaEmbed(
    @Param('id') id: string,
    @Body() dto: PatchMediaEmbedDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateMediaEmbed(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.BKK_OFFICER)
  @Delete('embeds/:id')
  deleteMediaEmbed(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteMediaEmbed(id, user, req.ip);
  }

  // 6. Teachers & Staff - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('teachers')
  listTeachers() {
    return this.adminService.listTeachers();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('teachers')
  createTeacher(
    @Body() dto: CreateTeacherDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createTeacher(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('teachers/:id')
  updateTeacher(
    @Param('id') id: string,
    @Body() dto: PatchTeacherDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateTeacher(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('teachers/:id')
  deleteTeacher(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteTeacher(id, user, req.ip);
  }

  // 7. Facilities - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('facilities')
  listFacilities() {
    return this.adminService.listFacilities();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('facilities')
  createFacility(
    @Body() dto: CreateFacilityDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createFacility(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('facilities/:id')
  updateFacility(
    @Param('id') id: string,
    @Body() dto: PatchFacilityDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateFacility(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('facilities/:id')
  deleteFacility(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteFacility(id, user, req.ip);
  }

  // 8. Extracurriculars - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('extracurriculars')
  listExtracurriculars() {
    return this.adminService.listExtracurriculars();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('extracurriculars')
  createExtracurricular(
    @Body() dto: CreateExtracurricularDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createExtracurricular(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('extracurriculars/:id')
  updateExtracurricular(
    @Param('id') id: string,
    @Body() dto: PatchExtracurricularDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateExtracurricular(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('extracurriculars/:id')
  deleteExtracurricular(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteExtracurricular(id, user, req.ip);
  }

  // 9. Galleries - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('galleries')
  listGalleries() {
    return this.adminService.listGalleries();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('galleries')
  createGallery(
    @Body() dto: CreateGalleryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createGallery(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('galleries/:id')
  updateGallery(
    @Param('id') id: string,
    @Body() dto: PatchGalleryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateGallery(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('galleries/:id')
  deleteGallery(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteGallery(id, user, req.ip);
  }

  // 10. Testimonials - SUPER_ADMIN & HUMAS_EDITOR
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Get('testimonials')
  listTestimonials() {
    return this.adminService.listTestimonials();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Post('testimonials')
  createTestimonial(
    @Body() dto: CreateTestimonialDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createTestimonial(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Patch('testimonials/:id')
  updateTestimonial(
    @Param('id') id: string,
    @Body() dto: PatchTestimonialDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateTestimonial(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR)
  @Delete('testimonials/:id')
  deleteTestimonial(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteTestimonial(id, user, req.ip);
  }

  // 11. Industry Partners - SUPER_ADMIN, HUMAS_EDITOR & BKK_OFFICER
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.BKK_OFFICER)
  @Get('partners')
  listPartners() {
    return this.adminService.listPartners();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.BKK_OFFICER)
  @Post('partners')
  createPartner(
    @Body() dto: CreatePartnerDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createPartner(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.BKK_OFFICER)
  @Patch('partners/:id')
  updatePartner(
    @Param('id') id: string,
    @Body() dto: PatchPartnerDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updatePartner(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.BKK_OFFICER)
  @Delete('partners/:id')
  deletePartner(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deletePartner(id, user, req.ip);
  }

  // 12. FAQs - SUPER_ADMIN, HUMAS_EDITOR & SPMB_PANITIA
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Get('faqs')
  listFaqs() {
    return this.adminService.listFaqs();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Post('faqs')
  createFaq(
    @Body() dto: CreateFaqDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createFaq(dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Patch('faqs/:id')
  updateFaq(
    @Param('id') id: string,
    @Body() dto: PatchFaqDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateFaq(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Delete('faqs/:id')
  deleteFaq(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteFaq(id, user, req.ip);
  }

  // 13. Contact Inquiries - SUPER_ADMIN, HUMAS_EDITOR & SPMB_PANITIA
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Get('inquiries')
  listInquiries() {
    return this.adminService.listInquiries();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Patch('inquiries/:id')
  updateInquiry(
    @Param('id') id: string,
    @Body() dto: PatchInquiryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateInquiry(id, dto, user, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.HUMAS_EDITOR, AdminRole.SPMB_PANITIA)
  @Delete('inquiries/:id')
  deleteInquiry(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteInquiry(id, user, req.ip);
  }

  // 14. School Settings - Read by all roles, Write by SUPER_ADMIN & SPMB_PANITIA
  @Get('settings')
  listSettings() {
    return this.adminService.listSettings();
  }

  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SPMB_PANITIA)
  @Put('settings/:key')
  updateSetting(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateSetting(key, dto, user, req.ip);
  }

  // 15. Operators (SUPER_ADMIN Only)
  @Roles(AdminRole.SUPER_ADMIN)
  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @Roles(AdminRole.SUPER_ADMIN)
  @Post('users')
  createUser(
    @Body() dto: CreateAdminUserDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.createUser(dto, actor, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN)
  @Patch('users/:id')
  updateUser(
    @Param('id') id: string,
    @Body() dto: PatchAdminUserDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.updateUser(id, dto, actor, req.ip);
  }

  @Roles(AdminRole.SUPER_ADMIN)
  @Delete('users/:id')
  deleteUser(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.adminService.deleteUser(id, actor, req.ip);
  }

  // 16. Audit Logs - Accessible by all authenticated roles for transparency
  @Get('audit-logs')
  listAuditLogs(@Query('limit') limit?: string) {
    return this.adminService.listAuditLogs(limit ? Number(limit) : 60);
  }
}
