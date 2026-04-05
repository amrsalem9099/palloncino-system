import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { ChatGateway } from './chat.gateway';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, ChatGateway, PrismaService],
  exports: [NotificationsService, ChatGateway],
})
export class NotificationsModule {}
