import {
  Controller, Get, Post, Patch, Body, Param,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { QuotationsService } from './quotations.service';
import { CreateQuotationDto } from './dto/quotation.dto';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser, UserRole } from '../auth/interfaces/auth.interface';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('quotations')
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  // ============================================================
  // [POST] /quotations — إنشاء عرض سعر جديد (إدارة فقط)
  // ============================================================
  @Post()
  @Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateQuotationDto, @GetUser() user: AuthUser) {
    return this.quotationsService.create(dto, user.id);
  }

  // ============================================================
  // [GET] /quotations/order/:orderId — جلب عروض سعر طلب معين
  // ============================================================
  @Get('order/:orderId')
  findByOrder(@Param('orderId') orderId: string) {
    return this.quotationsService.findByOrder(orderId);
  }

  // ============================================================
  // [PATCH] /quotations/:id/send — إرسال العرض للعميل (إدارة فقط)
  // ============================================================
  @Patch(':id/send')
  @Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
  @HttpCode(HttpStatus.OK)
  send(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ) {
    return this.quotationsService.send(id, user.id);
  }

  // ============================================================
  // [PATCH] /quotations/:id/approve — قبول العرض (عميل فقط)
  // ============================================================
  @Patch(':id/approve')
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ) {
    return this.quotationsService.approve(id, user.id);
  }

  // ============================================================
  // [PATCH] /quotations/:id/reject — رفض العرض (عميل فقط)
  // ============================================================
  @Patch(':id/reject')
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ) {
    return this.quotationsService.reject(id, user.id);
  }
}
