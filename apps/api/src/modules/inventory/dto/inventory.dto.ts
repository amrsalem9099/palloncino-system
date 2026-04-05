import { IsString, IsOptional, IsBoolean, IsNumber, IsUUID, Min } from 'class-validator';

export class CreateInventoryItemDto {
  @IsString({ message: 'اسم العنصر مطلوب' })
  title: string;

  @IsOptional()
  @IsString()
  titleEn?: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber({}, { message: 'سعر الشراء يجب أن يكون رقماً' })
  @Min(0)
  purchasePrice: number;

  @IsNumber({}, { message: 'سعر البيع يجب أن يكون رقماً' })
  @Min(0)
  salePrice: number;

  @IsNumber({}, { message: 'الكمية الابتدائية يجب أن تكون رقماً' })
  @Min(0)
  quantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minQuantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsUUID('4', { message: 'معرف الفرع يجب أن يكون UUID صحيح' })
  branchId: string;
}

export class UpdateInventoryItemDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  titleEn?: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  purchasePrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  salePrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minQuantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AddStockDto {
  @IsNumber({}, { message: 'الكمية يجب أن تكون رقماً' })
  @Min(1, { message: 'الكمية المضافة يجب أن تكون أكثر من صفر' })
  quantity: number;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ReserveStockDto {
  @IsNumber({}, { message: 'الكمية يجب أن تكون رقماً' })
  @Min(1, { message: 'الكمية المحجوزة يجب أن تكون أكثر من صفر' })
  quantity: number;

  @IsOptional()
  @IsUUID('4')
  jobOrderId?: string;

  @IsOptional()
  @IsUUID('4')
  taskId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ActionStockDto {
  @IsNumber({}, { message: 'الكمية يجب أن تكون رقماً' })
  @Min(1, { message: 'الكمية يجب أن تكون أكثر من صفر' })
  quantity: number;

  @IsOptional()
  @IsUUID('4')
  jobOrderId?: string;

  @IsOptional()
  @IsUUID('4')
  taskId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
