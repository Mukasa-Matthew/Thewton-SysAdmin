import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

export interface TimelineEvent {
  id: string;
  kind: 'incident' | 'knowledge';
  at: Date;
  title: string;
  detail: string;
  outcome?: string;
  alertType?: string | null;
  confidenceScore?: number | null;
}

@Injectable()
export class TimelineService {
  constructor(private readonly prisma: PrismaService) {}

  async forServer(orgId: string, serverId: string): Promise<TimelineEvent[]> {
    const server = await this.prisma.server.findFirst({
      where: { id: serverId, orgId },
      select: { id: true },
    });

    if (!server) {
      throw new NotFoundException('Server not found');
    }

    const [incidents, knowledge] = await Promise.all([
      this.prisma.incident.findMany({
        where: { orgId, serverId },
        orderBy: { diagnosedAt: 'desc' },
        take: 100,
      }),
      this.prisma.knowledgeBaseEntry.findMany({
        where: { orgId, serverId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    const events: TimelineEvent[] = [
      ...incidents.map(
        (incident): TimelineEvent => ({
          id: incident.id,
          kind: 'incident',
          at: incident.diagnosedAt,
          title: incident.alertType,
          detail: incident.rootCause ?? incident.narrativeText.slice(0, 240),
          outcome: incident.outcome,
          alertType: incident.alertType,
          confidenceScore: incident.confidenceScore,
        }),
      ),
      ...knowledge.map(
        (entry): TimelineEvent => ({
          id: entry.id,
          kind: 'knowledge',
          at: entry.createdAt,
          title: entry.title,
          detail: entry.body.slice(0, 240),
          alertType: entry.alertType,
        }),
      ),
    ];

    return events.sort((a, b) => b.at.getTime() - a.at.getTime());
  }
}
