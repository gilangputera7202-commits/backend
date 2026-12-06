import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateMarkdownDocDto {
  @IsString()
  @MinLength(2)
  @MaxLength(220)
  title!: string;

  @IsOptional()
  @IsIn(['guide', 'api', 'tech'])
  tab?: 'guide' | 'api' | 'tech';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  groupName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  summary?: string;

  @IsString()
  @MinLength(5)
  content!: string;

  @IsOptional()
  @IsObject()
  openapiSpec?: Record<string, unknown>;
}

export class PatchMarkdownDocDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(220)
  title?: string;

  @IsOptional()
  @IsIn(['guide', 'api', 'tech'])
  tab?: 'guide' | 'api' | 'tech';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  groupName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  summary?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  content?: string;

  @IsOptional()
  @IsObject()
  openapiSpec?: Record<string, unknown>;
}
