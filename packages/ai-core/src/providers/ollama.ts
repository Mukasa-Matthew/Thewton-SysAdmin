import { httpJson, joinUrl } from '../http';
import { parseAnalysisResult } from '../parse-result';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, OllamaConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

export class OllamaProvider implements AIProvider {
  private readonly baseUrl: string;

  constructor(private readonly config: OllamaConfig) {
    const host = config.host.replace(/\/+$/, '');
    const port = config.port ? String(config.port) : '';
    this.baseUrl = port && !/:\d+$/.test(host) ? `${host}:${port}` : host;
  }

  async connect(): Promise<ProviderHealth> {
    return this.healthCheck();
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();

    try {
      await httpJson(joinUrl(this.baseUrl, '/api/tags'));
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
    if (!this.config.model) {
      throw new AiProviderError('Ollama model is required');
    }

    const { body } = await httpJson<{ message?: { content?: string } }>(
      joinUrl(this.baseUrl, '/api/chat'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.config.model,
          stream: false,
          messages: context.messages,
        }),
      },
    );

    const rawText = body.message?.content?.trim();

    if (!rawText) {
      throw new AiProviderError('Ollama returned an empty response');
    }

    return parseAnalysisResult(rawText);
  }
}
