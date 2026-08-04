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
import type { ProviderHealth } from '@aina/ai-core';

import { CurrentUser, RequirePermissions } from '../auth/auth.decorators';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PERMISSIONS } from '../rbac/permissions';
import { CreateAiProviderDto, TestAiProviderDto, UpdateAiProviderDto } from './ai.dto';
import { AiProvidersService, type AiProviderView } from './ai-providers.service';
import { OrchestratorService, type ExplainAlertResult } from './orchestrator.service';

@Controller('ai/providers')
export class AiProvidersController {
  constructor(private readonly providers: AiProvidersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  list(@CurrentUser() user: AuthenticatedUser): Promise<AiProviderView[]> {
    return this.providers.list(user.orgId);
  }

  @Get('health')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  health(@CurrentUser() user: AuthenticatedUser): Promise<ProviderHealth & { providerId?: string }> {
    return this.providers.healthOfDefault(user.orgId);
  }

  @Post('test')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  test(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TestAiProviderDto,
  ): Promise<ProviderHealth> {
    return this.providers.test(user.orgId, dto);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAiProviderDto,
  ): Promise<AiProviderView> {
    return this.providers.create(user.orgId, dto, user.userId);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAiProviderDto,
  ): Promise<AiProviderView> {
    return this.providers.update(user.orgId, id, dto, user.userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.providers.remove(user.orgId, id, user.userId);
  }

  @Post(':id/default')
  @RequirePermissions(PERMISSIONS.SETTINGS_MANAGE)
  setDefault(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AiProviderView> {
    return this.providers.setDefault(user.orgId, id, user.userId);
  }
}

@Controller('ai/explain')
export class AiExplainController {
  constructor(private readonly orchestrator: OrchestratorService) {}

  @Post('alert/:alertId')
  @RequirePermissions(PERMISSIONS.SERVERS_READ)
  explainAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('alertId', ParseUUIDPipe) alertId: string,
  ): Promise<ExplainAlertResult> {
    return this.orchestrator.explainAlert(user.orgId, alertId, user.userId);
  }
}
