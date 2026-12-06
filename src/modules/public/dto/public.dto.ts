import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreatePublicInquiryDto {
  @IsString()
  @MinLength(2, { message: 'Nama depan minimal 2 karakter.' })
  @MaxLength(100)
  firstName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsEmail({}, { message: 'Alamat email tidak valid.' })
  @MaxLength(191)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @IsString()
  @MinLength(8, { message: 'Isi pesan minimal 8 karakter.' })
  @MaxLength(3000)
  message!: string;

  // Honeypot anti-bot field (must stay empty)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export class CreateBkkApplicationDto {
  @IsString()
  @MinLength(2, { message: 'Nama lengkap minimal 2 karakter.' })
  @MaxLength(160)
  applicantName!: string;

  @IsString()
  @MinLength(8, { message: 'Nomor WhatsApp minimal 8 digit.' })
  @MaxLength(40)
  whatsapp!: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid.' })
  @MaxLength(191)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  batchClass?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  major!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  portfolioUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  coverNote?: string;

  // Honeypot anti-bot field
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export class RecordAnalyticsHitDto {
  @IsString()
  @IsIn(['page_views', 'news_reads', 'bkk_views', 'spmb_clicks'])
  metricKey!: 'page_views' | 'news_reads' | 'bkk_views' | 'spmb_clicks';
}
