import {
  Controller, Get, Post, Patch, Body, Param,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OrdersService } from './orders.service';
import {
  CreateOrderDto, UpdateOrderDto,
  AcceptOrderDto, RejectOrderDto, CancelOrderDto,
} from './dto/order.dto';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser, UserRole } from '../auth/interfaces/auth.interface';

// يطبق الـ JWT Guard على جميع مسارات هذا Controller
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ============================================================
  // [POST] /orders — إنشاء طلب جديد (عميل فقط)
  // ============================================================
  @Post()
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateOrderDto,
    @GetUser() user: AuthUser,
  ) {
    return this.ordersService.create(dto, user);
  }

  // ============================================================
  // [GET] /orders — جلب الطلبات (ذكي: عميل يرى طلباته، إدارة ترى الكل)
  // ============================================================
  @Get()
  findAll(@GetUser() user: AuthUser) {
    return this.ordersService.findAll(user);
  }

  // ============================================================
  // [GET] /orders/:id — جلب طلب واحد مع التحقق من الملكية
  // ============================================================
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ) {
    return this.ordersService.findOne(id, user);
  }

  // ============================================================
  // [PATCH] /orders/:id — تعديل بيانات الطلب (عميل، فقط إذا PENDING)
  // ============================================================
  @Patch(':id')
  @Roles(UserRole.CUSTOMER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateOrderDto,
    @GetUser() user: AuthUser,
  ) {
    return this.ordersService.update(id, dto, user);
  }

  // ============================================================
  // [PATCH] /orders/:id/accept — قبول الطلب (إدارة فقط)
  // ============================================================
  @Patch(':id/accept')
  @Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
  @HttpCode(HttpStatus.OK)
  accept(
    @Param('id') id: string,
    @Body() dto: AcceptOrderDto,
  ) {
    return this.ordersService.accept(id, dto);
  }

  // ============================================================
  // [PATCH] /orders/:id/reject — رفض الطلب (إدارة فقط)
  // ============================================================
  @Patch(':id/reject')
  @Roles(UserRole.ADMIN, UserRole.EMPLOYEE)
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id') id: string,
    @Body() dto: RejectOrderDto,
  ) {
    return this.ordersService.reject(id, dto);
  }

  // ============================================================
  // [PATCH] /orders/:id/cancel — إلغاء الطلب (عميل أو إدارة)
  // تحقق الملكية يتم داخل الـ Service عبر findOne
  // ============================================================
  @Patch(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelOrderDto,
    @GetUser() user: AuthUser,
  ) {
    return this.ordersService.cancel(id, dto, user);
  }
}
