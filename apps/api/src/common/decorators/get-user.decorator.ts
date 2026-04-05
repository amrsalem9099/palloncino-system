import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '../../modules/auth/interfaces/auth.interface';

// Custom Decorator لاستخراج بيانات المستخدم الموثق بـ JWT
export const GetUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser;

    if (!user) {
      return null; // سيتم صده بواسطة AuthGuard مسبقاً إذا تم استخدامه، كاحتياط
    }

    // إذا تم تمرير مفتاح محدد (مثل GetUser('id')) يتم إرجاعه فقط، وإلا نرجع الكائن بالكامل
    return data ? user[data] : user;
  },
);
