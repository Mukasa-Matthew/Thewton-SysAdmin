import { Body, Controller, Get, Ip, Post } from '@nestjs/common';

import { Public } from '../auth/auth.decorators';
import { CompleteSetupDto } from './setup.dto';
import { SetupService, type SetupStatus } from './setup.service';

@Controller('setup')
export class SetupController {
  constructor(private readonly setupService: SetupService) {}

  @Public()
  @Get('status')
  status(): Promise<SetupStatus> {
    return this.setupService.getStatus();
  }

  @Public()
  @Post('complete')
  complete(@Body() dto: CompleteSetupDto, @Ip() ip: string): Promise<{ organizationId: string }> {
    return this.setupService.complete(dto, ip);
  }
}
