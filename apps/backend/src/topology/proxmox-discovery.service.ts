import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

import { TopologyService } from './topology.service';

export interface ProxmoxConfig {
  /** Base URL, e.g. https://pve.example.com:8006 */
  host: string;
  /** API token id, e.g. aina@pam!discovery */
  tokenId: string;
  tokenSecret: string;
}

interface ProxmoxNode {
  node: string;
  status?: string;
  maxcpu?: number;
  maxmem?: number;
}

interface ProxmoxGuest {
  vmid: number;
  name?: string;
  status?: string;
  maxmem?: number;
  cpus?: number;
}

export interface ProxmoxInventory {
  nodes: ProxmoxNode[];
  guests: { node: string; kind: 'qemu' | 'lxc'; guest: ProxmoxGuest }[];
}

/** Converts a Proxmox inventory into topology upsert operations. */
export function proxmoxInventoryToNodes(
  sourceId: string,
  inventory: ProxmoxInventory,
): {
  hypervisors: { externalId: string; name: string; metadata: Record<string, unknown> }[];
  guests: {
    externalId: string;
    name: string;
    hypervisorExternalId: string;
    metadata: Record<string, unknown>;
  }[];
} {
  return {
    hypervisors: inventory.nodes.map((node) => ({
      externalId: `proxmox:${sourceId}:node/${node.node}`,
      name: node.node,
      metadata: { status: node.status, maxcpu: node.maxcpu, maxmem: node.maxmem },
    })),
    guests: inventory.guests.map(({ node, kind, guest }) => ({
      externalId: `proxmox:${sourceId}:${kind}/${guest.vmid}`,
      name: guest.name ?? `${kind}-${guest.vmid}`,
      hypervisorExternalId: `proxmox:${sourceId}:node/${node}`,
      metadata: { kind, vmid: guest.vmid, status: guest.status, cpus: guest.cpus, maxmem: guest.maxmem },
    })),
  };
}

@Injectable()
export class ProxmoxDiscoveryService {
  private readonly logger = new Logger(ProxmoxDiscoveryService.name);

  constructor(private readonly topology: TopologyService) {}

  async discover(
    orgId: string,
    sourceId: string,
    config: ProxmoxConfig,
  ): Promise<{ hypervisors: number; guests: number }> {
    const inventory = await this.fetchInventory(config);
    const { hypervisors, guests } = proxmoxInventoryToNodes(sourceId, inventory);
    const nodeIdsByExternalId = new Map<string, string>();

    for (const hypervisor of hypervisors) {
      const id = await this.topology.upsertNode(orgId, {
        type: 'HYPERVISOR',
        name: hypervisor.name,
        externalId: hypervisor.externalId,
        sourceId,
        metadata: hypervisor.metadata,
      });

      nodeIdsByExternalId.set(hypervisor.externalId, id);
    }

    for (const guest of guests) {
      const id = await this.topology.upsertNode(orgId, {
        type: 'VM',
        name: guest.name,
        externalId: guest.externalId,
        sourceId,
        metadata: guest.metadata,
      });
      const hypervisorId = nodeIdsByExternalId.get(guest.hypervisorExternalId);

      if (hypervisorId) {
        await this.topology.upsertEdge(orgId, 'RUNS_ON', id, hypervisorId);
      }
    }

    await this.topology.pruneStaleNodes(
      orgId,
      `proxmox:${sourceId}:`,
      [...hypervisors.map((h) => h.externalId), ...guests.map((g) => g.externalId)],
    );

    this.logger.log(
      `Proxmox discovery for source ${sourceId}: ${hypervisors.length} node(s), ${guests.length} guest(s)`,
    );

    return { hypervisors: hypervisors.length, guests: guests.length };
  }

  private async fetchInventory(config: ProxmoxConfig): Promise<ProxmoxInventory> {
    const nodes = await this.request<ProxmoxNode[]>(config, '/api2/json/nodes');
    const guests: ProxmoxInventory['guests'] = [];

    for (const node of nodes) {
      const [qemu, lxc] = await Promise.all([
        this.request<ProxmoxGuest[]>(config, `/api2/json/nodes/${node.node}/qemu`),
        this.request<ProxmoxGuest[]>(config, `/api2/json/nodes/${node.node}/lxc`),
      ]);

      guests.push(
        ...qemu.map((guest) => ({ node: node.node, kind: 'qemu' as const, guest })),
        ...lxc.map((guest) => ({ node: node.node, kind: 'lxc' as const, guest })),
      );
    }

    return { nodes, guests };
  }

  private async request<T>(config: ProxmoxConfig, path: string): Promise<T> {
    const base = config.host.replace(/\/$/, '');
    let response: Response;

    try {
      response = await fetch(`${base}${path}`, {
        headers: { Authorization: `PVEAPIToken=${config.tokenId}=${config.tokenSecret}` },
      });
    } catch (error) {
      this.logger.warn(`Proxmox unreachable: ${String(error)}`);
      throw new BadGatewayException('Proxmox API is unreachable');
    }

    if (!response.ok) {
      throw new BadGatewayException(`Proxmox API error (${response.status})`);
    }

    const body = (await response.json()) as { data: T };

    return body.data;
  }
}
