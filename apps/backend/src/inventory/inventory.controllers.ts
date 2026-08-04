import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import type { ServerGroup, Tag } from '@prisma/client';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import {
  CreateServerDto,
  CreateServerGroupDto,
  CreateSshKeyDto,
  CreateTagDto,
  UpdateServerDto,
} from './inventory.dto';
import { ServersService, type ServerView } from './servers.service';
import { SshCheckService, type CheckResult } from './ssh-check.service';
import { SshKeysService, type SshKeySummary } from './ssh-keys.service';

@Controller('servers')
export class ServersController {
  constructor(
    private readonly servers: ServersService,
    private readonly sshCheck: SshCheckService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser): Promise<ServerView[]> {
    return this.servers.list(user.orgId);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServerView> {
    return this.servers.get(user.orgId, id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateServerDto,
  ): Promise<ServerView> {
    return this.servers.create(user.orgId, user.userId, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServerDto,
  ): Promise<ServerView> {
    return this.servers.update(user.orgId, user.userId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.servers.remove(user.orgId, user.userId, id);
  }

  @Post(':id/check')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  check(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CheckResult & { server: ServerView }> {
    return this.sshCheck.check(user.orgId, id);
  }
}

@Controller('server-groups')
export class ServerGroupsController {
  constructor(private readonly servers: ServersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser): Promise<ServerGroup[]> {
    return this.servers.listGroups(user.orgId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateServerGroupDto,
  ): Promise<ServerGroup> {
    return this.servers.createGroup(user.orgId, dto.name, dto.description);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.servers.removeGroup(user.orgId, id);
  }
}

@Controller('tags')
export class TagsController {
  constructor(private readonly servers: ServersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser): Promise<Tag[]> {
    return this.servers.listTags(user.orgId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTagDto): Promise<Tag> {
    return this.servers.createTag(user.orgId, dto.name, dto.color);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.servers.removeTag(user.orgId, id);
  }
}

@Controller('ssh-keys')
export class SshKeysController {
  constructor(private readonly sshKeys: SshKeysService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  list(@CurrentUser() user: AuthenticatedUser): Promise<SshKeySummary[]> {
    return this.sshKeys.list(user.orgId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSshKeyDto,
  ): Promise<SshKeySummary> {
    return this.sshKeys.create(user.orgId, user.userId, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVERS_MANAGE)
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.sshKeys.remove(user.orgId, user.userId, id);
  }
}
