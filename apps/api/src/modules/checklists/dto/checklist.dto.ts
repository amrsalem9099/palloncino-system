import { IsString, IsBoolean, IsOptional, IsEnum, IsUUID, IsNumber, IsArray } from 'class-validator';
import { ChecklistPhase } from '@prisma/client';

export class CreateChecklistItemDto {
  @IsUUID('4')
  jobOrderId: string;

  @IsEnum(ChecklistPhase)
  phase: ChecklistPhase;

  @IsString()
  title: string;

  @IsOptional()
  @IsBoolean()
  isRental?: boolean;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateChecklistItemDto {
  @IsOptional()
  @IsBoolean()
  isChecked?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  proofImages?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}
