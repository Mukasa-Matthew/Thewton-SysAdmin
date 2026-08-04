import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Server, ServerGroup, Tag } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateServerDto, UpdateServerDto } from './inventory.dto';

const SERVER_INCLUDE = {
  group: true,
  sshKey: { select: { id: true, name: true, fingerprint: true } },
  tags: { include: { tag: true } },
} satisfies Prisma.ServerInclude;

type ServerRecord = Prisma.ServerGetPayload<{ include: typeof SERVER_INCLUDE }>;

export interface ServerView extends Omit<ServerRecord, 'tags'> {
  tags: Tag[];
}

function toView(server: ServerRecord): ServerView {
  return { ...server, tags: server.tags.map((t) => t.tag) };
}

@Injectable()
export class ServersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
  ) {}

  async list(orgId: string): Promise<ServerView[]> {
    const servers = await this.prisma.server.findMany({
      where: { orgId },
      include: SERVER_INCLUDE,
      orderBy: { name: 'asc' },
    });

    return servers.map(toView);
  }

  async get(orgId: string, id: string): Promise<ServerView> {
    const server = await this.prisma.server.findFirst({
      where: { id, orgId },
      include: SERVER_INCLUDE,
    });

    if (!server) {
      throw new NotFoundException('Server not found');
    }

    return toView(server);
  }

  async create(orgId: string, actorUserId: string, dto: CreateServerDto): Promise<ServerView> {
    await this.assertReferences(orgId, dto.groupId, dto.sshKeyId, dto.tagIds);

    const server = await this.prisma.server.create({
      data: {
        orgId,
        name: dto.name,
        hostname: dto.hostname,
        port: dto.port ?? this.config.defaultSshPort,
        sshUsername: dto.sshUsername ?? null,
        description: dto.description ?? null,
        groupId: dto.groupId ?? null,
        sshKeyId: dto.sshKeyId ?? null,
        monitoringEnabled: dto.monitoringEnabled ?? true,
        nodeExporterPort: dto.nodeExporterPort ?? this.config.defaultNodeExporterPort,
        tags: dto.tagIds?.length
          ? { create: dto.tagIds.map((tagId) => ({ tagId })) }
          : undefined,
      },
      include: SERVER_INCLUDE,
    });

    await this.audit.record({
      action: 'server.created',
      orgId,
      actorUserId,
      details: { serverId: server.id, name: server.name, hostname: server.hostname },
    });

    return toView(server);
  }

  async update(
    orgId: string,
    actorUserId: string,
    id: string,
    dto: UpdateServerDto,
  ): Promise<ServerView> {
    await this.get(orgId, id);
    await this.assertReferences(orgId, dto.groupId ?? undefined, dto.sshKeyId ?? undefined, dto.tagIds);

    const server = await this.prisma.server.update({
      where: { id },
      data: {
        name: dto.name,
        hostname: dto.hostname,
        port: dto.port,
        sshUsername: dto.sshUsername,
        description: dto.description,
        groupId: dto.groupId,
        sshKeyId: dto.sshKeyId,
        monitoringEnabled: dto.monitoringEnabled,
        nodeExporterPort: dto.nodeExporterPort,
        tags: dto.tagIds
          ? { deleteMany: {}, create: dto.tagIds.map((tagId) => ({ tagId })) }
          : undefined,
      },
      include: SERVER_INCLUDE,
    });

    await this.audit.record({
      action: 'server.updated',
      orgId,
      actorUserId,
      details: { serverId: id, name: server.name },
    });

    return toView(server);
  }

  async remove(orgId: string, actorUserId: string, id: string): Promise<void> {
    const server = await this.get(orgId, id);

    await this.prisma.serverTag.deleteMany({ where: { serverId: id } });
    await this.prisma.server.delete({ where: { id } });
    await this.audit.record({
      action: 'server.deleted',
      orgId,
      actorUserId,
      details: { serverId: id, name: server.name, hostname: server.hostname },
    });
  }

  async recordCheckResult(
    id: string,
    result: {
      reachable: boolean;
      osName?: string | null;
      osVersion?: string | null;
      kernel?: string | null;
      arch?: string | null;
    },
  ): Promise<Server> {
    return this.prisma.server.update({
      where: { id },
      data: {
        status: result.reachable ? 'REACHABLE' : 'UNREACHABLE',
        lastCheckedAt: new Date(),
        ...(result.reachable
          ? {
              osName: result.osName ?? null,
              osVersion: result.osVersion ?? null,
              kernel: result.kernel ?? null,
              arch: result.arch ?? null,
            }
          : {}),
      },
    });
  }

  // -- Groups -----------------------------------------------------------

  listGroups(orgId: string): Promise<ServerGroup[]> {
    return this.prisma.serverGroup.findMany({ where: { orgId }, orderBy: { name: 'asc' } });
  }

  createGroup(orgId: string, name: string, description?: string): Promise<ServerGroup> {
    return this.prisma.serverGroup.create({ data: { orgId, name, description } });
  }

  async removeGroup(orgId: string, id: string): Promise<void> {
    const group = await this.prisma.serverGroup.findFirst({ where: { id, orgId } });

    if (!group) {
      throw new NotFoundException('Group not found');
    }

    await this.prisma.serverGroup.delete({ where: { id } });
  }

  // -- Tags -------------------------------------------------------------

  listTags(orgId: string): Promise<Tag[]> {
    return this.prisma.tag.findMany({ where: { orgId }, orderBy: { name: 'asc' } });
  }

  createTag(orgId: string, name: string, color?: string): Promise<Tag> {
    return this.prisma.tag.create({ data: { orgId, name, color } });
  }

  async removeTag(orgId: string, id: string): Promise<void> {
    const tag = await this.prisma.tag.findFirst({ where: { id, orgId } });

    if (!tag) {
      throw new NotFoundException('Tag not found');
    }

    await this.prisma.tag.delete({ where: { id } });
  }

  /** Ensures referenced group / key / tags exist and belong to the same org. */
  private async assertReferences(
    orgId: string,
    groupId?: string,
    sshKeyId?: string,
    tagIds?: string[],
  ): Promise<void> {
    if (groupId) {
      const group = await this.prisma.serverGroup.findFirst({ where: { id: groupId, orgId } });

      if (!group) {
        throw new BadRequestException('Unknown server group');
      }
    }

    if (sshKeyId) {
      const key = await this.prisma.sshKey.findFirst({ where: { id: sshKeyId, orgId } });

      if (!key) {
        throw new BadRequestException('Unknown SSH key');
      }
    }

    if (tagIds?.length) {
      const count = await this.prisma.tag.count({ where: { id: { in: tagIds }, orgId } });

      if (count !== tagIds.length) {
        throw new BadRequestException('One or more tags are unknown');
      }
    }
  }
}
