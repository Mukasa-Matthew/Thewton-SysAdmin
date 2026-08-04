import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { IncidentPattern } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PatternsService {
  constructor(private readonly prisma: PrismaService) {}

  list(orgId: string, limit = 50) {
    return this.prisma.incidentPattern.findMany({
      where: { orgId },
      orderBy: [{ occurrenceCount: 'desc' }, { lastSeenAt: 'desc' }],
      take: Math.min(limit, 200),
      include: { server: { select: { id: true, name: true, hostname: true } } },
    });
  }

  /** Upsert a recurring-pattern aggregate when a new incident is recorded. */
  async recordOccurrence(input: {
    orgId: string;
    alertType: string;
    serverId?: string | null;
    rootCause?: string | null;
    narrativeText: string;
  }): Promise<IncidentPattern> {
    const fingerprint = fingerprintPattern(input.alertType, input.rootCause, input.serverId);

    return this.prisma.incidentPattern.upsert({
      where: { orgId_fingerprint: { orgId: input.orgId, fingerprint } },
      create: {
        orgId: input.orgId,
        alertType: input.alertType,
        serverId: input.serverId ?? null,
        fingerprint,
        occurrenceCount: 1,
        lastSeenAt: new Date(),
        sampleNarrative: input.narrativeText.slice(0, 500),
      },
      update: {
        occurrenceCount: { increment: 1 },
        lastSeenAt: new Date(),
        sampleNarrative: input.narrativeText.slice(0, 500),
      },
    });
  }
}

function fingerprintPattern(
  alertType: string,
  rootCause: string | null | undefined,
  serverId: string | null | undefined,
): string {
  const normalizedCause = (rootCause ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  const material = `${alertType}|${normalizedCause}|${serverId ?? '*'}`;
  return createHash('sha256').update(material).digest('hex').slice(0, 32);
}
