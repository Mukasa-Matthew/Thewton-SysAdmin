import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AiProviderConfig, AiProviderType } from '@prisma/client';
import { createAiProvider, type ProviderHealth } from '@aina/ai-core';

import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateAiProviderDto, UpdateAiProviderDto } from './ai.dto';

export interface AiProviderView {
  id: string;
  type: AiProviderType;
  name: string;
  isDefault: boolean;
  createdAt: Date;
  /** Config with secrets redacted for the UI. */
  config: Record<string, unknown>;
}

const SECRET_KEYS = new Set(['apiKey', 'api_key', 'token', 'secret']);

@Injectable()
export class AiProvidersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async list(orgId: string): Promise<AiProviderView[]> {
    const rows = await this.prisma.aiProviderConfig.findMany({
      where: { orgId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return rows.map((row) => this.toView(row));
  }

  async create(
    orgId: string,
    dto: CreateAiProviderDto,
    actorUserId: string,
  ): Promise<AiProviderView> {
    const makeDefault = dto.isDefault ?? (await this.count(orgId)) === 0;

    const created = await this.prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.aiProviderConfig.updateMany({
          where: { orgId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.aiProviderConfig.create({
        data: {
          orgId,
          type: dto.type,
          name: dto.name,
          isDefault: makeDefault,
          encryptedConfig: this.crypto.encryptJson(dto.config),
        },
      });
    });

    await this.audit.record({
      action: 'ai.provider.created',
      orgId,
      actorUserId,
      details: { id: created.id, type: created.type, name: created.name },
    });

    return this.toView(created);
  }

  async update(
    orgId: string,
    id: string,
    dto: UpdateAiProviderDto,
    actorUserId: string,
  ): Promise<AiProviderView> {
    const existing = await this.require(orgId, id);

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.aiProviderConfig.updateMany({
          where: { orgId, isDefault: true },
          data: { isDefault: false },
        });
      }

      let encryptedConfig = existing.encryptedConfig;

      if (dto.config) {
        const current = this.crypto.decryptJson<Record<string, unknown>>(existing.encryptedConfig);
        encryptedConfig = this.crypto.encryptJson(mergeConfig(current, dto.config));
      }

      return tx.aiProviderConfig.update({
        where: { id },
        data: {
          name: dto.name ?? existing.name,
          isDefault: dto.isDefault ?? existing.isDefault,
          encryptedConfig,
        },
      });
    });

    await this.audit.record({
      action: 'ai.provider.updated',
      orgId,
      actorUserId,
      details: { id: updated.id, type: updated.type, name: updated.name },
    });

    return this.toView(updated);
  }

  async remove(orgId: string, id: string, actorUserId: string): Promise<void> {
    const existing = await this.require(orgId, id);
    await this.prisma.aiProviderConfig.delete({ where: { id } });

    if (existing.isDefault) {
      const next = await this.prisma.aiProviderConfig.findFirst({
        where: { orgId },
        orderBy: { createdAt: 'asc' },
      });

      if (next) {
        await this.prisma.aiProviderConfig.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
      }
    }

    await this.audit.record({
      action: 'ai.provider.deleted',
      orgId,
      actorUserId,
      details: { id: existing.id, type: existing.type, name: existing.name },
    });
  }

  async setDefault(orgId: string, id: string, actorUserId: string): Promise<AiProviderView> {
    await this.require(orgId, id);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.aiProviderConfig.updateMany({
        where: { orgId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.aiProviderConfig.update({
        where: { id },
        data: { isDefault: true },
      });
    });

    await this.audit.record({
      action: 'ai.provider.default_set',
      orgId,
      actorUserId,
      details: { id: updated.id, type: updated.type, name: updated.name },
    });

    return this.toView(updated);
  }

  async test(
    orgId: string,
    input: { id?: string; type?: AiProviderType; config?: Record<string, unknown> },
  ): Promise<ProviderHealth> {
    let type: AiProviderType;
    let config: Record<string, unknown>;

    if (input.id) {
      const row = await this.require(orgId, input.id);
      type = row.type;
      config = this.crypto.decryptJson(row.encryptedConfig);
    } else if (input.type && input.config) {
      type = input.type;
      config = input.config;
    } else {
      throw new BadRequestException('Provide either id, or type and config');
    }

    const provider = createAiProvider(type, config);
    return provider.connect();
  }

  async healthOfDefault(orgId: string): Promise<ProviderHealth & { providerId?: string }> {
    const row = await this.getDefaultRow(orgId);

    if (!row) {
      return { status: 'unreachable', message: 'No AI provider configured' };
    }

    try {
      const provider = createAiProvider(
        row.type,
        this.crypto.decryptJson<Record<string, unknown>>(row.encryptedConfig),
      );
      const health = await provider.healthCheck();
      return { ...health, providerId: row.id };
    } catch {
      return {
        status: 'unreachable',
        message:
          'Could not decrypt provider credentials. Edit the provider in AI Settings and save again.',
        providerId: row.id,
      };
    }
  }

  async getDefaultRow(orgId: string): Promise<AiProviderConfig | null> {
    return (
      (await this.prisma.aiProviderConfig.findFirst({
        where: { orgId, isDefault: true },
      })) ??
      (await this.prisma.aiProviderConfig.findFirst({
        where: { orgId },
        orderBy: { createdAt: 'asc' },
      }))
    );
  }

  decryptConfig(row: AiProviderConfig): Record<string, unknown> {
    return this.crypto.decryptJson<Record<string, unknown>>(row.encryptedConfig);
  }

  private async require(orgId: string, id: string): Promise<AiProviderConfig> {
    const row = await this.prisma.aiProviderConfig.findFirst({ where: { id, orgId } });

    if (!row) {
      throw new NotFoundException('AI provider not found');
    }

    return row;
  }

  private count(orgId: string): Promise<number> {
    return this.prisma.aiProviderConfig.count({ where: { orgId } });
  }

  private toView(row: AiProviderConfig): AiProviderView {
    let config: Record<string, unknown>;

    try {
      config = redactSecrets(
        this.crypto.decryptJson<Record<string, unknown>>(row.encryptedConfig),
      );
    } catch {
      // ENCRYPTION_KEY changed or ciphertext was written with a different key.
      config = {
        model: '—',
        _decryptError:
          'Stored credentials cannot be decrypted with the current ENCRYPTION_KEY. Edit and re-save this provider.',
      };
    }

    return {
      id: row.id,
      type: row.type,
      name: row.name,
      isDefault: row.isDefault,
      createdAt: row.createdAt,
      config,
    };
  }
}

function redactSecrets(config: Record<string, unknown>): Record<string, unknown> {
  const redacted: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(config)) {
    if (SECRET_KEYS.has(key) && typeof value === 'string' && value.length > 0) {
      redacted[key] = '••••••••';
    } else {
      redacted[key] = value;
    }
  }

  return redacted;
}

/** When updating, keep previous secrets if the client sent the mask placeholder. */
function mergeConfig(
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...current, ...patch };

  for (const key of SECRET_KEYS) {
    if (typeof patch[key] === 'string' && (patch[key] === '••••••••' || patch[key] === '')) {
      merged[key] = current[key];
    }
  }

  return merged;
}
