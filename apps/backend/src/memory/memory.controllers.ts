import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { IncidentOutcome } from '@prisma/client';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import { ApproveIncidentDto, CreateKnowledgeDto, UpdateIncidentDto } from './memory.dto';
import { IncidentsService } from './incidents.service';
import { KnowledgeService } from './knowledge.service';
import { PatternsService } from './patterns.service';
import { TimelineService } from './timeline.service';

@Controller('memory/incidents')
export class IncidentsController {
  constructor(
    private readonly incidents: IncidentsService,
    private readonly knowledge: KnowledgeService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('serverId') serverId?: string,
    @Query('alertType') alertType?: string,
    @Query('outcome') outcome?: IncidentOutcome,
    @Query('limit') limit?: string,
  ) {
    return this.incidents.list(
      user.orgId,
      {
        serverId,
        alertType,
        outcome: outcome && Object.values(IncidentOutcome).includes(outcome) ? outcome : undefined,
      },
      Number.parseInt(limit ?? '100', 10) || 100,
    );
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.incidents.get(user.orgId, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncidentDto,
  ) {
    return this.incidents.updateOutcome(
      user.orgId,
      id,
      dto.outcome,
      dto.resolutionNotes,
      user.userId,
    );
  }

  @Post(':id/approve')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveIncidentDto,
  ) {
    return this.knowledge.approveIncident(user.orgId, id, user.userId, dto.notes);
  }
}

@Controller('memory/knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.knowledge.list(user.orgId, Number.parseInt(limit ?? '100', 10) || 100);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateKnowledgeDto) {
    return this.knowledge.create(user.orgId, dto, user.userId);
  }
}

@Controller('memory/patterns')
export class PatternsController {
  constructor(private readonly patterns: PatternsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.patterns.list(user.orgId, Number.parseInt(limit ?? '50', 10) || 50);
  }
}

@Controller('memory/timeline')
export class TimelineController {
  constructor(private readonly timeline: TimelineService) {}

  @Get(':serverId')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  forServer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serverId', ParseUUIDPipe) serverId: string,
  ) {
    return this.timeline.forServer(user.orgId, serverId);
  }
}
