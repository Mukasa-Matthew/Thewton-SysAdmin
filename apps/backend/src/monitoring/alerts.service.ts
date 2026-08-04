import { Injectable, Logger } from '@nestjs/common';
import type { Alert, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

/** Shape of a single alert inside an Alertmanager webhook payload. */
export interface AlertmanagerAlert {
  status: 'firing' | 'resolved';
  labels: Record<string, string>;
  annotations?: Record<string, string>;
  startsAt: string;
  endsAt?: string;
  fingerprint: string;
}

export interface AlertmanagerWebhookPayload {
  alerts?: AlertmanagerAlert[];
}

/** Alertmanager uses this sentinel when an alert has not ended. */
const NO_END_DATE_PREFIX = '0001-01-01';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async ingest(payload: AlertmanagerWebhookPayload): Promise<{ ingested: number }> {
    const alerts = payload.alerts ?? [];

    for (const alert of alerts) {
      const startsAt = new Date(alert.startsAt);
      const endsAt =
        alert.endsAt && !alert.endsAt.startsWith(NO_END_DATE_PREFIX)
          ? new Date(alert.endsAt)
          : null;
      const status = alert.status === 'resolved' ? 'RESOLVED' : 'FIRING';

      // The service-discovery endpoint attaches server_id / org_id labels to
      // every scrape target, so alerts arrive pre-correlated with inventory.
      const serverId = await this.resolveServerId(alert.labels);
      const orgId = alert.labels.org_id ?? null;

      const data = {
        name: alert.labels.alertname ?? 'unknown',
        severity: alert.labels.severity ?? null,
        status,
        endsAt,
        summary: alert.annotations?.summary ?? null,
        description: alert.annotations?.description ?? null,
        labels: alert.labels as Prisma.InputJsonValue,
        serverId,
        orgId,
      } as const;

      await this.prisma.alert.upsert({
        where: { fingerprint_startsAt: { fingerprint: alert.fingerprint, startsAt } },
        create: { ...data, fingerprint: alert.fingerprint, startsAt },
        update: data,
      });
    }

    if (alerts.length > 0) {
      this.logger.log(`Ingested ${alerts.length} alert(s) from Alertmanager`);
    }

    return { ingested: alerts.length };
  }

  list(orgId: string, status?: 'FIRING' | 'RESOLVED', limit = 100): Promise<Alert[]> {
    return this.prisma.alert.findMany({
      where: { orgId, ...(status ? { status } : {}) },
      orderBy: { startsAt: 'desc' },
      take: Math.min(limit, 500),
      include: { server: { select: { id: true, name: true, hostname: true } } },
    });
  }

  findById(orgId: string, id: string) {
    return this.prisma.alert.findFirst({
      where: { id, orgId },
      include: {
        server: {
          select: {
            id: true,
            name: true,
            hostname: true,
            status: true,
            osName: true,
            osVersion: true,
            nodeExporterPort: true,
          },
        },
      },
    });
  }

  private async resolveServerId(labels: Record<string, string>): Promise<string | null> {
    if (!labels.server_id) {
      return null;
    }

    // Guard against stale labels for servers that were deleted.
    const server = await this.prisma.server.findUnique({ where: { id: labels.server_id } });

    return server?.id ?? null;
  }
}
