import { IsString, IsOptional, IsEnum, IsUUID, IsNumber, Min } from 'class-validator';
import { PaymentType } from '@prisma/client';

export class CreatePaymentDto {
  @IsUUID('4', { message: 'معرف الطلب يجب أن يكون UUID صحيح' })
  orderId: string;

  @IsNumber({}, { message: 'المبلغ يجب أن يكون رقماً' })
  @Min(1, { message: 'المبلغ يجب أن يكون أكبر من صفر' })
  amount: number;

  @IsEnum(PaymentType, { message: 'نوع الدفع يجب أن يكون DEPOSIT أو FINAL أو REFUND' })
  type: PaymentType;

  @IsOptional()
  @IsString()
  gateway?: string; // defaults to "moyasar"
}

/**
 * يُستخدم داخلياً لمعالجة Webhook من ميسر
 */
export class MoyasarWebhookDto {
  id: string;
  status: string; // "paid" | "failed" | "refunded" | ...
  amount: number;
  currency: string;
  description: string;
  source: any;
  metadata: Record<string, any>;
}
