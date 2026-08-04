import { createHash } from 'node:crypto';

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { utils as sshUtils } from 'ssh2';

import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateSshKeyDto } from './inventory.dto';

export interface SshKeySummary {
  id: string;
  name: string;
  publicKey: string | null;
  fingerprint: string | null;
  createdAt: Date;
}

const PUBLIC_SSH_KEY_SELECT = {
  id: true,
  name: true,
  publicKey: true,
  fingerprint: true,
  createdAt: true,
} as const;

@Injectable()
export class SshKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  list(orgId: string): Promise<SshKeySummary[]> {
    return this.prisma.sshKey.findMany({
      where: { orgId },
      select: PUBLIC_SSH_KEY_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(orgId: string, actorUserId: string, dto: CreateSshKeyDto): Promise<SshKeySummary> {
    const privateKey = dto.privateKey ?? (await this.generateEd25519PrivateKey());
    const parsed = sshUtils.parseKey(privateKey);

    if (parsed instanceof Error) {
      throw new BadRequestException(`Invalid private key: ${parsed.message}`);
    }

    const publicBlob = parsed.getPublicSSH();
    const publicKey = `${parsed.type} ${publicBlob.toString('base64')}`;
    const fingerprint = `SHA256:${createHash('sha256').update(publicBlob).digest('base64').replace(/=+$/, '')}`;

    const key = await this.prisma.sshKey.create({
      data: {
        orgId,
        name: dto.name,
        publicKey,
        fingerprint,
        encryptedPrivateKey: this.crypto.encrypt(privateKey),
      },
      select: PUBLIC_SSH_KEY_SELECT,
    });

    await this.audit.record({
      action: 'sshkey.created',
      orgId,
      actorUserId,
      details: { sshKeyId: key.id, name: key.name, fingerprint },
    });

    return key;
  }

  async remove(orgId: string, actorUserId: string, id: string): Promise<void> {
    const key = await this.prisma.sshKey.findFirst({ where: { id, orgId } });

    if (!key) {
      throw new NotFoundException('SSH key not found');
    }

    await this.prisma.sshKey.delete({ where: { id } });
    await this.audit.record({
      action: 'sshkey.deleted',
      orgId,
      actorUserId,
      details: { sshKeyId: id, name: key.name },
    });
  }

  /** Decrypts the stored private key for internal use (never exposed over HTTP). */
  async getDecryptedPrivateKey(orgId: string, id: string): Promise<string> {
    const key = await this.prisma.sshKey.findFirst({ where: { id, orgId } });

    if (!key) {
      throw new NotFoundException('SSH key not found');
    }

    return this.crypto.decrypt(key.encryptedPrivateKey);
  }

  private generateEd25519PrivateKey(): Promise<string> {
    return new Promise((resolve, reject) => {
      sshUtils.generateKeyPair('ed25519', (err, keys) => {
        if (err) {
          reject(err);
        } else {
          resolve(keys.private);
        }
      });
    });
  }
}
