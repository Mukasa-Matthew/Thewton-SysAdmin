import { Module } from '@nestjs/common';

import { InventoryModule } from '../inventory/inventory.module';
import { AlertsService } from './alerts.service';
import { HealthSchedulerService } from './health-scheduler.service';
import { LokiService } from './loki.service';
import {
  AlertsController,
  MetricsSdController,
  ServerMetricsController,
} from './monitoring.controllers';
import { PrometheusService } from './prometheus.service';

@Module({
  imports: [InventoryModule],
  controllers: [MetricsSdController, ServerMetricsController, AlertsController],
  providers: [PrometheusService, LokiService, AlertsService, HealthSchedulerService],
  exports: [PrometheusService, LokiService, AlertsService],
})
export class MonitoringModule {}
