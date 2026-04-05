import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateChecklistItemDto, UpdateChecklistItemDto } from './dto/checklist.dto';
import { ChecklistPhase, ChecklistItemSource } from '@prisma/client';
import { AuthUser } from '../auth/interfaces/auth.interface';

@Injectable()
export class ChecklistsService {
  constructor(private readonly prisma: PrismaService) {}

  async createChecklistItem(dto: CreateChecklistItemDto) {
    return this.prisma.checklistItem.create({
      data: {
        jobOrderId: dto.jobOrderId,
        phase: dto.phase,
        title: dto.title,
        isRental: dto.isRental || false,
        quantity: dto.quantity || 1,
        notes: dto.notes,
        sourceType: ChecklistItemSource.MANUAL,
      }
    });
  }

  async getChecklistsForJobOrder(jobOrderId: string, phase?: ChecklistPhase) {
    return this.prisma.checklistItem.findMany({
      where: {
        jobOrderId,
        ...(phase ? { phase } : {})
      },
      orderBy: [
        { phase: 'asc' },
        { sortOrder: 'asc' }
      ]
    });
  }

  async updateItemStatus(id: string, dto: UpdateChecklistItemDto, user: AuthUser) {
    const item = await this.prisma.checklistItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('عنصر القائمة غير موجود');

    const updateData: any = {};
    if (dto.isChecked !== undefined) {
      updateData.isChecked = dto.isChecked;
      updateData.checkedById = dto.isChecked ? user.id : null;
      updateData.checkedAt = dto.isChecked ? new Date() : null;
    }
    
    if (dto.proofImages) updateData.proofImages = dto.proofImages;
    if (dto.notes) updateData.notes = dto.notes;

    return this.prisma.checklistItem.update({
      where: { id },
      data: updateData,
    });
  }
}
