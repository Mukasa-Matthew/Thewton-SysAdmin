import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { CryptoModule } from '../crypto/crypto.module';
import { MemoryModule } from '../memory/memory.module';
import { MonitoringModule } from '../monitoring/monitoring.module';
import { TopologyModule } from '../topology/topology.module';
import { AiExplainController, AiProvidersController } from './ai.controllers';
import { AiProvidersService } from './ai-providers.service';
import { ContextAssemblerService } from './context-assembler.service';
import { OrchestratorService } from './orchestrator.service';

@Module({
  imports: [CryptoModule, AuditModule, MonitoringModule, TopologyModule, MemoryModule],
  controllers: [AiProvidersController, AiExplainController],
  providers: [AiProvidersService, ContextAssemblerService, OrchestratorService],
  exports: [OrchestratorService, AiProvidersService],
})
export class AiModule {}
