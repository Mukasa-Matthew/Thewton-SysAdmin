import { createHash, randomBytes } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';

import { AuditService } from '../audit/audit.service';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AccessTokenPayload, TokenPair } from './auth.types';

export interface LoginResult extends TokenPair {
  user: {
    id: string;
    username: string;
    email: string;
    orgId: string;
    role: string | null;
    permissions: string[];
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
    private readonly config: AppConfigService,
  ) {}

  async login(identifier: string, password: string, ipAddress?: string): Promise<LoginResult> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { username: identifier }] },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });

    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const permissions = user.role?.permissions.map((rp) => rp.permission.key) ?? [];
    const payload: AccessTokenPayload = {
      sub: user.id,
      orgId: user.orgId,
      username: user.username,
      isSuperAdmin: user.isSuperAdmin,
      permissions,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.issueRefreshToken(user.id, user.orgId),
      this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    ]);

    await this.audit.record({
      action: 'auth.login',
      orgId: user.orgId,
      actorUserId: user.id,
      ipAddress,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        orgId: user.orgId,
        role: user.role?.name ?? null,
        permissions,
      },
    };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate: revoke the presented token and issue a fresh pair.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const { user } = stored;
    const payload: AccessTokenPayload = {
      sub: user.id,
      orgId: user.orgId,
      username: user.username,
      isSuperAdmin: user.isSuperAdmin,
      permissions: user.role?.permissions.map((rp) => rp.permission.key) ?? [],
    };

    const [accessToken, newRefreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.issueRefreshToken(user.id, user.orgId),
    ]);

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string, actorUserId?: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (stored && !stored.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });

      await this.audit.record({
        action: 'auth.logout',
        orgId: stored.orgId,
        actorUserId: actorUserId ?? stored.userId,
      });
    }
  }

  private async issueRefreshToken(userId: string, orgId: string): Promise<string> {
    const token = randomBytes(48).toString('hex');

    await this.prisma.refreshToken.create({
      data: {
        userId,
        orgId,
        tokenHash: this.hashToken(token),
        expiresAt: new Date(Date.now() + this.config.refreshTokenTtlMs),
      },
    });

    return token;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
