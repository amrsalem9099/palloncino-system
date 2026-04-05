import { IsString, IsOptional, IsEnum, IsUUID, IsArray } from 'class-validator';
import { NotificationType } from '@prisma/client';

export class CreateNotificationDto {
  @IsUUID('4')
  recipientId: string;

  @IsOptional()
  @IsUUID('4')
  senderId?: string;

  @IsString()
  title: string;

  @IsString()
  body: string;

  @IsEnum(NotificationType)
  type: NotificationType;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @IsString()
  entityId?: string;
}

export class SendChatMessageDto {
  @IsUUID('4')
  roomId: string;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];
}

export class CreateChatRoomDto {
  @IsEnum(['GENERAL', 'TASK', 'DESIGNER_CLIENT'])
  type: string;

  @IsOptional()
  @IsUUID('4')
  jobOrderId?: string;

  @IsOptional()
  @IsUUID('4')
  taskId?: string;
}
