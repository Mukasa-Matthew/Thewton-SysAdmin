import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { ConfidenceService } from './confidence.service';
import { IncidentsService } from './incidents.service';
import { KnowledgeService } from './knowledge.service';
import {
  IncidentsController,
  KnowledgeController,
  PatternsController,
  TimelineController,
} from './memory.controllers';
import { PatternsService } from './patterns.service';
import { RetrieverService } from './retriever.service';
import { TimelineService } from './timeline.service';

@Module({
  imports: [AuditModule],
  controllers: [
    IncidentsController,
    KnowledgeController,
    PatternsController,
    TimelineController,
  ],
  providers: [
    IncidentsService,
    KnowledgeService,
    RetrieverService,
    ConfidenceService,
    PatternsService,
    TimelineService,
  ],
  exports: [
    IncidentsService,
    KnowledgeService,
    RetrieverService,
    ConfidenceService,
    PatternsService,
    TimelineService,
  ],
})
export class MemoryModule {}
