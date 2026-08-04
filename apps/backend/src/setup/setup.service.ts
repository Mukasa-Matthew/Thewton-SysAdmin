import { ConflictException, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { ALL_PERMISSIONS, DEFAULT_ROLES } from '../rbac/permissions';
import type { CompleteSetupDto } from './setup.dto';

const WIZARD_COMPLETED_KEY = 'wizardCompleted';

export interface SetupStatus {
  wizardCompleted: boolean;
  databaseConnected: boolean;
}

@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async getStatus(): Promise<SetupStatus> {
    let databaseConnected = false;
    let wizardCompleted = false;

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
      wizardCompleted = await this.isWizardCompleted();
    } catch {
      // Database unreachable: report disconnected instead of failing the endpoint.
    }

    return { wizardCompleted, databaseConnected };
  }

  async isWizardCompleted(): Promise<boolean> {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: WIZARD_COMPLETED_KEY },
    });

    return setting?.value === true;
  }

  async complete(dto: CompleteSetupDto, ipAddress?: string): Promise<{ organizationId: string }> {
    if (await this.isWizardCompleted()) {
      throw new ConflictException('Setup has already been completed');
    }

    const passwordHash = await argon2.hash(dto.admin.password, { type: argon2.argon2id });

    const organizationId = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: dto.organization.name,
          country: dto.organization.country,
          timezone: dto.organization.timezone ?? 'UTC',
        },
      });

      for (const permission of ALL_PERMISSIONS) {
        await tx.permission.upsert({
          where: { key: permission.key },
          update: { description: permission.description },
          create: permission,
        });
      }

      const permissionRecords = await tx.permission.findMany();
      const permissionIdByKey = new Map(permissionRecords.map((p) => [p.key, p.id]));

      let adminRoleId: string | undefined;

      for (const role of DEFAULT_ROLES) {
        const created = await tx.role.create({
          data: {
            orgId: organization.id,
            name: role.name,
            description: role.description,
            isSystem: true,
            permissions: {
              create: role.permissions.map((key) => ({
                permissionId: permissionIdByKey.get(key)!,
              })),
            },
          },
        });

        if (role.name === 'Administrator') {
          adminRoleId = created.id;
        }
      }

      const admin = await tx.user.create({
        data: {
          orgId: organization.id,
          username: dto.admin.username,
          email: dto.admin.email,
          passwordHash,
          isSuperAdmin: true,
          roleId: adminRoleId,
        },
      });

      if (dto.aiProvider) {
        await tx.aiProviderConfig.create({
          data: {
            orgId: organization.id,
            type: dto.aiProvider.type,
            name: dto.aiProvider.name ?? dto.aiProvider.type,
            isDefault: true,
            encryptedConfig: this.crypto.encryptJson(dto.aiProvider.config),
          },
        });
      }

      for (const channel of dto.notificationChannels ?? []) {
        await tx.notificationChannel.create({
          data: {
            orgId: organization.id,
            type: channel.type,
            name: channel.name ?? channel.type,
            encryptedConfig: this.crypto.encryptJson(channel.config),
          },
        });
      }

      await tx.systemSetting.upsert({
        where: { key: WIZARD_COMPLETED_KEY },
        update: { value: true },
        create: { key: WIZARD_COMPLETED_KEY, value: true },
      });

      await tx.auditLog.create({
        data: {
          orgId: organization.id,
          actorUserId: admin.id,
          action: 'setup.completed',
          details: {
            organization: organization.name,
            adminUsername: admin.username,
            aiProvider: dto.aiProvider?.type ?? null,
            notificationChannels: (dto.notificationChannels ?? []).map((c) => c.type),
          },
          ipAddress,
        },
      });

      return organization.id;
    });

    return { organizationId };
  }
}
