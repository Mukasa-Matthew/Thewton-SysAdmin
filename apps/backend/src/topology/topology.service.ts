import { Injectable } from '@nestjs/common';
import type { InfraEdgeType, InfraNodeType, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

export interface TopologyGraph {
  nodes: {
    id: string;
    type: InfraNodeType;
    name: string;
    externalId: string;
    serverId: string | null;
    metadata: unknown;
    lastSeenAt: Date;
  }[];
  edges: { id: string; type: InfraEdgeType; fromId: string; toId: string }[];
}

export interface UpsertNodeInput {
  type: InfraNodeType;
  name: string;
  externalId: string;
  metadata?: Record<string, unknown>;
  serverId?: string | null;
  sourceId?: string | null;
}

@Injectable()
export class TopologyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the full topology graph, syncing server nodes from inventory first. */
  async getGraph(orgId: string): Promise<TopologyGraph> {
    await this.syncServerNodes(orgId);

    const [nodes, edges] = await Promise.all([
      this.prisma.infraNode.findMany({ where: { orgId }, orderBy: { name: 'asc' } }),
      this.prisma.infraEdge.findMany({ where: { orgId } }),
    ]);

    return {
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type,
        name: node.name,
        externalId: node.externalId,
        serverId: node.serverId,
        metadata: node.metadata,
        lastSeenAt: node.lastSeenAt,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        type: edge.type,
        fromId: edge.fromId,
        toId: edge.toId,
      })),
    };
  }

  /** Ensures every inventory server has a SERVER node (and prunes orphans). */
  async syncServerNodes(orgId: string): Promise<void> {
    const servers = await this.prisma.server.findMany({
      where: { orgId },
      select: { id: true, name: true, hostname: true, status: true, osName: true },
    });

    for (const server of servers) {
      await this.upsertNode(orgId, {
        type: 'SERVER',
        name: server.name,
        externalId: `server:${server.id}`,
        serverId: server.id,
        metadata: { hostname: server.hostname, status: server.status, os: server.osName },
      });
    }

    // Server nodes cascade-delete with their server row, so no manual pruning
    // is needed here; only refresh names/metadata above.
  }

  async upsertNode(orgId: string, input: UpsertNodeInput): Promise<string> {
    const metadata = (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined;
    const node = await this.prisma.infraNode.upsert({
      where: { orgId_externalId: { orgId, externalId: input.externalId } },
      create: {
        orgId,
        type: input.type,
        name: input.name,
        externalId: input.externalId,
        metadata,
        serverId: input.serverId ?? null,
        sourceId: input.sourceId ?? null,
      },
      update: {
        name: input.name,
        metadata,
        lastSeenAt: new Date(),
      },
      select: { id: true },
    });

    return node.id;
  }

  async upsertEdge(
    orgId: string,
    type: InfraEdgeType,
    fromId: string,
    toId: string,
  ): Promise<void> {
    await this.prisma.infraEdge.upsert({
      where: { fromId_toId_type: { fromId, toId, type } },
      create: { orgId, type, fromId, toId },
      update: {},
    });
  }

  /** Deletes nodes matching an externalId prefix that were not seen in the latest run. */
  async pruneStaleNodes(orgId: string, externalIdPrefix: string, seenExternalIds: string[]) {
    await this.prisma.infraNode.deleteMany({
      where: {
        orgId,
        externalId: { startsWith: externalIdPrefix, notIn: seenExternalIds },
      },
    });
  }
}
