import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class SetupOrganizationDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

export class SetupAdminDto {
  @IsString()
  @MinLength(3)
  username!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(10)
  password!: string;
}

export enum AiProviderTypeDto {
  OLLAMA = 'OLLAMA',
  OPENAI = 'OPENAI',
  ANTHROPIC = 'ANTHROPIC',
  GEMINI = 'GEMINI',
  AZURE_OPENAI = 'AZURE_OPENAI',
  CUSTOM = 'CUSTOM',
}

export class SetupAiProviderDto {
  @IsEnum(AiProviderTypeDto)
  type!: AiProviderTypeDto;

  @IsOptional()
  @IsString()
  name?: string;

  /** Provider-specific fields: host/port/model for Ollama, apiKey/model for cloud, baseUrl/token for custom. */
  @IsObject()
  config!: Record<string, unknown>;
}

export enum NotificationChannelTypeDto {
  SMTP = 'SMTP',
  SLACK = 'SLACK',
  TELEGRAM = 'TELEGRAM',
  WHATSAPP = 'WHATSAPP',
}

export class SetupNotificationChannelDto {
  @IsEnum(NotificationChannelTypeDto)
  type!: NotificationChannelTypeDto;

  @IsOptional()
  @IsString()
  name?: string;

  @IsObject()
  config!: Record<string, unknown>;
}

export class CompleteSetupDto {
  @ValidateNested()
  @Type(() => SetupOrganizationDto)
  organization!: SetupOrganizationDto;

  @ValidateNested()
  @Type(() => SetupAdminDto)
  admin!: SetupAdminDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => SetupAiProviderDto)
  aiProvider?: SetupAiProviderDto;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SetupNotificationChannelDto)
  notificationChannels?: SetupNotificationChannelDto[];
}
