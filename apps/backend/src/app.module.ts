import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CryptoModule } from './crypto/crypto.module';
import { InventoryModule } from './inventory/inventory.module';
import { buildLoggerOptions } from './logging';
import { PrismaModule } from './prisma/prisma.module';
import { SetupModule } from './setup/setup.module';

@Module({
  imports: [
    LoggerModule.forRoot(buildLoggerOptions()),
    PrismaModule,
    CryptoModule,
    AuditModule,
    AuthModule,
    SetupModule,
    InventoryModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
