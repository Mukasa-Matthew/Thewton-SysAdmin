import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';
import { SshCheckService } from '../inventory/ssh-check.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Periodically re-runs the SSH reachability check for every server that has
 * credentials configured, keeping status and OS metadata fresh without user
 * interaction. Interval comes from HEALTH_CHECK_INTERVAL_SECONDS (default
 * 300; 0 disables the scheduler, which the tests rely on).
 */
@Injectable()
export class HealthSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HealthSchedulerService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sshCheck: SshCheckService,
    private readonly config: AppConfigService,
  ) {}

  onModuleInit(): void {
    const intervalSec = this.config.healthCheckIntervalSeconds;

    if (intervalSec <= 0) {
      this.logger.log('Health-check scheduler disabled (HEALTH_CHECK_INTERVAL_SECONDS <= 0)');
      return;
    }

    this.timer = setInterval(() => {
      void this.runChecks();
    }, intervalSec * 1000);
    this.timer.unref();
    this.logger.log(`Health-check scheduler running every ${intervalSec}s`);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async runChecks(): Promise<void> {
    if (this.running) {
      return;
    }

    this.running = true;

    try {
      const servers = await this.prisma.server.findMany({
        where: { sshKeyId: { not: null }, sshUsername: { not: null } },
        select: { id: true, orgId: true, name: true },
      });

      for (const server of servers) {
        try {
          const result = await this.sshCheck.check(server.orgId, server.id);

          this.logger.debug(
            `Health check ${server.name}: ${result.reachable ? 'reachable' : 'unreachable'}`,
          );
        } catch (error) {
          this.logger.warn(`Health check failed for ${server.name}: ${String(error)}`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
