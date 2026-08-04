import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AiProviderError,
  buildAlertPrompt,
  createAiProvider,
  type AnalysisResult,
} from '@aina/ai-core';
import type { AiProviderType } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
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
}

@Injectable()
export class OrchestratorService {
  constructor(
    private readonly providers: AiProvidersService,
    private readonly contextAssembler: ContextAssemblerService,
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

    // Ensure the alert exists before we call an external model.
    const assembled = await this.contextAssembler.forAlert(orgId, alertId);
    const config = this.providers.decryptConfig(row);
    const context = buildAlertPrompt(assembled);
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

    await this.audit.record({
      action: 'ai.explain.alert',
      orgId,
      actorUserId,
      details: {
        alertId,
        providerId: row.id,
        providerType: row.type,
        summary: result.summary,
      },
    });

    return {
      ...result,
      alertId,
      provider: {
        id: row.id,
        type: row.type,
        name: row.name,
        model: typeof config.model === 'string' ? config.model : undefined,
      },
    };
  }
}
