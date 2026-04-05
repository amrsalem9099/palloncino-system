import { IsString, IsOptional, IsBoolean, IsNumber, IsArray, ValidateNested, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class TemplateItemDto {
  @IsUUID('4', { message: 'يجب أن يكون المعرف بصيغة UUID' })
  catalogItemId: string;

  @IsNumber({}, { message: 'الكمية يجب أن تكون رقماً' })
  quantity: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateTemplateDto {
  @IsString({ message: 'اسم القالب مطلوب' })
  title: string;

  @IsOptional()
  @IsString()
  titleEn?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString({ message: 'المناسبة (Occasion) مطلوبة' })
  occasion: string;

  @IsNumber({}, { message: 'السعر قبل الخصم يجب أن يكون رقماً' })
  priceBeforeDisc: number;

  @IsNumber({}, { message: 'السعر بعد الخصم يجب أن يكون رقماً' })
  priceAfterDisc: number;

  @IsOptional()
  @IsString()
  coverImage?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateItemDto)
  items?: TemplateItemDto[];
}

export class UpdateTemplateDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  titleEn?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  occasion?: string;

  @IsOptional()
  @IsNumber()
  priceBeforeDisc?: number;

  @IsOptional()
  @IsNumber()
  priceAfterDisc?: number;

  @IsOptional()
  @IsString()
  coverImage?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateItemDto)
  items?: TemplateItemDto[];
}
