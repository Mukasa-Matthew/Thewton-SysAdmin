import { Controller, Get, Query } from '@nestjs/common';
import type { AuditLog } from '@prisma/client';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import { PrismaService } from '../prisma/prisma.service';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
  ): Promise<AuditLog[]> {
    const take = Math.min(Number.parseInt(limit ?? '50', 10) || 50, 200);

    return this.prisma.auditLog.findMany({
      where: { orgId: user.orgId },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }
}
