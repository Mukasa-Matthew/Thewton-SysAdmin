import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AutomationActionStatus } from '@prisma/client';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import { ProposeActionDto } from './automation.dto';
import { AutomationService } from './automation.service';

@Controller('automation/actions')
export class AutomationController {
  constructor(private readonly automation: AutomationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.AUTOMATION_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: AutomationActionStatus,
    @Query('limit') limit?: string,
  ) {
    const validStatus =
      status && Object.values(AutomationActionStatus).includes(status) ? status : undefined;

    return this.automation.list(
      user.orgId,
      validStatus,
      Number.parseInt(limit ?? '100', 10) || 100,
    );
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.AUTOMATION_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.get(user.orgId, id);
  }

  @Get(':id/logs')
  @RequirePermissions(PERMISSIONS.AUTOMATION_READ)
  logs(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.logs(user.orgId, id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.AUTOMATION_EXECUTE)
  propose(@CurrentUser() user: AuthenticatedUser, @Body() dto: ProposeActionDto) {
    return this.automation.propose(user.orgId, user.userId, {
      serverId: dto.serverId,
      incidentId: dto.incidentId,
      type: dto.type,
      params: dto.params,
      title: dto.title,
      rationale: dto.rationale,
    });
  }

  @Post(':id/approve')
  @RequirePermissions(PERMISSIONS.AUTOMATION_EXECUTE)
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.approve(user.orgId, id, user.userId);
  }

  @Post(':id/reject')
  @RequirePermissions(PERMISSIONS.AUTOMATION_EXECUTE)
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.reject(user.orgId, id, user.userId);
  }

  @Post(':id/execute')
  @RequirePermissions(PERMISSIONS.AUTOMATION_EXECUTE)
  execute(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.execute(user.orgId, id, user.userId);
  }

  @Post(':id/rollback')
  @RequirePermissions(PERMISSIONS.AUTOMATION_EXECUTE)
  rollback(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.automation.rollback(user.orgId, id, user.userId);
  }
}
