import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

import { AppConfigService } from './config/app-config.service';

@Injectable()
export class AppService {
  constructor(
    @InjectPinoLogger(AppService.name)
    private readonly logger: PinoLogger,
    private readonly config: AppConfigService,
  ) {}

  getHealth(): { status: 'ok'; uptime: number; version: string } {
    this.logger.debug('health check requested');

    return {
      status: 'ok',
      uptime: process.uptime(),
      version: this.config.appVersion,
    };
  }
}
