import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // ==============================================================
  // التحقق من الهوية عند الاتصال
  // ==============================================================
  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`Client ${client.id} disconnected — no token`);
        client.disconnect();
        return;
      }

      const secret = this.configService.get<string>('JWT_SECRET') || 'super-secret-key-palloncino';
      const payload = this.jwtService.verify(token, { secret });

      // حفظ بيانات المستخدم في الـ Socket
      client.data.userId = payload.sub;
      client.data.role = payload.role;

      this.logger.log(`✅ Client connected: ${client.id} | userId: ${payload.sub}`);
    } catch (err) {
      this.logger.warn(`Client ${client.id} disconnected — invalid token`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // ==============================================================
  // حدث: انضم للغرفة
  // ==============================================================
  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @MessageBody() data: { roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await client.join(data.roomId);
    this.logger.log(`Client ${client.id} joined room ${data.roomId}`);

    const history = await this.chatService.getRoomHistory(
      data.roomId,
      client.data.userId,
    );

    client.emit('roomHistory', history);
  }

  // ==============================================================
  // حدث: غادر الغرفة
  // ==============================================================
  @SubscribeMessage('leaveRoom')
  async handleLeaveRoom(
    @MessageBody() data: { roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await client.leave(data.roomId);
    this.logger.log(`Client ${client.id} left room ${data.roomId}`);
  }

  // ==============================================================
  // حدث: إرسال رسالة
  // ==============================================================
  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody() data: { roomId: string; text?: string; imageUrls?: string[] },
    @ConnectedSocket() client: Socket,
  ) {
    const userId = client.data.userId;
    if (!userId) return;

    const message = await this.chatService.saveMessage(
      data.roomId,
      userId,
      data.text,
      data.imageUrls,
    );

    // بث الرسالة لكل من هو بداخل الغرفة
    this.server.to(data.roomId).emit('newMessage', message);
  }

  // ==============================================================
  // حدث: قراءة رسالة
  // ==============================================================
  @SubscribeMessage('readMessage')
  async handleReadMessage(
    @MessageBody() data: { messageId: string; roomId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const userId = client.data.userId;
    if (!userId) return;

    await this.chatService.markMessageRead(data.messageId, userId);

    // إبلاغ الجميع في الغرفة بأن فلاناً قرأ الرسالة
    this.server.to(data.roomId).emit('messageRead', {
      messageId: data.messageId,
      userId,
    });
  }
}
