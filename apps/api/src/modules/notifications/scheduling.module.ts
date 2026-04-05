import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SchedulingService } from './scheduling.service';
import { NotificationsProcessor } from './notifications.processor';
import { NotificationsModule } from './notifications.module';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  imports: [
    // تسجيل Queue الخاص بالتنبيهات
    BullModule.registerQueue({
      name: 'notifications',
    }),
    // نحتاج NotificationsModule للوصول لـ NotificationsService
    NotificationsModule,
  ],
  providers: [SchedulingService, NotificationsProcessor, PrismaService],
  exports: [SchedulingService],
})
export class SchedulingModule {}
