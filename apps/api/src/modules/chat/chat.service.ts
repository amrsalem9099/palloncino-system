import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatRoomType } from '@prisma/client';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  // ==============================================================
  // إنشاء غرفة محادثة أو إرجاعها إن كانت موجودة
  // ==============================================================
  async getOrCreateRoom(
    type: ChatRoomType,
    options: { jobOrderId?: string; taskId?: string },
  ) {
    const { jobOrderId, taskId } = options;

    // البحث عن غرفة موجودة
    const existing = await this.prisma.chatRoom.findFirst({
      where: {
        type,
        ...(jobOrderId ? { jobOrderId } : {}),
        ...(taskId ? { taskId } : {}),
      },
    });

    if (existing) return existing;

    // إنشاء غرفة جديدة
    return this.prisma.chatRoom.create({
      data: {
        type,
        jobOrderId,
        taskId,
      },
    });
  }

  // ==============================================================
  // جلب تاريخ المحادثة (History)
  // ==============================================================
  async getRoomHistory(roomId: string, userId: string) {
    const room = await this.prisma.chatRoom.findUnique({
      where: { id: roomId },
    });
    if (!room) throw new NotFoundException('غرفة المحادثة غير موجودة');

    const messages = await this.prisma.chatMessage.findMany({
      where: { roomId, deletedAt: null },
      include: {
        sender: { select: { id: true, name: true, role: true } },
        reads: { where: { userId } },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return messages;
  }

  // ==============================================================
  // حفظ رسالة جديدة
  // ==============================================================
  async saveMessage(
    roomId: string,
    senderId: string,
    text?: string,
    imageUrls?: string[],
  ) {
    const room = await this.prisma.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('غرفة المحادثة غير موجودة');

    return this.prisma.chatMessage.create({
      data: {
        roomId,
        senderId,
        text,
        imageUrls: imageUrls ?? [],
      },
      include: {
        sender: { select: { id: true, name: true, role: true } },
      },
    });
  }

  // ==============================================================
  // تعليم رسالة كمقروءة
  // ==============================================================
  async markMessageRead(messageId: string, userId: string) {
    const exists = await this.prisma.chatMessageRead.findUnique({
      where: { messageId_userId: { messageId, userId } },
    });
    if (exists) return exists;

    return this.prisma.chatMessageRead.create({
      data: { messageId, userId },
    });
  }

  // ==============================================================
  // جلب كل الغرف التي يكون فيها الـ User
  // ==============================================================
  async getMyRooms(userId: string) {
    // نجلب الغرف المرتبطة بالمهام المُسنَدة له
    const myTasks = await this.prisma.task.findMany({
      where: { assignedToId: userId },
      select: { id: true, title: true },
    });

    const taskIds = myTasks.map((t) => t.id);

    const rooms = await this.prisma.chatRoom.findMany({
      where: {
        OR: [
          { taskId: { in: taskIds } },
          { type: 'GENERAL' },
        ],
      },
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { sender: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rooms;
  }
}
