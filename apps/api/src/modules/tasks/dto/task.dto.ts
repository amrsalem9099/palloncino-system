import { IsString, IsOptional, IsEnum, IsUUID, IsDateString } from 'class-validator';
import { TaskType, TaskStatus } from '@prisma/client';

export class CreateTaskDto {
  @IsUUID('4')
  jobOrderId: string;

  @IsString()
  title: string;

  @IsEnum(TaskType)
  type: TaskType;

  @IsOptional()
  @IsUUID('4')
  assignedToId?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateTaskDto {
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsUUID('4')
  assignedToId?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
