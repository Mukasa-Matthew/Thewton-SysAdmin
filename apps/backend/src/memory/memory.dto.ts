import { IncidentOutcome } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateIncidentDto {
  @IsEnum(IncidentOutcome)
  outcome!: IncidentOutcome;

  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}

export class ApproveIncidentDto {
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateKnowledgeDto {
  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  body!: string;

  @IsOptional()
  @IsString()
  serverId?: string;

  @IsOptional()
  @IsString()
  alertType?: string;

  @IsOptional()
  @IsString()
  sourceIncidentId?: string;
}
