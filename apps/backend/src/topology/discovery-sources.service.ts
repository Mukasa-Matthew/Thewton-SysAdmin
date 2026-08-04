import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProxmoxDiscoveryService, type ProxmoxConfig } from './proxmox-discovery.service';

export interface DiscoverySourceSummary {
  id: string;
  name: string;
  type: string;
  lastRunAt: Date | null;
  lastRunStatus: string | null;
  createdAt: Date;
}

const SUMMARY_SELECT = {
  id: true,
  name: true,
  type: true,
  lastRunAt: true,
  lastRunStatus: true,
  createdAt: true,
} as const;

@Injectable()
export class DiscoverySourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly proxmox: ProxmoxDiscoveryService,
  ) {}

  list(orgId: string): Promise<DiscoverySourceSummary[]> {
    return this.prisma.discoverySource.findMany({
      where: { orgId },
      select: SUMMARY_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    orgId: string,
    actorUserId: string,
    input: { name: string; type: 'PROXMOX'; config: ProxmoxConfig },
  ): Promise<DiscoverySourceSummary> {
    const source = await this.prisma.discoverySource.create({
      data: {
        orgId,
        name: input.name,
        type: input.type,
        encryptedConfig: this.crypto.encryptJson(input.config),
      },
      select: SUMMARY_SELECT,
    });

    await this.audit.record({
      action: 'discovery.source.created',
      orgId,
      actorUserId,
      details: { sourceId: source.id, name: source.name, type: source.type },
    });

    return source;
  }

  async remove(orgId: string, actorUserId: string, id: string): Promise<void> {
    const source = await this.prisma.discoverySource.findFirst({ where: { id, orgId } });

    if (!source) {
      throw new NotFoundException('Discovery source not found');
    }

    await this.prisma.discoverySource.delete({ where: { id } });
    await this.audit.record({
      action: 'discovery.source.deleted',
      orgId,
      actorUserId,
      details: { sourceId: id, name: source.name },
    });
  }

  /** Runs discovery for the source and records the outcome on the row. */
  async run(
    orgId: string,
    actorUserId: string,
    id: string,
  ): Promise<{ status: string; hypervisors?: number; guests?: number }> {
    const source = await this.prisma.discoverySource.findFirst({ where: { id, orgId } });

    if (!source) {
      throw new NotFoundException('Discovery source not found');
    }

    if (source.type !== 'PROXMOX') {
      throw new BadRequestException(`Unsupported discovery source type: ${source.type}`);
    }

    const config = this.crypto.decryptJson<ProxmoxConfig>(source.encryptedConfig);
    let status: string;
    let result: { hypervisors: number; guests: number } | null = null;

    try {
      result = await this.proxmox.discover(orgId, id, config);
      status = `ok: ${result.hypervisors} node(s), ${result.guests} guest(s)`;
    } catch (error) {
      status = `error: ${error instanceof Error ? error.message : String(error)}`;
    }

    await this.prisma.discoverySource.update({
      where: { id },
      data: { lastRunAt: new Date(), lastRunStatus: status },
    });
    await this.audit.record({
      action: 'discovery.source.run',
      orgId,
      actorUserId,
      details: { sourceId: id, status },
    });

    return { status, ...(result ?? {}) };
  }
}
