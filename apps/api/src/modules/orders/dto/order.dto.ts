export { OrderStatus };
import { OrderType , OrderStatus} from '@prisma/client';
export { OrderType };
import { IsString, IsNotEmpty, IsOptional, IsDateString, IsNumber, IsEnum, IsArray } from 'class-validator';

// ==============================================================
// Enums
// ==============================================================




// ==============================================================
// 1. إنشاء وتحديث الطلب
// ==============================================================

export class CreateOrderDto {
  @IsEnum(OrderType, { message: 'نوع الطلب غير صالح' })
  @IsNotEmpty({ message: 'نوع الطلب مطلوب' })
  type: OrderType;

  @IsDateString({}, { message: 'تاريخ التوصيل يجب أن يكون بصيغة تاريخ صحيحة' })
  @IsOptional()
  scheduledAt?: string;

  @IsString({ message: 'عنوان التوصيل يجب أن يكون نصاً' })
  @IsOptional()
  deliveryAddress?: string;

  @IsString({ message: 'ملاحظات العميل يجب أن تكون نصاً' })
  @IsOptional()
  customerNotes?: string;

  @IsArray()
  @IsOptional()
  attachments?: string[];
}

export class UpdateOrderDto {
  @IsDateString({}, { message: 'تاريخ التوصيل يجب أن يكون بصيغة تاريخ صحيحة' })
  @IsOptional()
  scheduledAt?: string;

  @IsString({ message: 'عنوان التوصيل يجب أن يكون نصاً' })
  @IsOptional()
  deliveryAddress?: string;

  @IsString({ message: 'ملاحظات العميل يجب أن تكون نصاً' })
  @IsOptional()
  customerNotes?: string;
}

// ==============================================================
// 2. تغيير حالة الطلب (تتطلب Optimistic Locking)
// ==============================================================

export class AcceptOrderDto {
  @IsNumber({}, { message: 'رقم الإصدار (version) يجب أن يكون رقماً' })
  @IsNotEmpty({ message: 'رقم الإصدار مطلوب للحماية من التحديثات المتزامنة' })
  version: number;
}

export class RejectOrderDto {
  @IsString({ message: 'سبب الرفض يجب أن يكون نصاً' })
  @IsNotEmpty({ message: 'سبب الرفض مطلوب' })
  rejectionReason: string;

  @IsNumber({}, { message: 'رقم الإصدار (version) يجب أن يكون رقماً' })
  @IsNotEmpty({ message: 'رقم الإصدار مطلوب للحماية من التحديثات المتزامنة' })
  version: number;
}

export class CancelOrderDto {
  @IsString({ message: 'سبب الإلغاء يجب أن يكون نصاً' })
  @IsNotEmpty({ message: 'سبب الإلغاء مطلوب' })
  cancellationReason: string;

  @IsNumber({}, { message: 'رقم الإصدار (version) يجب أن يكون رقماً' })
  @IsNotEmpty({ message: 'رقم الإصدار مطلوب للحماية من التحديثات المتزامنة' })
  version: number;
}
