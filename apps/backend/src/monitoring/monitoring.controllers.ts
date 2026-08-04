import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { Post } from '@nestjs/common';
import type { Alert } from '@prisma/client';

import { CurrentUser, Public, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS } from '../rbac/permissions';
import { AlertsService, type AlertmanagerWebhookPayload } from './alerts.service';
import { LokiService, type LogLine } from './loki.service';
import { PrometheusService, type SeriesPoint } from './prometheus.service';

const RANGES: Record<string, number> = {
  '15m': 15 * 60,
  '1h': 60 * 60,
  '6h': 6 * 60 * 60,
  '24h': 24 * 60 * 60,
};

export interface ServerMetrics {
  range: string;
  stepSec: number;
  cpu: SeriesPoint[];
  memory: SeriesPoint[];
  disk: SeriesPoint[];
}

/** Prometheus http_sd_config target group. */
interface SdTargetGroup {
  targets: string[];
  labels: Record<string, string>;
}

@Controller('metrics')
export class MetricsSdController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * HTTP service discovery for Prometheus (http_sd_config). Public because
   * Prometheus polls it from inside the Docker network without credentials;
   * it exposes only hostnames and IDs, never secrets.
   */
  @Public()
  @Get('sd')
  async serviceDiscovery(): Promise<SdTargetGroup[]> {
    const servers = await this.prisma.server.findMany({
      where: { monitoringEnabled: true },
      select: { id: true, orgId: true, name: true, hostname: true, nodeExporterPort: true },
    });

    return servers.map((server) => ({
      targets: [`${server.hostname}:${server.nodeExporterPort}`],
      labels: {
        server_id: server.id,
        server_name: server.name,
        org_id: server.orgId,
      },
    }));
  }
}

@Controller('servers')
export class ServerMetricsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prometheus: PrometheusService,
    private readonly loki: LokiService,
    private readonly config: AppConfigService,
  ) {}

  @Get(':id/metrics')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  async metrics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('range') range = '1h',
  ): Promise<ServerMetrics> {
    const server = await this.getServer(user.orgId, id);
    const rangeSec = RANGES[range] ?? RANGES['1h'];
    const stepSec = Math.max(
      this.config.metricsMinStepSeconds,
      Math.round(rangeSec / this.config.metricsResolutionPoints),
    );
    const end = Math.floor(Date.now() / 1000);
    const start = end - rangeSec;
    const instance = `${server.hostname}:${server.nodeExporterPort}`;
    const excludedFstypes = this.config.metricsExcludedFstypes;

    const cpuQuery = `100 * (1 - avg(rate(node_cpu_seconds_total{mode="idle",instance="${instance}"}[2m])))`;
    const memQuery = `100 * (1 - node_memory_MemAvailable_bytes{instance="${instance}"} / node_memory_MemTotal_bytes{instance="${instance}"})`;
    const diskQuery = `max(100 * (1 - node_filesystem_avail_bytes{instance="${instance}",fstype!~"${excludedFstypes}"} / node_filesystem_size_bytes{instance="${instance}",fstype!~"${excludedFstypes}"}))`;

    const [cpu, memory, disk] = await Promise.all([
      this.prometheus.queryRange(cpuQuery, start, end, stepSec),
      this.prometheus.queryRange(memQuery, start, end, stepSec),
      this.prometheus.queryRange(diskQuery, start, end, stepSec),
    ]);

    return { range, stepSec, cpu, memory, disk };
  }

  @Get(':id/logs')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  async logs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('range') range = '1h',
    @Query('limit') limit?: string,
  ): Promise<LogLine[]> {
    const server = await this.getServer(user.orgId, id);
    const rangeSec = RANGES[range] ?? RANGES['1h'];
    const requested = Number.parseInt(limit ?? '', 10) || this.config.logsDefaultLimit;
    const take = Math.min(requested, this.config.logsMaxLimit);

    // Promtail labels each stream with instance = hostname (container name in
    // the local stack), which matches the inventory hostname.
    return this.loki.queryRecent(`{instance="${server.hostname}"}`, rangeSec, take);
  }

  private async getServer(orgId: string, id: string) {
    const server = await this.prisma.server.findFirst({
      where: { id, orgId },
      select: { id: true, hostname: true, nodeExporterPort: true },
    });

    if (!server) {
      throw new NotFoundException('Server not found');
    }

    return server;
  }
}

@Controller('alerts')
export class AlertsController {
  constructor(
    private readonly alerts: AlertsService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Alertmanager webhook receiver. Public because Alertmanager cannot obtain a
   * JWT; when ALERTMANAGER_WEBHOOK_TOKEN is set, the token query param must match.
   */
  @Public()
  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Body() payload: AlertmanagerWebhookPayload,
    @Query('token') token?: string,
  ): Promise<{ ingested: number }> {
    const expected = this.config.alertmanagerWebhookToken;

    if (expected && token !== expected) {
      throw new UnauthorizedException('Invalid webhook token');
    }

    return this.alerts.ingest(payload);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: 'FIRING' | 'RESOLVED',
    @Query('limit') limit?: string,
  ): Promise<Alert[]> {
    return this.alerts.list(
      user.orgId,
      status === 'FIRING' || status === 'RESOLVED' ? status : undefined,
      Number.parseInt(limit ?? '100', 10) || 100,
    );
  }
}
