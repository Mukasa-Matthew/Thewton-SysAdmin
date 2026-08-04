import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, ValidateNested } from 'class-validator';

export class ProxmoxConfigDto {
  @IsString()
  @IsNotEmpty()
  host!: string;

  @IsString()
  @IsNotEmpty()
  tokenId!: string;

  @IsString()
  @IsNotEmpty()
  tokenSecret!: string;
}

export class CreateDiscoverySourceDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsIn(['PROXMOX'])
  type!: 'PROXMOX';

  @ValidateNested()
  @Type(() => ProxmoxConfigDto)
  config!: ProxmoxConfigDto;
}
