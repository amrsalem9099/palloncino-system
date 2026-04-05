import { IsString, IsNotEmpty, IsOptional, IsNumber, Min, IsArray, ValidateNested, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';

// ==============================================================
// عنصر من عرض السعر
// ==============================================================
export class CreateQuotationLineDto {
  @IsString()
  @IsNotEmpty({ message: 'عنوان البند مطلوب' })
  itemNameSnapshot: string; // يُخزَّن في Quotation Line كـ title

  @IsString()
  @IsOptional()
  notes?: string;

  @IsNumber()
  @Min(1)
  @IsNotEmpty({ message: 'الكمية مطلوبة' })
  quantity: number;

  @IsNumber()
  @Min(0)
  @IsNotEmpty({ message: 'السعر مطلوب' })
  unitPrice: number;
}

// ==============================================================
// إنشاء عرض السعر
// ==============================================================
export class CreateQuotationDto {
  @IsString()
  @IsNotEmpty({ message: 'معرف الطلب إلزامي' })
  orderId: string;

  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  @IsOptional()
  validUntil?: string;

  @IsNumber()
  @IsOptional()
  discount?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuotationLineDto)
  @IsNotEmpty({ message: 'يجب وجود بند واحد على الأقل' })
  lines: CreateQuotationLineDto[];
}
