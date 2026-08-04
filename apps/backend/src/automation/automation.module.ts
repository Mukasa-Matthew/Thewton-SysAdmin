import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { InventoryModule } from '../inventory/inventory.module';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
import { ProxmoxApiService } from './proxmox-api.service';
import { SnapshotService } from './snapshot.service';
import { SshExecutorService } from './ssh-executor.service';

@Module({
  imports: [AuditModule, InventoryModule],
  controllers: [AutomationController],
  providers: [AutomationService, SshExecutorService, SnapshotService, ProxmoxApiService],
  exports: [AutomationService, SshExecutorService],
})
export class AutomationModule {}
