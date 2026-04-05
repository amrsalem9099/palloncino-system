import { IsString, IsNotEmpty, IsPhoneNumber, Length, IsOptional, IsEmail, MinLength, IsEnum } from 'class-validator';

// ==============================================================
// 1. Customer Authentication (OTP Based)
// ==============================================================

export class RequestOtpDto {
  @IsPhoneNumber('SA', { message: 'رقم الهاتف يجب أن يكون سعودياً صحيحاً' })
  @IsNotEmpty({ message: 'رقم الهاتف مطلوب' })
  phone: string;
}

export class VerifyOtpDto {
  @IsPhoneNumber('SA', { message: 'رقم الهاتف يجب أن يكون سعودياً صحيحاً' })
  @IsNotEmpty({ message: 'رقم الهاتف مطلوب' })
  phone: string;

  @IsString()
  @Length(4, 6, { message: 'رمز التحقق يجب أن يكون بين 4 إلى 6 أرقام' })
  @IsNotEmpty({ message: 'رمز التحقق مطلوب' })
  otp: string;
}

// ==============================================================
// 1.5. Customer Authentication (Email & Password Based)
// ==============================================================

export class CustomerEmailRegisterDto {
  @IsString({ message: 'الاسم مطلوب' })
  @IsNotEmpty({ message: 'الاسم لتسجيل الحساب مطلوب' })
  name: string;

  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  @IsNotEmpty({ message: 'البريد الإلكتروني مطلوب' })
  email: string;

  @IsPhoneNumber('SA', { message: 'رقم الهاتف يجب أن يكون سعودياً صحيحاً' })
  @IsNotEmpty({ message: 'رقم الهاتف الإلزامي مطلوب' })
  phone: string;

  @IsString()
  @MinLength(8, { message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' })
  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  password: string;
}

export class CustomerEmailLoginDto {
  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  @IsNotEmpty({ message: 'البريد الإلكتروني مطلوب' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' })
  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  password: string;
}

// ==============================================================
// 2. Admin & Staff Authentication (Password Based)
// ==============================================================

export class AdminLoginDto {
  @IsString()
  @IsOptional()
  phone?: string;

  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  @IsOptional()
  email?: string;

  @IsString()
  @MinLength(8, { message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' })
  @IsNotEmpty({ message: 'كلمة المرور مطلوبة' })
  password: string;
}

// ==============================================================
// 3. Token Management & Notifications
// ==============================================================

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'رمز التجديد (Refresh Token) مطلوب' })
  refreshToken: string;
}

export class UpdateFcmTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'رمز FCM مطلوب' })
  token: string;

  @IsEnum(['android', 'ios', 'web'], { message: 'نوع المنصة غير صالح' })
  @IsNotEmpty({ message: 'نوع المنصة مطلوب' })
  platform: 'android' | 'ios' | 'web';
}
