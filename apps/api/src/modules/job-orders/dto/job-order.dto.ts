import { IsString, IsOptional, IsEnum, IsUUID, IsDateString } from 'class-validator';
import { ExecutionType, JobOrderStatus } from '@prisma/client';

export class CreateJobOrderDto {
  @IsUUID('4')
  orderId: string;

  @IsUUID('4')
  branchId: string;

  @IsEnum(ExecutionType)
  executionType: ExecutionType;

  @IsDateString()
  scheduledAt: string;

  @IsOptional()
  @IsString()
  notes?: string;
  
  @IsOptional()
  @IsString()
  adminNotes?: string;
}

export class UpdateJobOrderDto {
  @IsOptional()
  @IsEnum(JobOrderStatus)
  status?: JobOrderStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  adminNotes?: string;
}
