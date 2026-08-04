import { Injectable, NotFoundException } from '@nestjs/common';
import type { Incident, IncidentOutcome, Prisma, TimeBucket } from '@prisma/client';
import type { ConfidenceEvidence } from '@aina/ai-core';

import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PatternsService } from './patterns.service';

export interface CreateFromDiagnosisInput {
  orgId: string;
  serverId?: string | null;
  alertId?: string | null;
  alertType: string;
  timeBucket: TimeBucket;
  narrativeText: string;
  rootCause?: string | null;
  recommendedFix?: string | null;
  confidenceScore?: number | null;
  confidenceEvidence?: ConfidenceEvidence | null;
}

@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly patterns: PatternsService,
    private readonly audit: AuditService,
  ) {}

  list(
    orgId: string,
    filters: { serverId?: string; alertType?: string; outcome?: IncidentOutcome },
    limit = 100,
  ) {
    return this.prisma.incident.findMany({
      where: {
        orgId,
        ...(filters.serverId ? { serverId: filters.serverId } : {}),
        ...(filters.alertType ? { alertType: filters.alertType } : {}),
        ...(filters.outcome ? { outcome: filters.outcome } : {}),
      },
      orderBy: { diagnosedAt: 'desc' },
      take: Math.min(limit, 500),
      include: {
        server: { select: { id: true, name: true, hostname: true } },
        alert: { select: { id: true, name: true, severity: true, status: true } },
      },
    });
  }

  async get(orgId: string, id: string) {
    const incident = await this.prisma.incident.findFirst({
      where: { id, orgId },
      include: {
        server: { select: { id: true, name: true, hostname: true } },
        alert: { select: { id: true, name: true, severity: true, status: true, summary: true } },
        knowledgeBaseEntries: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    return incident;
  }

  async createFromDiagnosis(input: CreateFromDiagnosisInput): Promise<Incident> {
    const incident = await this.prisma.incident.create({
      data: {
        orgId: input.orgId,
        serverId: input.serverId ?? null,
        alertId: input.alertId ?? null,
        alertType: input.alertType,
        timeBucket: input.timeBucket,
        narrativeText: input.narrativeText,
        rootCause: input.rootCause ?? null,
        recommendedFix: input.recommendedFix ?? null,
        outcome: 'OPEN',
        confidenceScore: input.confidenceScore ?? null,
        confidenceEvidence: (input.confidenceEvidence ??
          undefined) as Prisma.InputJsonValue | undefined,
        diagnosedAt: new Date(),
      },
    });

    await this.patterns.recordOccurrence({
      orgId: input.orgId,
      alertType: input.alertType,
      serverId: input.serverId,
      rootCause: input.rootCause,
      narrativeText: input.narrativeText,
    });

    return incident;
  }

  async updateOutcome(
    orgId: string,
    id: string,
    outcome: IncidentOutcome,
    resolutionNotes: string | undefined,
    actorUserId: string,
  ) {
    await this.get(orgId, id);

    const updated = await this.prisma.incident.update({
      where: { id },
      data: {
        outcome,
        resolutionNotes: resolutionNotes ?? null,
        resolvedAt: outcome === 'OPEN' ? null : new Date(),
      },
      include: {
        server: { select: { id: true, name: true, hostname: true } },
      },
    });

    await this.audit.record({
      action: 'memory.incident.outcome',
      orgId,
      actorUserId,
      details: { id, outcome },
    });

    return updated;
  }
}
