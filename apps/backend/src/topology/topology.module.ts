import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { CryptoModule } from '../crypto/crypto.module';
import { InventoryModule } from '../inventory/inventory.module';
import { DiscoverySourcesService } from './discovery-sources.service';
import { DockerDiscoveryService } from './docker-discovery.service';
import { ProxmoxDiscoveryService } from './proxmox-discovery.service';
import {
  DiscoverySourcesController,
  ServerDiscoveryController,
  TopologyController,
} from './topology.controllers';
import { TopologyService } from './topology.service';

@Module({
  imports: [CryptoModule, AuditModule, InventoryModule],
  controllers: [TopologyController, ServerDiscoveryController, DiscoverySourcesController],
  providers: [
    TopologyService,
    DockerDiscoveryService,
    ProxmoxDiscoveryService,
    DiscoverySourcesService,
  ],
  exports: [TopologyService],
})
export class TopologyModule {}
