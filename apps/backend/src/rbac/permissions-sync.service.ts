import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { ALL_PERMISSIONS, DEFAULT_ROLES, type PermissionKey } from './permissions';

/**
 * Ensures the permission catalog and system-role grants stay in sync after
 * upgrades (e.g. Phase 8 adding automation.* without re-running the wizard).
 */
@Injectable()
export class PermissionsSyncService implements OnModuleInit {
  private readonly logger = new Logger(PermissionsSyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.sync();
    } catch (error) {
      this.logger.warn(`Permission sync skipped: ${String(error)}`);
    }
  }

  async sync(): Promise<void> {
    for (const permission of ALL_PERMISSIONS) {
      await this.prisma.permission.upsert({
        where: { key: permission.key },
        update: { description: permission.description },
        create: permission,
      });
    }

    const permissionRecords = await this.prisma.permission.findMany();
    const permissionIdByKey = new Map(permissionRecords.map((p) => [p.key, p.id]));

    const systemRoles = await this.prisma.role.findMany({ where: { isSystem: true } });

    for (const role of systemRoles) {
      const definition = DEFAULT_ROLES.find((entry) => entry.name === role.name);

      if (!definition) {
        continue;
      }

      for (const key of definition.permissions) {
        const permissionId = permissionIdByKey.get(key as PermissionKey);

        if (!permissionId) {
          continue;
        }

        await this.prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { roleId: role.id, permissionId },
        });
      }
    }
  }
}
