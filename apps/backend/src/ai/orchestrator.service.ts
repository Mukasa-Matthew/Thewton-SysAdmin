import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AiProviderError,
  buildAlertPrompt,
  classifyTimeBucket,
  createAiProvider,
  type AnalysisResult,
  type ConfidenceEvidence,
  type PriorIncidentRef,
} from '@aina/ai-core';
import type { AiProviderType, TimeBucket } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { ConfidenceService } from '../memory/confidence.service';
import { IncidentsService } from '../memory/incidents.service';
import { RetrieverService } from '../memory/retriever.service';
import { AiProvidersService } from './ai-providers.service';
import { ContextAssemblerService } from './context-assembler.service';

export interface ExplainAlertResult extends AnalysisResult {
  provider: {
    id: string;
    type: AiProviderType;
    name: string;
    model?: string;
  };
  alertId: string;
  incidentId: string;
  confidence: {
    score: number;
    evidence: ConfidenceEvidence;
  };
  relatedIncidents: PriorIncidentRef[];
}

@Injectable()
export class OrchestratorService {
  constructor(
    private readonly providers: AiProvidersService,
    private readonly contextAssembler: ContextAssemblerService,
    private readonly retriever: RetrieverService,
    private readonly confidence: ConfidenceService,
    private readonly incidents: IncidentsService,
    private readonly audit: AuditService,
  ) {}

  async explainAlert(
    orgId: string,
    alertId: string,
    actorUserId: string,
  ): Promise<ExplainAlertResult> {
    const row = await this.providers.getDefaultRow(orgId);

    if (!row) {
      throw new ServiceUnavailableException(
        'No AI provider configured. Add one under AI Settings.',
      );
    }

    const assembled = await this.contextAssembler.forAlert(orgId, alertId);
    const startsAt = new Date(assembled.alert.startsAt);
    const timeBucket = classifyTimeBucket(startsAt) as TimeBucket;
    const seedNarrative = [
      assembled.alert.name,
      assembled.alert.summary,
      assembled.alert.description,
    ]
      .filter(Boolean)
      .join(' ');

    const memory = await this.retriever.retrieve({
      orgId,
      serverId: assembled.server?.id,
      alertType: assembled.alert.name,
      timeBucket,
      narrative: seedNarrative,
    });

    const confidence = this.confidence.score(memory.incidents, timeBucket);

    const config = this.providers.decryptConfig(row);
    const context = buildAlertPrompt({
      ...assembled,
      priorIncidents: memory.incidents,
      knowledgeEntries: memory.knowledge.map((entry) => ({
        id: entry.id,
        title: entry.title,
        body: entry.body,
        alertType: entry.alertType,
      })),
      confidenceEvidence: confidence.evidence,
    });
    context.meta = {
      ...context.meta,
      providerType: row.type,
      model: typeof config.model === 'string' ? config.model : undefined,
    };

    const provider = createAiProvider(row.type, config);

    let result: AnalysisResult;

    try {
      result = await provider.analyze(context);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      const message =
        error instanceof AiProviderError
          ? error.message
          : error instanceof Error
            ? error.message
            : String(error);
      throw new BadGatewayException(`AI provider failed: ${message}`);
    }

    const narrativeText = [
      assembled.alert.name,
      assembled.alert.summary,
      result.summary,
      result.likelyCause,
      result.explanation,
    ]
      .filter(Boolean)
      .join('\n');

    const incident = await this.incidents.createFromDiagnosis({
      orgId,
      serverId: assembled.server?.id,
      alertId: assembled.alert.id,
      alertType: assembled.alert.name,
      timeBucket,
      narrativeText,
      rootCause: result.likelyCause,
      recommendedFix: result.recommendedActions.join('\n'),
      confidenceScore: confidence.score,
      confidenceEvidence: confidence.evidence,
    });

    await this.audit.record({
      action: 'ai.explain.alert',
      orgId,
      actorUserId,
      details: {
        alertId,
        incidentId: incident.id,
        providerId: row.id,
        providerType: row.type,
        summary: result.summary,
        confidenceScore: confidence.score,
        relatedIncidentCount: memory.incidents.length,
      },
    });

    return {
      ...result,
      alertId,
      incidentId: incident.id,
      confidence: {
        score: confidence.score,
        evidence: confidence.evidence,
      },
      relatedIncidents: memory.incidents,
      provider: {
        id: row.id,
        type: row.type,
        name: row.name,
        model: typeof config.model === 'string' ? config.model : undefined,
      },
    };
  }
}
