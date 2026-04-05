import {
  WebSocketGateway, WebSocketServer,
  SubscribeMessage, MessageBody,
  ConnectedSocket, OnGatewayInit,
  OnGatewayConnection, OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../../prisma/prisma.service';
import { SendChatMessageDto } from './dto/notification.dto';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/ws',
})
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(private readonly prisma: PrismaService) {}

  afterInit() {
    this.logger.log('🔌 WebSocket Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // ============================================================
  // 1. الانضمام لغرفة محادثة
  // ============================================================
  @SubscribeMessage('joinRoom')
  handleJoinRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string; userId: string }) {
    client.join(`room:${data.roomId}`);
    this.logger.log(`User ${data.userId} joined room ${data.roomId}`);
    return { event: 'joinedRoom', data: { roomId: data.roomId } };
  }

  // ============================================================
  // 2. إرسال رسالة في الغرفة
  // ============================================================
  @SubscribeMessage('sendMessage')
  async handleSendMessage(@ConnectedSocket() client: Socket, @MessageBody() dto: SendChatMessageDto & { senderId: string }) {
    // حفظ الرسالة في قاعدة البيانات
    const message = await this.prisma.chatMessage.create({
      data: {
        roomId: dto.roomId,
        senderId: dto.senderId,
        text: dto.text,
        imageUrls: dto.imageUrls || [],
      },
      include: {
        sender: { select: { id: true, name: true, role: true } }
      }
    });

    // بث الرسالة لجميع المتصلين في الغرفة
    this.server.to(`room:${dto.roomId}`).emit('newMessage', message);

    return { event: 'messageSent', data: message };
  }

  // ============================================================
  // 3. تحديث حالة القراءة (Real-time)
  // ============================================================
  @SubscribeMessage('markRead')
  async handleMarkRead(@MessageBody() data: { messageId: string; userId: string }) {
    await this.prisma.chatMessageRead.upsert({
      where: { messageId_userId: { messageId: data.messageId, userId: data.userId } },
      update: { readAt: new Date() },
      create: { messageId: data.messageId, userId: data.userId },
    });

    return { event: 'markedRead', data: { messageId: data.messageId } };
  }

  // ============================================================
  // 4. بث إشعار عام (يُستدعى من الخدمات الأخرى)
  // ============================================================
  broadcastNotification(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification', notification);
  }

  // ============================================================
  // 5. ربط المستخدم بغرفته الشخصية عند الاتصال
  // ============================================================
  @SubscribeMessage('registerUser')
  handleRegisterUser(@ConnectedSocket() client: Socket, @MessageBody() data: { userId: string }) {
    client.join(`user:${data.userId}`);
    this.logger.log(`User ${data.userId} registered for personal notifications`);
    return { event: 'userRegistered', data: { userId: data.userId } };
  }
}
