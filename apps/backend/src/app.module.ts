import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { AiModule } from './ai/ai.module';
import { AutomationModule } from './automation/automation.module';
import { AppConfigModule } from './config/config.module';
import { CryptoModule } from './crypto/crypto.module';
import { InventoryModule } from './inventory/inventory.module';
import { MemoryModule } from './memory/memory.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { buildLoggerOptions } from './logging';
import { PrismaModule } from './prisma/prisma.module';
import { SetupModule } from './setup/setup.module';
import { TopologyModule } from './topology/topology.module';

@Module({
  imports: [
    LoggerModule.forRoot(buildLoggerOptions()),
    AppConfigModule,
    PrismaModule,
    CryptoModule,
    AuditModule,
    AuthModule,
    SetupModule,
    InventoryModule,
    MonitoringModule,
    TopologyModule,
    MemoryModule,
    AiModule,
    AutomationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
