// ==============================================================
// orders.service.ts — إصلاح كامل
// ==============================================================
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  CreateOrderDto,
  UpdateOrderDto,
  AcceptOrderDto,
  RejectOrderDto,
  CancelOrderDto,
} from './dto/order.dto';
import { OrderStatus, ActivityAction, UserRole } from '@prisma/client';
import { AuthUser } from '../auth/interfaces/auth.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { JobOrdersService } from '../job-orders/job-orders.service';

// ============================================================
// آلة الحالة (State Machine) - جدول الانتقالات المسموح بها
// ============================================================
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.DRAFT]: [OrderStatus.PENDING_REVIEW],
  [OrderStatus.PENDING_REVIEW]: [OrderStatus.PENDING_QUOTATION, OrderStatus.REJECTED, OrderStatus.CANCELLED],
  [OrderStatus.PENDING_QUOTATION]: [OrderStatus.QUOTATION_SENT, OrderStatus.CANCELLED],
  [OrderStatus.QUOTATION_SENT]: [OrderStatus.ACCEPTED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
  [OrderStatus.ACCEPTED]: [OrderStatus.CONVERTED, OrderStatus.CANCELLED],
  [OrderStatus.REJECTED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.CONVERTED]: [],
  [OrderStatus.JO_CREATION_FAILED]: [OrderStatus.CONVERTED, OrderStatus.CANCELLED],
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobOrdersService: JobOrdersService,
  ) {}

  // ============================================================
  // Helper: التحقق من صحة انتقال الحالة
  // ============================================================
  private assertTransitionAllowed(
    currentStatus: OrderStatus,
    targetStatus: OrderStatus,
  ): void {
    const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(targetStatus)) {
      throw new BadRequestException(
        `لا يمكن الانتقال من حالة "${currentStatus}" إلى "${targetStatus}". الانتقالات المسموح بها: [${allowed.join(', ') || 'لا يوجد'}]`,
      );
    }
  }

  // ============================================================
  // Helper: جلب الطلب أو رمي NotFoundException
  // ============================================================
  private async findOrderOrThrow(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException(`الطلب بالمعرف "${orderId}" غير موجود`);
    }
    return order;
  }

  // ============================================================
  // 1. إنشاء طلب جديد
  // ============================================================
  async create(dto: CreateOrderDto, user: AuthUser) {
    const customer = await this.prisma.customer.findUnique({
      where: { userId: user.id },
    });
    if (!customer) {
      throw new ForbiddenException('لا يمكن إنشاء طلب: لا يوجد ملف عميل مرتبط بهذا الحساب');
    }

    return this.prisma.order.create({
      data: {
        orderNumber: `PAL-${Date.now()}`,
        customerId: customer.id,
        type: dto.type,
        status: OrderStatus.PENDING_REVIEW,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        deliveryAddress: dto.deliveryAddress,
        customerNotes: dto.customerNotes,
        version: 1,
      },
    });
  }

  // ============================================================
  // 2. جلب قائمة الطلبات (للعميل: طلباته فقط - للإدارة: الكل)
  // ============================================================
  async findAll(user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      const customer = await this.prisma.customer.findUnique({
        where: { userId: user.id },
      });
      if (!customer) return [];
      return this.prisma.order.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: 'desc' },
      });
    }
    return this.prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
  }

  // ============================================================
  // 3. جلب طلب واحد مع التحقق من ملكية العميل
  // ============================================================
  async findOne(orderId: string, user: AuthUser) {
    const order = await this.findOrderOrThrow(orderId);

    if (user.role === UserRole.CUSTOMER) {
      const customer = await this.prisma.customer.findUnique({
        where: { userId: user.id },
      });
      if (!customer || order.customerId !== customer.id) {
        throw new ForbiddenException('ليس لديك صلاحية الوصول لهذا الطلب');
      }
    }

    return order;
  }

  // ============================================================
  // 4. تحديث بيانات الطلب (فقط في حالة PENDING_REVIEW)
  // ============================================================
  async update(orderId: string, dto: UpdateOrderDto, user: AuthUser) {
    const order = await this.findOne(orderId, user);

    if (order.status !== OrderStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'لا يمكن تعديل الطلب بعد مغادرته حالة "قيد المراجعة"',
      );
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        ...(dto.scheduledAt && { scheduledAt: new Date(dto.scheduledAt) }),
        ...(dto.deliveryAddress && { deliveryAddress: dto.deliveryAddress }),
        ...(dto.customerNotes && { customerNotes: dto.customerNotes }),
      },
    });
  }

  // ============================================================
  // 5. قبول الطلب (PENDING_REVIEW → PENDING_QUOTATION) [إدارة]
  // ============================================================
  async accept(orderId: string, dto: AcceptOrderDto) {
    const order = await this.findOrderOrThrow(orderId);
    this.assertTransitionAllowed(order.status, OrderStatus.PENDING_QUOTATION);

    const updated = await this.prisma.order.updateMany({
      where: { id: orderId, version: dto.version },
      data: {
        status: OrderStatus.PENDING_QUOTATION,
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ConflictException(
        'فشل القبول: تم تعديل الطلب من جهة أخرى. يرجى تحديث البيانات والمحاولة مجدداً (Optimistic Lock Conflict)',
      );
    }

    await this.logActivity(orderId, ActivityAction.ACCEPT, 'تم قبول الطلب من قِبل الإدارة');
    return this.prisma.order.findUnique({ where: { id: orderId } });
  }

  // ============================================================
  // 5.5. تحويل الطلب إلى أمر تشغيل (The Engine Hook)
  // ============================================================
  async convertToJobOrder(orderId: string, branchId: string, version: number, user: AuthUser) {
    const order = await this.findOrderOrThrow(orderId);
    
    // يجب أن يكون الطلب في حالة تسمح بالتحويل
    if (order.status !== OrderStatus.ACCEPTED && order.status !== OrderStatus.QUOTATION_SENT) {
       throw new BadRequestException('الطلب ليس في حالة تسمح بتحويله لأمر تشغيل');
    }

    // 1. تشغيل محرك المهام لتوليد أوامر التشغيل والمهام الفرعية
    const jobOrder = await this.jobOrdersService.generateJobOrderFromOrder(orderId, branchId);

    // 2. تحديث حالة الطلب
    const updated = await this.prisma.order.updateMany({
      where: { id: orderId, version: version },
      data: {
        status: OrderStatus.CONVERTED,
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ConflictException('فشل التحويل: حدث تعارض في البيانات (Optimistic Lock).');
    }

    await this.logActivity(orderId, ActivityAction.ACCEPT, 'تم تحويل الطلب إلى أمر تشغيل وبدء التنفيذ', user.id);
    
    return { jobOrder, message: 'تم توليد أوامر التشغيل بنجاح' };
  }

  // ============================================================
  // 6. رفض الطلب (PENDING_REVIEW → REJECTED) [إدارة]
  // ============================================================
  async reject(orderId: string, dto: RejectOrderDto) {
    const order = await this.findOrderOrThrow(orderId);
    this.assertTransitionAllowed(order.status, OrderStatus.REJECTED);

    const updated = await this.prisma.order.updateMany({
      where: { id: orderId, version: dto.version },
      data: {
        status: OrderStatus.REJECTED,
        rejectionReason: dto.rejectionReason,
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ConflictException(
        'فشل الرفض: تم تعديل الطلب من جهة أخرى. يرجى تحديث البيانات والمحاولة مجدداً',
      );
    }

    await this.logActivity(orderId, ActivityAction.REJECT, `تم رفض الطلب: ${dto.rejectionReason}`);
    return this.prisma.order.findUnique({ where: { id: orderId } });
  }

  // ============================================================
  // 7. إلغاء الطلب [عميل أو إدارة]
  // ============================================================
  async cancel(orderId: string, dto: CancelOrderDto, user: AuthUser) {
    const order = await this.findOne(orderId, user);
    this.assertTransitionAllowed(order.status, OrderStatus.CANCELLED);

    const updated = await this.prisma.order.updateMany({
      where: { id: orderId, version: dto.version },
      data: {
        status: OrderStatus.CANCELLED,
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new ConflictException(
        'فشل الإلغاء: تم تعديل الطلب من جهة أخرى. يرجى تحديث البيانات والمحاولة مجدداً',
      );
    }

    await this.logActivity(orderId, ActivityAction.CANCEL, `تم إلغاء الطلب: ${dto.cancellationReason}`, user.id);
    return this.prisma.order.findUnique({ where: { id: orderId } });
  }

  // ============================================================
  // Helper: تسجيل نشاط في ActivityLog (Append-Only)
  // ============================================================
  private async logActivity(
    entityId: string,
    action: ActivityAction,
    description: string,
    actorId?: string,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: {
        actorId,
        action,
        entityType: 'order',
        entityId,
        metadata: { description },
      },
    });
  }
}
