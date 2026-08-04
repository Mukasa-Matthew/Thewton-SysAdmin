import { Controller, Get } from '@nestjs/common';

import { AppService } from './app.service';
import { Public } from './auth/auth.decorators';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get('health')
  getHealth(): { status: 'ok'; uptime: number; version: string } {
    return this.appService.getHealth();
  }
}
