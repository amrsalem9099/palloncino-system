import { Injectable, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import {
  RequestOtpDto, VerifyOtpDto, AdminLoginDto,
  CustomerEmailRegisterDto, CustomerEmailLoginDto, RefreshTokenDto
} from './dto/auth.dto';
import { UserRole, JwtPayload, AuthResponse } from './interfaces/auth.interface';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // ==============================================================
  // 1. Customer OTP Authentication
  // ==============================================================

  async requestOtp(dto: RequestOtpDto) {
    let user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (user && user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      throw new BadRequestException('لقد تجاوزت الحد المسموح للمحاولات. الحساب مقفول مؤقتاً.');
    }

    // التسجيل الذكي: إنشاء حساب مبدئي للعميل إذا لم يكن موجوداً
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          name: 'عميل بالونشينو', // اسم افتراضي
          role: UserRole.CUSTOMER,
          customer: {
            create: {} // إنشاء سجل العميل المرتبط
          }
        },
      });
    }

    // توليد OTP مكون من 4 أرقام
    // ملاحظة: في بيئة الإنتاج يجب استدعاء خدمة إرسال رسائل SMS هنا
    const rawOtp = Math.floor(1000 + Math.random() * 9000).toString();
    const otpHash = await bcrypt.hash(rawOtp, 10);
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // صالح لمدة 5 دقائق

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otpCode: otpHash,
        otpExpiry: expiry,
        otpAttempts: 0,
      },
    });

    // للـ Debugging فقط
    // console.log(`OTP for ${dto.phone}: ${rawOtp}`);

    return { message: 'تم إرسال رمز التحقق بنجاح', expiresIn: 300 };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (!user) {
      throw new BadRequestException('المستخدم غير موجود');
    }

    if (user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      throw new BadRequestException('الحساب مقفول مؤقتاً بسبب استنفاد المحاولات.');
    }

    if (!user.otpCode || !user.otpExpiry || user.otpExpiry < new Date()) {
      throw new BadRequestException('رمز التحقق منتهي الصلاحية أو غير موجود.');
    }

    const isMatched = await bcrypt.compare(dto.otp, user.otpCode);
    if (!isMatched) {
      const attempts = (user.otpAttempts || 0) + 1;
      const updates: any = { otpAttempts: attempts };
      
      // حماية الـ OTP من هجمات التخمين (Brute-force) - قفل الحساب 15 دقيقة بعد 5 محاولات
      if (attempts >= 5) {
        updates.otpLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      
      await this.prisma.user.update({ where: { id: user.id }, data: updates });
      throw new BadRequestException(attempts >= 5 ? 'تم قفل محاولات الـ OTP مؤقتاً.' : 'رمز التحقق غير صحيح.');
    }

    // في حال النجاح نقوم بتصفير المحاولات ותوثيق رقم الجوال
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otpCode: null,
        otpExpiry: null,
        otpAttempts: 0,
        otpLockedUntil: null,
        isPhoneVerified: true,
        lastLoginAt: new Date(),
      },
    });

    return this.generateTokens(user);
  }

  // ==============================================================
  // 2. Customer Email Authentication
  // ==============================================================

  async registerCustomerEmail(dto: CustomerEmailRegisterDto): Promise<AuthResponse> {
    const existingEmail = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existingEmail) throw new BadRequestException('البريد الإلكتروني مسجل مسبقاً');

    const existingPhone = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existingPhone) throw new BadRequestException('رقم الهاتف مسجل مسبقاً');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        role: UserRole.CUSTOMER,
        customer: { create: {} }
      }
    });

    return this.generateTokens(user);
  }

  async loginCustomerEmail(dto: CustomerEmailLoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || user.role !== UserRole.CUSTOMER) {
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('تتم المصادقة لهذا الحساب عبر رقم الجوال (OTP) فقط.');
    }

    const isMatched = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatched) {
      throw new UnauthorizedException('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return this.generateTokens(user);
  }

  // ==============================================================
  // 3. Admin & Staff Authentication
  // ==============================================================

  async loginAdmin(dto: AdminLoginDto): Promise<AuthResponse> {
    if (!dto.phone && !dto.email) {
      throw new BadRequestException('يجب توفير رقم الهاتف أو البريد الإلكتروني لتسجيل الدخول');
    }

    const user = await this.prisma.user.findFirst({
      where: { OR: [{ phone: dto.phone }, { email: dto.email }] }
    });

    if (!user || user.role === UserRole.CUSTOMER) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة أو أنك لا تملك صلاحية الإدارة');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('لا يوجد كلمة مرور مرتبطة بهذا الحساب. يرجى مراجعة إدارة النظام.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return this.generateTokens(user);
  }

  // ==============================================================
  // 4. Token Management
  // ==============================================================

  async refreshTokens(dto: RefreshTokenDto): Promise<AuthResponse> {
    try {
      // 1. Verify the token using JwtService (make sure signature and expiration are valid)
      // Note: We use the same secret. If a different secret is used for refresh, specify.
      const payload = this.jwtService.verify(dto.refreshToken);

      // 2. Find user
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub }
      });

      if (!user || !user.refreshToken) {
        throw new UnauthorizedException('الدخول غير مصرح به: لا يوجد رمز تجديد مسجل.');
      }

      // 3. Compare the hashed refresh token stored in DB with the provided token
      const isMatched = await bcrypt.compare(dto.refreshToken, user.refreshToken);
      if (!isMatched) {
        throw new UnauthorizedException('الدخول غير مصرح به: رمز التجديد غير مطابق.');
      }

      // 4. Generate & return new tokens
      return this.generateTokens(user);
    } catch (err) {
      throw new UnauthorizedException('رمز التجديد منتهي الصلاحية أو غير صالح.');
    }
  }

  private async generateTokens(user: any): Promise<AuthResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      branchId: user.branchId,
    };

    // إصدار التوكنز
    const accessToken = this.jwtService.sign(payload, { expiresIn: '1h' });
    const refreshToken = this.jwtService.sign({ sub: user.id }, { expiresIn: '7d' });

    // تشفير Refresh Token وحفظه في القاعدة
    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: hashedRefreshToken }
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
      }
    };
  }

  // ==============================================================
  // 6. FCM Tokens
  // ==============================================================

  async updateFcmToken(userId: string, token: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('المستخدم غير موجود');

    const tokens = new Set<string>(user.fcmTokens);
    tokens.add(token);

    await this.prisma.user.update({
      where: { id: userId },
      data: { fcmTokens: Array.from(tokens) },
    });
    
    return { success: true, message: 'تم تحديث توكن الإشعارات بنجاح' };
  }
}
