import { Controller, Post, Body, HttpCode, HttpStatus, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { GetUser } from '../../common/decorators/get-user.decorator';
import {
  RequestOtpDto, VerifyOtpDto, AdminLoginDto,
  CustomerEmailRegisterDto, CustomerEmailLoginDto, RefreshTokenDto, UpdateFcmTokenDto
} from './dto/auth.dto';
import { AuthResponse, AuthUser } from './interfaces/auth.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ==============================================================
  // مسارات دخول وتسجيل العملاء (OTP)
  // ==============================================================

  @Post('customer/otp/request')
  @HttpCode(HttpStatus.OK)
  async requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Post('customer/otp/verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto): Promise<AuthResponse> {
    return this.authService.verifyOtp(dto);
  }

  // ==============================================================
  // مسارات دخول وتسجيل العملاء (البريد وكلمة المرور)
  // ==============================================================

  @Post('customer/email/register')
  @HttpCode(HttpStatus.CREATED)
  async registerCustomerEmail(@Body() dto: CustomerEmailRegisterDto): Promise<AuthResponse> {
    return this.authService.registerCustomerEmail(dto);
  }

  @Post('customer/email/login')
  @HttpCode(HttpStatus.OK)
  async loginCustomerEmail(@Body() dto: CustomerEmailLoginDto): Promise<AuthResponse> {
    return this.authService.loginCustomerEmail(dto);
  }

  // ==============================================================
  // مسارات دخول الإدارة والموظفين
  // ==============================================================

  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  async loginAdmin(@Body() dto: AdminLoginDto): Promise<AuthResponse> {
    return this.authService.loginAdmin(dto);
  }

  // ==============================================================
  // مسار تجديد التوكن (Refresh Token) 
  // ==============================================================

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshTokens(@Body() dto: RefreshTokenDto): Promise<AuthResponse> {
    return this.authService.refreshTokens(dto);
  }

  @Get('test-auth')
  @UseGuards(AuthGuard('jwt'))
  testAuth(@GetUser() user: AuthUser) {
    return user;
  }

  @Post('fcm-token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  async updateFcmToken(@GetUser() user: AuthUser, @Body() dto: UpdateFcmTokenDto) {
    return this.authService.updateFcmToken(user.id, dto.token);
  }
}
