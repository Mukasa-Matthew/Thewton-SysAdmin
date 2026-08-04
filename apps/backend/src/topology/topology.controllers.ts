import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import { DiscoverySourcesService, type DiscoverySourceSummary } from './discovery-sources.service';
import { DockerDiscoveryService, type DiscoveredContainer } from './docker-discovery.service';
import { CreateDiscoverySourceDto } from './topology.dto';
import { TopologyService, type TopologyGraph } from './topology.service';

@Controller('topology')
export class TopologyController {
  constructor(private readonly topology: TopologyService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  graph(@CurrentUser() user: AuthenticatedUser): Promise<TopologyGraph> {
    return this.topology.getGraph(user.orgId);
  }
}

@Controller('servers')
export class ServerDiscoveryController {
  constructor(private readonly dockerDiscovery: DockerDiscoveryService) {}

  @Post(':id/discover-docker')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  discoverDocker(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ discovered: number; containers: DiscoveredContainer[] }> {
    return this.dockerDiscovery.discover(user.orgId, user.userId, id);
  }
}

@Controller('discovery-sources')
export class DiscoverySourcesController {
  constructor(private readonly sources: DiscoverySourcesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser): Promise<DiscoverySourceSummary[]> {
    return this.sources.list(user.orgId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDiscoverySourceDto,
  ): Promise<DiscoverySourceSummary> {
    return this.sources.create(user.orgId, user.userId, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.sources.remove(user.orgId, user.userId, id);
  }

  @Post(':id/run')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  run(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ status: string }> {
    return this.sources.run(user.orgId, user.userId, id);
  }
}
