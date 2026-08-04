import { httpJson, joinUrl } from '../http';
import { parseAnalysisResult } from '../parse-result';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, OpenAiConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

export class OpenAiProvider implements AIProvider {
  private readonly baseUrl: string;

  constructor(private readonly config: OpenAiConfig) {
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
  }

  async connect(): Promise<ProviderHealth> {
    return this.healthCheck();
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();

    try {
      await httpJson(joinUrl(this.baseUrl, '/models'), {
        headers: this.headers(),
      });
      return { status: 'online', latencyMs: Date.now() - started };
    } catch (error) {
      return {
        status: 'unreachable',
        message: error instanceof Error ? error.message : String(error),
        latencyMs: Date.now() - started,
      };
    }
  }

  async analyze(context: AnalysisContext): Promise<AnalysisResult> {
    if (!this.config.apiKey) {
      throw new AiProviderError('OpenAI API key is required');
    }

    if (!this.config.model) {
      throw new AiProviderError('OpenAI model is required');
    }

    const { body } = await httpJson<{
      choices?: { message?: { content?: string } }[];
    }>(joinUrl(this.baseUrl, '/chat/completions'), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: this.config.model,
        temperature: 0.2,
        messages: context.messages,
      }),
    });

    const rawText = body.choices?.[0]?.message?.content?.trim();

    if (!rawText) {
      throw new AiProviderError('OpenAI returned an empty response');
    }

    return parseAnalysisResult(rawText);
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.config.apiKey}`,
    };
  }
}
