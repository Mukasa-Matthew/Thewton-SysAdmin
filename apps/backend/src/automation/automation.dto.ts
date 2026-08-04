import { AutomationActionType } from '@prisma/client';
import {
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class ProposeActionDto {
  @IsUUID()
  serverId!: string;

  @IsOptional()
  @IsUUID()
  incidentId?: string;

  @IsEnum(AutomationActionType)
  type!: AutomationActionType;

  @IsObject()
  params!: Record<string, unknown>;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  rationale?: string;
}
