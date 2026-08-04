import { Injectable, NotFoundException } from '@nestjs/common';
import type { KnowledgeBaseEntry } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { IncidentsService } from './incidents.service';

@Injectable()
export class KnowledgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incidents: IncidentsService,
    private readonly audit: AuditService,
  ) {}

  list(orgId: string, limit = 100) {
    return this.prisma.knowledgeBaseEntry.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
      include: {
        server: { select: { id: true, name: true } },
        sourceIncident: { select: { id: true, alertType: true } },
      },
    });
  }

  async create(
    orgId: string,
    input: {
      title: string;
      body: string;
      serverId?: string;
      alertType?: string;
      sourceIncidentId?: string;
    },
    actorUserId: string,
  ): Promise<KnowledgeBaseEntry> {
    const entry = await this.prisma.knowledgeBaseEntry.create({
      data: {
        orgId,
        title: input.title,
        body: input.body,
        serverId: input.serverId ?? null,
        alertType: input.alertType ?? null,
        sourceIncidentId: input.sourceIncidentId ?? null,
        approvedByUserId: actorUserId,
      },
    });

    await this.audit.record({
      action: 'memory.knowledge.created',
      orgId,
      actorUserId,
      details: { id: entry.id, title: entry.title },
    });

    return entry;
  }

  /**
   * Engineer approves a diagnosed fix: mark the incident RESOLVED and write
   * the approved remediation into the knowledge base.
   */
  async approveIncident(
    orgId: string,
    incidentId: string,
    actorUserId: string,
    notes?: string,
  ) {
    const incident = await this.incidents.get(orgId, incidentId);

    const recommended =
      incident.recommendedFix?.trim() ||
      notes?.trim() ||
      'Remediation approved without additional notes.';

    const [updatedIncident, entry] = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.incident.update({
        where: { id: incidentId },
        data: {
          outcome: 'RESOLVED',
          resolutionNotes: notes ?? incident.resolutionNotes,
          resolvedAt: new Date(),
        },
      });

      const kb = await tx.knowledgeBaseEntry.create({
        data: {
          orgId,
          serverId: incident.serverId,
          alertType: incident.alertType,
          title: `Approved fix: ${incident.alertType}`,
          body: [
            recommended,
            incident.rootCause ? `Root cause: ${incident.rootCause}` : null,
            notes ? `Engineer notes: ${notes}` : null,
          ]
            .filter(Boolean)
            .join('\n\n'),
          sourceIncidentId: incident.id,
          approvedByUserId: actorUserId,
        },
      });

      return [updated, kb] as const;
    });

    await this.audit.record({
      action: 'memory.incident.approved',
      orgId,
      actorUserId,
      details: { incidentId, knowledgeId: entry.id },
    });

    if (!updatedIncident) {
      throw new NotFoundException('Incident not found');
    }

    return { incident: updatedIncident, knowledge: entry };
  }
}
