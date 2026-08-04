import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { AuditService } from '../audit/audit.service';
import { SshCheckService } from '../inventory/ssh-check.service';
import { SshKeysService } from '../inventory/ssh-keys.service';
import { PrismaService } from '../prisma/prisma.service';
import { TopologyService } from './topology.service';

export interface DiscoveredContainer {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
}

const DOCKER_PS_COMMAND = "docker ps --no-trunc --format '{{json .}}' 2>/dev/null";

/** Parses `docker ps --format '{{json .}}'` output (one JSON object per line). */
export function parseDockerPs(output: string): DiscoveredContainer[] {
  const containers: DiscoveredContainer[] = [];

  for (const line of output.split('\n')) {
    const trimmed = line.trim();

    if (!trimmed.startsWith('{')) {
      continue;
    }

    try {
      const raw = JSON.parse(trimmed) as Record<string, string>;

      if (!raw.ID) {
        continue;
      }

      containers.push({
        id: raw.ID,
        name: raw.Names ?? raw.ID.slice(0, 12),
        image: raw.Image ?? 'unknown',
        state: raw.State ?? 'unknown',
        status: raw.Status ?? '',
      });
    } catch {
      // Skip lines that are not valid JSON (shell noise, warnings).
    }
  }

  return containers;
}

@Injectable()
export class DockerDiscoveryService {
  private readonly logger = new Logger(DockerDiscoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sshCheck: SshCheckService,
    private readonly sshKeys: SshKeysService,
    private readonly topology: TopologyService,
    private readonly audit: AuditService,
  ) {}

  /** SSHes into the server, lists Docker containers, and updates the topology. */
  async discover(
    orgId: string,
    actorUserId: string,
    serverId: string,
  ): Promise<{ discovered: number; containers: DiscoveredContainer[] }> {
    const server = await this.prisma.server.findFirst({ where: { id: serverId, orgId } });

    if (!server) {
      throw new BadRequestException('Server not found');
    }

    if (!server.sshKeyId || !server.sshUsername) {
      throw new BadRequestException(
        'Server needs an SSH username and SSH key before containers can be discovered',
      );
    }

    const privateKey = await this.sshKeys.getDecryptedPrivateKey(orgId, server.sshKeyId);
    let output: string;

    try {
      output = await this.sshCheck.runCommand(
        { host: server.hostname, port: server.port, username: server.sshUsername, privateKey },
        DOCKER_PS_COMMAND,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(`SSH connection failed: ${message}`);
    }

    const containers = parseDockerPs(output);
    const prefix = `docker:${serverId}:`;
    const serverNodeId = await this.topology.upsertNode(orgId, {
      type: 'SERVER',
      name: server.name,
      externalId: `server:${serverId}`,
      serverId,
    });

    for (const container of containers) {
      const nodeId = await this.topology.upsertNode(orgId, {
        type: 'CONTAINER',
        name: container.name,
        externalId: `${prefix}${container.id}`,
        serverId,
        metadata: { image: container.image, state: container.state, status: container.status },
      });

      await this.topology.upsertEdge(orgId, 'RUNS_ON', nodeId, serverNodeId);
    }

    await this.topology.pruneStaleNodes(
      orgId,
      prefix,
      containers.map((c) => `${prefix}${c.id}`),
    );

    await this.audit.record({
      action: 'discovery.docker',
      orgId,
      actorUserId,
      details: { serverId, discovered: containers.length },
    });
    this.logger.log(`Discovered ${containers.length} container(s) on ${server.name}`);

    return { discovered: containers.length, containers };
  }
}
