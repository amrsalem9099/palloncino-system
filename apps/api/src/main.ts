import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Global Validation Pipe — يطبق class-validator تلقائياً على كل الطلبات
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // يزيل أي حقول غير موجودة في الـ DTO
      forbidNonWhitelisted: true, // يرمي خطأ إذا أرسل العميل حقول زائدة
      transform: true,           // يحول الأنواع تلقائياً (string → number)
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // CORS — open for mobile app access
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // API Prefix
  const prefix = config.get('API_PREFIX', 'api/v1');
  app.setGlobalPrefix(prefix);

  const port = config.get('PORT', 3000);
  await app.listen(port, '0.0.0.0');

  console.log(`
  ╔══════════════════════════════════════════╗
  ║     🎈 Palloncino API is running!        ║
  ║     📍 http://localhost:${port}/${prefix}     ║
  ║     🌍 Environment: ${config.get('NODE_ENV', 'development')}     ║
  ╚══════════════════════════════════════════╝
  `);
}

bootstrap();
