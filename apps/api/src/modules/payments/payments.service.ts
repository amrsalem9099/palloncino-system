import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { CreatePaymentDto, MoyasarWebhookDto } from './dto/payment.dto';
import { PaymentStatus, PaymentType } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly moyasarSecretKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.moyasarSecretKey = this.config.get<string>('MOYASAR_SECRET_KEY', '');
  }

  // ============================================================
  // 1. إنشاء سجل دفع جديد وتوليد رابط الدفع
  // ============================================================
  async createPayment(dto: CreatePaymentDto) {
    const order = await this.prisma.order.findUnique({ where: { id: dto.orderId } });
    if (!order) throw new NotFoundException('الطلب غير موجود');

    // إنشاء سجل الدفع في قاعدة البيانات
    const payment = await this.prisma.payment.create({
      data: {
        orderId: dto.orderId,
        amount: dto.amount,
        type: dto.type,
        gateway: dto.gateway || 'moyasar',
        status: PaymentStatus.PENDING_PAYMENT,
      }
    });

    // توليد رابط الدفع عبر Moyasar API
    const paymentSession = await this.initiateMoyasarPayment(payment.id, dto.amount, order.orderNumber);

    // تحديث سجل الدفع بمرجع البوابة
    if (paymentSession.gatewayRef) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { gatewayRef: paymentSession.gatewayRef }
      });
    }

    return {
      paymentId: payment.id,
      paymentUrl: paymentSession.paymentUrl,
      gatewayRef: paymentSession.gatewayRef,
    };
  }

  // ============================================================
  // 2. معالجة Webhook من ميسر (HMAC-verified)
  // ============================================================
  async handleMoyasarWebhook(payload: MoyasarWebhookDto, signature: string) {
    // التحقق من صحة التوقيع (HMAC-SHA256)
    if (this.moyasarSecretKey) {
      const isValid = this.verifyWebhookSignature(JSON.stringify(payload), signature);
      if (!isValid) {
        this.logger.warn('⚠️ Webhook signature verification FAILED — possible tampering');
        throw new BadRequestException('توقيع الـ Webhook غير صحيح');
      }
    }

    const gatewayRef = payload.id;

    // البحث عن سجل الدفع باستخدام gatewayRef
    const payment = await this.prisma.payment.findUnique({
      where: { gatewayRef }
    });

    if (!payment) {
      this.logger.warn(`Webhook received for unknown gatewayRef: ${gatewayRef}`);
      return { status: 'ignored', reason: 'payment not found' };
    }

    // تحديث حالة الدفع بناءً على حالة ميسر
    return this.prisma.$transaction(async (tx) => {
      let newStatus: PaymentStatus;

      switch (payload.status) {
        case 'paid':
          newStatus = PaymentStatus.FULLY_PAID;
          break;
        case 'failed':
          newStatus = PaymentStatus.PAYMENT_FAILED;
          break;
        case 'refunded':
          newStatus = PaymentStatus.REFUNDED;
          break;
        default:
          newStatus = PaymentStatus.PENDING_PAYMENT;
      }

      // تحديث سجل الدفع
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: newStatus,
          gatewayResponse: payload as any,
          webhookVerified: true,
        }
      });

      // إذا نجح الدفع، تحديث حالة الطلب الأب
      if (newStatus === PaymentStatus.FULLY_PAID) {
        await tx.order.update({
          where: { id: payment.orderId },
          data: {
            paymentStatus: PaymentStatus.FULLY_PAID,
            paidAmount: { increment: payment.amount },
          }
        });

        this.logger.log(`✅ Payment confirmed for order ${payment.orderId} — Amount: ${payment.amount}`);
      }

      if (newStatus === PaymentStatus.PAYMENT_FAILED) {
        await tx.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: PaymentStatus.PAYMENT_FAILED }
        });

        this.logger.warn(`❌ Payment FAILED for order ${payment.orderId}`);
      }

      return { status: 'processed', paymentStatus: newStatus };
    });
  }

  // ============================================================
  // 3. جلب مدفوعات الطلب
  // ============================================================
  async getPaymentsForOrder(orderId: string) {
    return this.prisma.payment.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ============================================================
  // 4. Moyasar API Integration (HTTP)
  // ============================================================
  private async initiateMoyasarPayment(
    paymentId: string,
    amount: number,
    orderNumber: string,
  ): Promise<{ paymentUrl: string; gatewayRef: string | null }> {
    // في بيئة الإنتاج: يتم استدعاء Moyasar REST API
    // POST https://api.moyasar.com/v1/invoices
    // مع Authorization: Basic base64(secret_key:)
    
    if (!this.moyasarSecretKey) {
      this.logger.warn('⚠️ MOYASAR_SECRET_KEY not set — returning mock payment URL');
      return {
        paymentUrl: `https://moyasar.com/pay/mock-${paymentId}`,
        gatewayRef: `mock-gw-${paymentId}`,
      };
    }

    try {
      const authHeader = Buffer.from(`${this.moyasarSecretKey}:`).toString('base64');
      
      const response = await fetch('https://api.moyasar.com/v1/invoices', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amount * 100), // الهللات
          currency: 'SAR',
          description: `Palloncino Order #${orderNumber}`,
          callback_url: this.config.get<string>('MOYASAR_CALLBACK_URL', 'https://api.palloncino.sa/api/v1/payments/webhook'),
          metadata: { paymentId, orderNumber },
        }),
      });

      const data = await response.json() as any;

      return {
        paymentUrl: data.url || `https://moyasar.com/pay/${data.id}`,
        gatewayRef: data.id || null,
      };
    } catch (error) {
      this.logger.error('Moyasar API Error:', error);
      return {
        paymentUrl: `https://moyasar.com/pay/error-${paymentId}`,
        gatewayRef: null,
      };
    }
  }

  // ============================================================
  // 5. التحقق من توقيع HMAC
  // ============================================================
  private verifyWebhookSignature(body: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', this.moyasarSecretKey)
      .update(body)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );
  }
}
