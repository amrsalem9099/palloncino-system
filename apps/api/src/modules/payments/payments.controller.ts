import { Controller, Post, Get, Body, Param, Headers, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, MoyasarWebhookDto } from './dto/payment.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ============================================================
  // 1. إنشاء فاتورة دفع (Protected — Admin/Customer)
  // ============================================================
  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN', 'CUSTOMER')
  createPayment(@Body() createPaymentDto: CreatePaymentDto) {
    return this.paymentsService.createPayment(createPaymentDto);
  }

  // ============================================================
  // 2. Webhook من ميسر (PUBLIC — لكن محمي بـ HMAC)
  // ============================================================
  @Post('webhook')
  handleMoyasarWebhook(
    @Body() payload: MoyasarWebhookDto,
    @Headers('x-moyasar-signature') signature: string,
  ) {
    return this.paymentsService.handleMoyasarWebhook(payload, signature || '');
  }

  // ============================================================
  // 3. جلب مدفوعات طلب محدد (Protected)
  // ============================================================
  @Get('order/:orderId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN', 'EMPLOYEE', 'CUSTOMER')
  getPaymentsForOrder(@Param('orderId') orderId: string) {
    return this.paymentsService.getPaymentsForOrder(orderId);
  }
}
