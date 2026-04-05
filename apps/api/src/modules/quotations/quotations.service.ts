// ==============================================================
// quotations.service.ts — إصلاح كامل لمطابقة السكيما
// ==============================================================
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { CreateQuotationDto } from './dto/quotation.dto';
import { ActivityAction, OrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // ============================================================
  // 1. إنشاء عرض السعر
  // ============================================================
  async create(dto: CreateQuotationDto, actorId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    });

    if (!order) {
      throw new NotFoundException(`الطلب بالمعرف "${dto.orderId}" غير موجود`);
    }

    if (order.status !== OrderStatus.PENDING_QUOTATION) {
      throw new BadRequestException(
        'لا يمكن إنشاء عرض سعر إلا للطلبات في حالة PENDING_QUOTATION',
      );
    }

    // حساب المجاميع
    const subtotal = dto.lines.reduce(
      (sum, line) => sum + line.unitPrice * line.quantity,
      0,
    );
    const total = subtotal - (dto.discount ?? 0);

    return this.prisma.quotation.create({
      data: {
        orderId: dto.orderId,
        title: dto.title ?? 'عرض سعر',
        notes: dto.notes,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        subtotal,
        discount: dto.discount ?? 0,
        total,
        createdById: actorId,
        lines: {
          create: dto.lines.map((line) => ({
            title: line.itemNameSnapshot,
            description: line.notes,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            totalPrice: line.unitPrice * line.quantity,
          })),
        },
      },
      include: { lines: true },
    });
  }

  // ============================================================
  // 2. تحديث عرض السعر (قبل الإرسال)
  // ============================================================
  async update(
    quotationId: string,
    data: { title?: string; notes?: string; discount?: number; validUntil?: string },
  ) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
    });

    if (!quotation) {
      throw new NotFoundException(`عرض السعر "${quotationId}" غير موجود`);
    }

    if (quotation.isFinal) {
      throw new BadRequestException('لا يمكن تعديل عرض سعر نهائي');
    }

    return this.prisma.quotation.update({
      where: { id: quotationId },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.notes && { notes: data.notes }),
        ...(data.discount !== undefined && { discount: data.discount }),
        ...(data.validUntil && { validUntil: new Date(data.validUntil) }),
      },
      include: { lines: true },
    });
  }

  // ============================================================
  // 3. إرسال عرض السعر للعميل (isFinal = true → الطلب → QUOTATION_SENT)
  // ============================================================
  async send(quotationId: string, actorId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { order: true },
    });

    if (!quotation) {
      throw new NotFoundException(`عرض السعر "${quotationId}" غير موجود`);
    }

    if (quotation.isFinal) {
      throw new BadRequestException('هذا العرض قد تم إرساله مسبقاً');
    }

    return this.prisma.$transaction(async (tx) => {
      // تأكيد إرسال العرض
      const sent = await tx.quotation.update({
        where: { id: quotationId },
        data: { isFinal: true },
        include: { lines: true },
      });

      // تحديث حالة الطلب → QUOTATION_SENT
      await tx.order.update({
        where: { id: quotation.orderId },
        data: {
          status: OrderStatus.QUOTATION_SENT,
          version: { increment: 1 },
        },
      });

      await tx.activityLog.create({
        data: {
          actorId,
          action: ActivityAction.STATUS_CHANGE,
          entityType: 'quotation',
          entityId: quotationId,
          metadata: { description: 'تم إرسال عرض السعر للعميل' },
        },
      });

      return sent;
    });
  }

  // ============================================================
  // 4. قبول عرض السعر (العميل → الطلب → ACCEPTED)
  // ============================================================
  async approve(quotationId: string, customerId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { order: true },
    });

    if (!quotation) {
      throw new NotFoundException(`عرض السعر "${quotationId}" غير موجود`);
    }

    if (quotation.order.customerId !== customerId) {
      throw new BadRequestException('ليس لديك صلاحية قبول هذا العرض');
    }

    if (!quotation.isFinal) {
      throw new BadRequestException('لا يمكن قبول عرض سعر لم يتم إرساله بعد');
    }

    if (quotation.order.status !== OrderStatus.QUOTATION_SENT) {
      throw new BadRequestException('حالة الطلب لا تسمح بقبول العرض حالياً');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: quotation.orderId },
        data: {
          status: OrderStatus.ACCEPTED,
          acceptedAt: new Date(),
          version: { increment: 1 },
        },
      });

      await tx.activityLog.create({
        data: {
          actorId: customerId,
          action: ActivityAction.ACCEPT,
          entityType: 'quotation',
          entityId: quotationId,
          metadata: { description: 'تم قبول عرض السعر من قِبل العميل' },
        },
      });

      return tx.quotation.findUnique({
        where: { id: quotationId },
        include: { lines: true },
      });
    });
  }

  // ============================================================
  // 5. رفض عرض السعر (العميل → الطلب → REJECTED)
  // ============================================================
  async reject(quotationId: string, customerId: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { order: true },
    });

    if (!quotation) {
      throw new NotFoundException(`عرض السعر "${quotationId}" غير موجود`);
    }

    if (quotation.order.customerId !== customerId) {
      throw new BadRequestException('ليس لديك صلاحية رفض هذا العرض');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: quotation.orderId },
        data: {
          status: OrderStatus.REJECTED,
          version: { increment: 1 },
        },
      });

      await tx.activityLog.create({
        data: {
          actorId: customerId,
          action: ActivityAction.REJECT,
          entityType: 'quotation',
          entityId: quotationId,
          metadata: { description: 'تم رفض عرض السعر من قِبل العميل' },
        },
      });

      return tx.quotation.findUnique({
        where: { id: quotationId },
        include: { lines: true },
      });
    });
  }

  // ============================================================
  // 6. جلب عروض السعر الخاصة بطلب معين
  // ============================================================
  async findByOrder(orderId: string) {
    return this.prisma.quotation.findMany({
      where: { orderId },
      include: { lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
