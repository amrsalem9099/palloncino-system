import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInventoryItemDto, UpdateInventoryItemDto, AddStockDto, ReserveStockDto, ActionStockDto } from './dto/inventory.dto';
import { AuthUser } from '../auth/interfaces/auth.interface';
import { InventoryMovementType } from '@prisma/client';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 1. Basic CRUD for Inventory Items
  // ============================================================
  
  async createItem(dto: CreateInventoryItemDto) {
    return this.prisma.inventoryItem.create({
      data: {
        ...dto,
        // reservedQty is default 0
      },
    });
  }

  async findAllItems(branchId?: string) {
    return this.prisma.inventoryItem.findMany({
      where: branchId ? { branchId } : undefined,
      orderBy: { title: 'asc' },
    });
  }

  async findItemById(id: string) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('العنصر غير موجود في المخزون');
    return item;
  }

  async updateItem(id: string, dto: UpdateInventoryItemDto) {
    return this.prisma.inventoryItem.update({
      where: { id },
      data: dto,
    });
  }

  // ============================================================
  // 2. Stock Operations (Movements & Adjustments)
  // ============================================================

  /**
   * إضافة رصيد جديد للمخزن
   */
  async addStock(id: string, dto: AddStockDto, user: AuthUser) {
    return this.prisma.$transaction(async (prisma) => {
      const item = await prisma.inventoryItem.update({
        where: { id },
        data: { quantity: { increment: dto.quantity } },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          type: InventoryMovementType.IN,
          quantity: dto.quantity,
          reason: dto.reason || 'إضافة مخزون',
          performedById: user.id,
        },
      });

      return item;
    });
  }

  /**
   * سحب مباشر من المخزون (بدون حجز مسبق)
   */
  async reduceStock(id: string, dto: ActionStockDto, user: AuthUser) {
    return this.prisma.$transaction(async (prisma) => {
      const item = await prisma.inventoryItem.findUnique({ where: { id } });
      if (!item) throw new NotFoundException('العنصر غير موجود');

      const availableQty = item.quantity - item.reservedQty;
      if (availableQty < dto.quantity) {
        throw new BadRequestException(`الكمية المتاحة لا تكفي. المتاح للاستخدام هو ${availableQty}`);
      }

      const updated = await prisma.inventoryItem.update({
        where: { id },
        data: { quantity: { decrement: dto.quantity } },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          type: InventoryMovementType.OUT,
          quantity: dto.quantity,
          reason: dto.reason || 'سحب فوري',
          jobOrderId: dto.jobOrderId,
          taskId: dto.taskId,
          performedById: user.id,
        },
      });

      return updated;
    });
  }

  // ============================================================
  // 3. Reservation System (Race-condition safe)
  // ============================================================

  /**
   * حجز مبدئي عند قبول الطلب
   */
  async reserveStock(id: string, dto: ReserveStockDto, user: AuthUser) {
    return this.prisma.$transaction(async (prisma) => {
      // Locking the row to prevent double-reservation
      const [item] = await prisma.$queryRawUnsafe<any[]>(
        `SELECT * FROM inventory_items WHERE id = $1 FOR UPDATE`,
        id
      );

      if (!item) throw new NotFoundException('العنصر غير موجود');

      const availableQty = item.quantity - item.reservedQty;
      if (availableQty < dto.quantity) {
        throw new ConflictException(`فشلت عملية الحجز: الكمية المتوفرة حالياً هي ${availableQty}`);
      }

      const updatedItem = await prisma.inventoryItem.update({
        where: { id },
        data: { reservedQty: { increment: dto.quantity } },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          type: InventoryMovementType.RESERVATION,
          quantity: dto.quantity,
          reason: dto.reason || 'حجز كمية تحضيراً للتنفيذ',
          jobOrderId: dto.jobOrderId,
          taskId: dto.taskId,
          performedById: user.id,
        },
      });

      return updatedItem;
    });
  }

  /**
   * تأكيد الحجز (تسليم نهائي)
   * يخصم من الـ quantity الكلية وايضاً يلغي الحجز من reservedQty
   */
  async confirmReservation(id: string, dto: ActionStockDto, user: AuthUser) {
    return this.prisma.$transaction(async (prisma) => {
      const item = await prisma.inventoryItem.findUnique({ where: { id } });
      if (!item) throw new NotFoundException('العنصر غير موجود');

      if (item.reservedQty < dto.quantity) {
        throw new BadRequestException('يوجد خطأ: تحاول تأكيد كمية أكبر من الكمية المحجوزة فعلياً!');
      }

      const updatedItem = await prisma.inventoryItem.update({
        where: { id },
        data: {
          quantity: { decrement: dto.quantity },
          reservedQty: { decrement: dto.quantity },
        },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          type: InventoryMovementType.RESERVATION_CONFIRMED,
          quantity: dto.quantity,
          reason: dto.reason || 'تأكيد التسليم (خصم نهائي للمحجوز)',
          jobOrderId: dto.jobOrderId,
          taskId: dto.taskId,
          performedById: user.id,
        },
      });

      return updatedItem;
    });
  }

  /**
   * تحرير الحجز (إلغاء الطلب)
   */
  async releaseReservation(id: string, dto: ActionStockDto, user: AuthUser) {
    return this.prisma.$transaction(async (prisma) => {
      const item = await prisma.inventoryItem.findUnique({ where: { id } });
      if (!item) throw new NotFoundException('العنصر غير موجود');

      const reductionAmount = Math.min(item.reservedQty, dto.quantity);
      if (reductionAmount <= 0) return item; // No reserved quantity to release

      const updatedItem = await prisma.inventoryItem.update({
        where: { id },
        data: {
          reservedQty: { decrement: reductionAmount },
        },
      });

      await prisma.inventoryMovement.create({
        data: {
          inventoryItemId: id,
          type: InventoryMovementType.RESERVATION_RELEASED,
          quantity: reductionAmount,
          reason: dto.reason || 'إلغاء الطلب وتحرير الحجز',
          jobOrderId: dto.jobOrderId,
          taskId: dto.taskId,
          performedById: user.id,
        },
      });

      return updatedItem;
    });
  }
}
