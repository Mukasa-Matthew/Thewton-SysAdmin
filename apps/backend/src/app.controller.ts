import { Controller, Get } from '@nestjs/common';

import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth(): { status: 'ok'; uptime: number; version: string } {
    return this.appService.getHealth();
  }
}
