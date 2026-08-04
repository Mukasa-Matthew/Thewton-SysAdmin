import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { CryptoModule } from '../crypto/crypto.module';
import {
  ServerGroupsController,
  ServersController,
  SshKeysController,
  TagsController,
} from './inventory.controllers';
import { ServersService } from './servers.service';
import { SshCheckService } from './ssh-check.service';
import { SshKeysService } from './ssh-keys.service';

@Module({
  imports: [CryptoModule, AuditModule],
  controllers: [ServersController, ServerGroupsController, TagsController, SshKeysController],
  providers: [ServersService, SshKeysService, SshCheckService],
  exports: [ServersService, SshCheckService, SshKeysService],
})
export class InventoryModule {}
