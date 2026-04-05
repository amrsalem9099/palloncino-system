import { IsString, IsNotEmpty, IsOptional, IsArray } from 'class-validator';

export class CreateChatRoomDto {
  @IsString()
  @IsNotEmpty()
  type: 'TASK' | 'GENERAL' | 'DESIGNER_CLIENT';

  @IsString()
  @IsOptional()
  jobOrderId?: string;

  @IsString()
  @IsOptional()
  taskId?: string;
}

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  roomId: string;

  @IsString()
  @IsOptional()
  text?: string;

  @IsArray()
  @IsOptional()
  imageUrls?: string[];
}
