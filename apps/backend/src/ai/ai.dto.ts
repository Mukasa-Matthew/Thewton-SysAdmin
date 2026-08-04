import { AiProviderType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateAiProviderDto {
  @IsEnum(AiProviderType)
  type!: AiProviderType;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  /** Provider-specific fields (host/port/model, apiKey, baseUrl, ...). */
  @IsObject()
  config!: Record<string, unknown>;
}

export class UpdateAiProviderDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class TestAiProviderDto {
  /** Test a saved provider by id. */
  @IsOptional()
  @IsUUID()
  id?: string;

  /** Or test an unsaved type+config pair (e.g. from the settings form). */
  @ValidateIf((dto: TestAiProviderDto) => !dto.id)
  @IsEnum(AiProviderType)
  type?: AiProviderType;

  @ValidateIf((dto: TestAiProviderDto) => !dto.id)
  @IsObject()
  config?: Record<string, unknown>;
}
