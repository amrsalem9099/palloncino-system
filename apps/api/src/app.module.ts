import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { OrdersModule } from './modules/orders/orders.module';
import { JobOrdersModule } from './modules/job-orders/job-orders.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ChecklistsModule } from './modules/checklists/checklists.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { ChatModule } from './modules/chat/chat.module';
import { BullModule } from '@nestjs/bullmq';
import { SchedulingModule } from './modules/notifications/scheduling.module';

@Module({
  imports: [
    // إعدادات المتغيرات البيئية
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // إعدادات Queue (Redis)
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        connection: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
        },
      }),
      inject: [ConfigService],
    }),

    // قاعدة البيانات (Global — متاح لجميع الموديولات)
    PrismaModule,

    // المصادقة (المرحلة 1)
    AuthModule,

    // الطلبات وعروض الأسعار (المرحلة 2)
    OrdersModule,

    // أوامر التشغيل والمهام (المرحلة 3)
    JobOrdersModule,
    TasksModule,

    // الكتالوج والمخزون
    CatalogModule,
    InventoryModule,
    ChecklistsModule,

    // المدفوعات والإشعارات (المرحلة 4)
    PaymentsModule,
    NotificationsModule,
    SchedulingModule,
    UploadsModule,

    // المحادثة الفورية (المرحلة 5)
    ChatModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}




