import { Injectable } from '@nestjs/common';
import type { PriorIncidentRef } from '@aina/ai-core';
import type { KnowledgeBaseEntry, TimeBucket } from '@prisma/client';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

export interface RetrievalQuery {
  orgId: string;
  serverId?: string | null;
  alertType: string;
  timeBucket: TimeBucket;
  narrative: string;
  limit?: number;
  /** Exclude an incident id (e.g. the one currently being diagnosed). */
  excludeIncidentId?: string;
}

export interface RetrievedMemory {
  incidents: PriorIncidentRef[];
  knowledge: KnowledgeBaseEntry[];
}

@Injectable()
export class RetrieverService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Hybrid retrieval: structured filters first, then rank by full-text /
   * trigram similarity on narrative text. No external embeddings.
   */
  async retrieve(query: RetrievalQuery): Promise<RetrievedMemory> {
    const limit = query.limit ?? 8;
    const narrative = query.narrative.trim() || query.alertType;

    const [incidentRows, knowledge] = await Promise.all([
      this.retrieveIncidents(query, narrative, limit),
      this.retrieveKnowledge(query, narrative, Math.min(limit, 6)),
    ]);

    return { incidents: incidentRows, knowledge };
  }

  private async retrieveIncidents(
    query: RetrievalQuery,
    narrative: string,
    limit: number,
  ): Promise<PriorIncidentRef[]> {
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        alert_type: string;
        outcome: string;
        time_bucket: string;
        diagnosed_at: Date;
        root_cause: string | null;
        narrative_text: string;
      }[]
    >(Prisma.sql`
      SELECT
        i.id,
        i.alert_type,
        i.outcome::text AS outcome,
        i.time_bucket::text AS time_bucket,
        i.diagnosed_at,
        i.root_cause,
        i.narrative_text
      FROM incidents i
      WHERE i.org_id = ${query.orgId}
        AND i.merged_into_pattern_id IS NULL
        ${query.excludeIncidentId ? Prisma.sql`AND i.id <> ${query.excludeIncidentId}` : Prisma.empty}
        AND (
          i.alert_type = ${query.alertType}
          OR (${query.serverId ?? null}::text IS NOT NULL AND i.server_id = ${query.serverId ?? null})
          OR i.narrative_text % ${narrative}
          OR to_tsvector('english', coalesce(i.narrative_text, ''))
               @@ plainto_tsquery('english', ${narrative})
        )
      ORDER BY
        (
          CASE WHEN i.alert_type = ${query.alertType} THEN 2.0 ELSE 0.0 END
          + CASE
              WHEN ${query.serverId ?? null}::text IS NOT NULL AND i.server_id = ${query.serverId ?? null}
              THEN 1.5 ELSE 0.0
            END
          + CASE WHEN i.time_bucket = ${query.timeBucket}::"TimeBucket" THEN 0.75 ELSE 0.0 END
          + COALESCE(ts_rank(
              to_tsvector('english', coalesce(i.narrative_text, '')),
              plainto_tsquery('english', ${narrative})
            ), 0) * 2.0
          + COALESCE(similarity(i.narrative_text, ${narrative}), 0) * 3.0
        ) DESC,
        i.diagnosed_at DESC
      LIMIT ${limit}
    `);

    return rows.map((row) => ({
      id: row.id,
      alertType: row.alert_type,
      outcome: row.outcome,
      timeBucket: row.time_bucket,
      diagnosedAt: row.diagnosed_at.toISOString(),
      rootCause: row.root_cause,
      narrativeText: row.narrative_text,
    }));
  }

  private async retrieveKnowledge(
    query: RetrievalQuery,
    narrative: string,
    limit: number,
  ): Promise<KnowledgeBaseEntry[]> {
    const similarIds = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT k.id
      FROM knowledge_base_entries k
      WHERE k.org_id = ${query.orgId}
        AND (k.body % ${narrative} OR k.title % ${narrative})
      ORDER BY greatest(
        COALESCE(similarity(k.body, ${narrative}), 0),
        COALESCE(similarity(k.title, ${narrative}), 0)
      ) DESC
      LIMIT ${limit}
    `);

    const structured = await this.prisma.knowledgeBaseEntry.findMany({
      where: {
        orgId: query.orgId,
        OR: [
          { alertType: query.alertType },
          ...(query.serverId ? [{ serverId: query.serverId }] : []),
          ...(similarIds.length > 0 ? [{ id: { in: similarIds.map((row) => row.id) } }] : []),
        ],
      },
      take: 40,
      orderBy: { createdAt: 'desc' },
    });

    const score = (entry: KnowledgeBaseEntry): number => {
      let value = 0;
      if (entry.alertType === query.alertType) value += 2;
      if (query.serverId && entry.serverId === query.serverId) value += 1.5;
      if (similarIds.some((row) => row.id === entry.id)) value += 1;
      return value;
    };

    return structured.sort((a, b) => score(b) - score(a)).slice(0, limit);
  }
}
