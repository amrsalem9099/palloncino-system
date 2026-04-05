import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JobOrderStatus, ExecutionType, TaskType, TaskStatus } from '@prisma/client';
import { SchedulingService } from '../notifications/scheduling.service';

@Injectable()
export class JobOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedulingService: SchedulingService,
  ) {}

  /**
   * محرك التوليد الآلي (Task Auto-generation Engine)
   */
  async generateJobOrderFromOrder(orderId: string, branchId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    });

    if (!order) throw new NotFoundException('الطلب غير موجود');

    const jobOrder = await this.prisma.$transaction(async (tx) => {
      // 1. توليد أمر التشغيل
      const executionType: ExecutionType = order.deliveryAddress ? ExecutionType.DELIVERY_ONLY : ExecutionType.BRANCH_PICKUP;
      
      const jo = await tx.jobOrder.create({
        data: {
          joNumber: `JO-${Date.now()}`,
          orderId,
          branchId,
          status: JobOrderStatus.CREATED,
          executionType,
          scheduledAt: order.scheduledAt || new Date(),
          hasCustomDesign: false,
          hasRentals: false,
          createdById: order.acceptedById || order.customerId, 
        }
      });

      // 2. توليد المهام الاوتوماتيكية
      await tx.task.create({
        data: {
          jobOrderId: jo.id,
          title: 'تجهيز مواد الطلب ونفخ البالونات',
          type: TaskType.PREPARATION,
          status: TaskStatus.PENDING,
          scheduledAt: order.scheduledAt || new Date(),
        }
      });

      if (executionType !== ExecutionType.BRANCH_PICKUP) {
         await tx.task.create({
          data: {
            jobOrderId: jo.id,
            title: 'توصيل الطلب للعميل',
            type: TaskType.DELIVERY,
            status: TaskStatus.PENDING,
            scheduledAt: order.scheduledAt || new Date(),
          }
        });
      }

      // 3. بناء قوائم التحقق تلقائياً من عناصر الطلب (Checklists)
      for (const item of order.items) {
        await tx.checklistItem.create({
          data: {
            jobOrderId: jo.id,
            phase: 'DELIVERY', 
            title: item.title,
            isRental: item.isRental,
            quantity: item.quantity,
            sourceType: 'ORDER_ITEM',
            orderItemId: item.id,
            sortOrder: 0
          }
        });
      }

      return jo;
    });

    // 4. جدولة التنبيهات المسبقة (خارج الـ Transaction لضمان تواجد السجل)
    if (jobOrder.scheduledAt) {
      const scheduledAtTime = new Date(jobOrder.scheduledAt).getTime();
      const now = Date.now();

      // تذكيرات: 24 ساعة، 3 ساعات، 1 ساعة
      const reminders = [
        { type: 'REMINDER_24H', time: 24 * 60 * 60 * 1000 },
        { type: 'REMINDER_3H', time: 3 * 60 * 60 * 1000 },
        { type: 'REMINDER_1H', time: 1 * 60 * 60 * 1000 },
      ];

      for (const reminder of reminders) {
        const targetTime = scheduledAtTime - reminder.time;
        const delay = targetTime - now;
        
        if (delay > 0) {
          await this.schedulingService.scheduleJobReminder(
            jobOrder.id,
            reminder.type,
            jobOrder.scheduledAt,
            jobOrder.createdById, // Recipient
            delay
          );
        }
      }
    }

    return jobOrder;
  }


  async getJobOrderInfo(id: string) {
    const job = await this.prisma.jobOrder.findUnique({
      where: { id },
      include: { tasks: true }
    });
    if (!job) throw new NotFoundException('أمر التشغيل غير موجود');
    return job;
  }

  async updateJobOrderStatus(id: string, status: JobOrderStatus) {
    return this.prisma.jobOrder.update({
      where: { id },
      data: { status }
    });
  }
}
