import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { QuotationsController } from '../quotations/quotations.controller';
import { QuotationsService } from '../quotations/quotations.service';
import { AuthModule } from '../auth/auth.module';
import { JobOrdersModule } from '../job-orders/job-orders.module';
// import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    AuthModule,  // لاستخدام JwtStrategy والـ Guards
    JobOrdersModule,
    // PrismaModule,
  ],
  controllers: [
    OrdersController,
    QuotationsController, // دمجهما في module واحد نظراً لارتباطهما
  ],
  providers: [
    OrdersService,
    QuotationsService,
  ],
  exports: [OrdersService, QuotationsService],
})
export class OrdersModule {}
