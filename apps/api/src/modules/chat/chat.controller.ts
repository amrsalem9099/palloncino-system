import {
  Controller, Get, Post, Body, Param, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ChatService } from './chat.service';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthUser } from '../auth/interfaces/auth.interface';
import { CreateChatRoomDto } from './dto/chat.dto';
import { ChatRoomType } from '@prisma/client';

@Controller('chat')
@UseGuards(AuthGuard('jwt'))
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // ==============================================================
  // إنشاء غرفة محادثة (أو إرجاع موجودة)
  // ==============================================================
  @Post('rooms')
  @HttpCode(HttpStatus.OK)
  async getOrCreateRoom(
    @Body() dto: CreateChatRoomDto,
  ) {
    return this.chatService.getOrCreateRoom(dto.type as ChatRoomType, {
      jobOrderId: dto.jobOrderId,
      taskId: dto.taskId,
    });
  }

  // ==============================================================
  // جلب تاريخ المحادثة
  // ==============================================================
  @Get('rooms/:roomId/history')
  async getRoomHistory(
    @Param('roomId') roomId: string,
    @GetUser() user: AuthUser,
  ) {
    return this.chatService.getRoomHistory(roomId, user.id);
  }

  // ==============================================================
  // جلب غرف المستخدم الحالي
  // ==============================================================
  @Get('my-rooms')
  async getMyRooms(@GetUser() user: AuthUser) {
    return this.chatService.getMyRooms(user.id);
  }
}
