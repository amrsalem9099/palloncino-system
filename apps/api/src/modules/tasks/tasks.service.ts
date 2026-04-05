import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { TaskStatus, InventoryMovementType } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async createTask(dto: CreateTaskDto) {
    return this.prisma.task.create({
      data: {
        jobOrderId: dto.jobOrderId,
        title: dto.title,
        type: dto.type,
        status: TaskStatus.PENDING,
        assignedToId: dto.assignedToId,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : new Date(),
        description: dto.description,
      }
    });
  }

  async getTasksForJobOrder(jobOrderId: string) {
    return this.prisma.task.findMany({
      where: { jobOrderId },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async getTasksForUser(userId: string) {
    return this.prisma.task.findMany({
      where: { assignedToId: userId },
      orderBy: { scheduledAt: 'asc' },
      include: {
        jobOrder: {
          include: {
            checklistItems: {
              orderBy: [{ phase: 'asc' }, { sortOrder: 'asc' }],
            },
            order: {
              select: {
                deliveryAddress: true,
                scheduledAt: true,
                customerNotes: true,
              }
            }
          }
        },
        subTasks: {
          orderBy: { sortOrder: 'asc' },
        },
        attachments: true,
      }
    });
  }

  async getTaskDetail(taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        jobOrder: {
          include: {
            checklistItems: {
              orderBy: [{ phase: 'asc' }, { sortOrder: 'asc' }],
            },
            order: {
              select: {
                orderNumber: true,
                deliveryAddress: true,
                scheduledAt: true,
                customerNotes: true,
                notes: true,
              }
            }
          }
        },
        subTasks: {
          orderBy: { sortOrder: 'asc' },
        },
        attachments: true,
      }
    });

    if (!task) throw new NotFoundException('المهمة غير موجودة');
    return task;
  }

  async updateTaskStatus(id: string, dto: UpdateTaskDto) {
    const data: any = {};
    if (dto.status) data.status = dto.status;
    if (dto.assignedToId) data.assignedToId = dto.assignedToId;
    if (dto.description) data.description = dto.description;

    if (dto.status === TaskStatus.COMPLETED || dto.status === TaskStatus.COMPLETED_BY_OTHER || dto.status === TaskStatus.SKIPPED) {
      data.completedAt = new Date();
    }

    return this.prisma.task.update({
      where: { id },
      data,
    });
  }

  async updateTaskProofUrl(id: string, url: string, uploadedById: string) {
    return this.prisma.task.update({
      where: { id },
      data: {
        status: TaskStatus.COMPLETED,
        completedAt: new Date(),
        executedById: uploadedById,
        attachments: {
          create: {
            fileUrl: url,
            uploadedById
          }
        }
      }
    });
  }

  // ============================================================
  // Advanced Operations: Sub-tasks, Skip, Inventory
  // ============================================================

  async toggleSubTask(taskId: string, subTaskId: string, isDone: boolean, userId: string) {
    // Verify sub-task exists and belongs to task
    const subTask = await this.prisma.subTask.findFirst({
      where: { id: subTaskId, taskId }
    });
    if (!subTask) throw new NotFoundException('المهمة الفرعية غير موجودة');

    return this.prisma.subTask.update({
      where: { id: subTaskId },
      data: {
        isDone,
        doneById: isDone ? userId : null,
        doneAt: isDone ? new Date() : null,
      }
    });
  }

  async skipTask(taskId: string, reason: string, skippedById: string) {
    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        status: TaskStatus.SKIPPED,
        skipReason: reason,
        skipById: skippedById,
        skippedAt: new Date(),
      }
    });
  }

  async addInventoryItemToTask(taskId: string, inventoryItemId: string, quantity: number, userId: string) {
    return this.prisma.$transaction(async (prisma) => {
      // 1. Get Inventory Item to check qty
      const item = await prisma.inventoryItem.findUnique({ where: { id: inventoryItemId } });
      if (!item) throw new NotFoundException('العنصر غير موجود في المخزون');

      const availableQty = item.quantity - item.reservedQty;
      if (availableQty < quantity) {
        throw new Error(`الكمية المتاحة لا تكفي. المتاح هو ${availableQty}`);
      }

      // 2. Reduce inventory item stock
      await prisma.inventoryItem.update({
        where: { id: inventoryItemId },
        data: { quantity: { decrement: quantity } }
      });

      // 3. Create TaskInventoryItem inside task
      const taskInventoryItem = await prisma.taskInventoryItem.create({
        data: {
          taskId,
          inventoryItemId,
          quantity,
          unitCost: item.salePrice || 0,
          addedById: userId,
          reservationStatus: 'CONFIRMED', // Immediately used
          confirmedAt: new Date(),
        }
      });

      // 4. Record Inventory Movement
      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId,
          type: InventoryMovementType.OUT,
          quantity,
          reason: 'استهلاك مباشر أثناء التنفيذ',
          taskId,
          performedById: userId,
          taskInventoryItemId: taskInventoryItem.id,
        }
      });

      return taskInventoryItem;
    });
  }
}
