import { OpenAiProvider } from './openai';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, CustomConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

/**
 * OpenAI-compatible custom endpoint (vLLM, LM Studio, Open WebUI, private APIs).
 * Reuses the OpenAI chat/completions contract against an arbitrary base URL.
 */
export class CustomProvider implements AIProvider {
  private readonly inner: OpenAiProvider;

  constructor(config: CustomConfig) {
    if (!config.baseUrl) {
      throw new AiProviderError('Custom provider baseUrl is required');
    }

    this.inner = new OpenAiProvider({
      apiKey: config.apiKey ?? 'not-required',
      model: config.model,
      baseUrl: config.baseUrl.replace(/\/+$/, ''),
    });
  }

  connect(): Promise<ProviderHealth> {
    return this.inner.connect();
  }

  healthCheck(): Promise<ProviderHealth> {
    return this.inner.healthCheck();
  }

  analyze(context: AnalysisContext): Promise<AnalysisResult> {
    return this.inner.analyze(context);
  }
}
