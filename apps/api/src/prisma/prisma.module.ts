import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // يجعل PrismaService متاحاً في كل الموديولات بدون import صريح
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
