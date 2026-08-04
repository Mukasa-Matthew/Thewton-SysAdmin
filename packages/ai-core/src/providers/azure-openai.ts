import { httpJson, joinUrl } from '../http';
import { parseAnalysisResult } from '../parse-result';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, AzureOpenAiConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

export class AzureOpenAiProvider implements AIProvider {
  private readonly endpoint: string;
  private readonly apiVersion: string;

  constructor(private readonly config: AzureOpenAiConfig) {
    this.endpoint = config.endpoint.replace(/\/+$/, '');
    this.apiVersion = config.apiVersion ?? '2024-02-15-preview';
  }

  async connect(): Promise<ProviderHealth> {
    return this.healthCheck();
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();

    try {
      // A one-token completion confirms endpoint, deployment, and key.
      await this.chat([{ role: 'user', content: 'ping' }], 1);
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
      throw new AiProviderError('Azure OpenAI API key is required');
    }

    if (!this.config.deployment) {
      throw new AiProviderError('Azure OpenAI deployment is required');
    }

    const rawText = await this.chat(context.messages, 2048);

    if (!rawText) {
      throw new AiProviderError('Azure OpenAI returned an empty response');
    }

    return parseAnalysisResult(rawText);
  }

  private async chat(
    messages: { role: string; content: string }[],
    maxTokens: number,
  ): Promise<string> {
    const url = `${joinUrl(this.endpoint, `/openai/deployments/${encodeURIComponent(this.config.deployment)}/chat/completions`)}?api-version=${encodeURIComponent(this.apiVersion)}`;

    const { body } = await httpJson<{
      choices?: { message?: { content?: string } }[];
    }>(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': this.config.apiKey,
      },
      body: JSON.stringify({
        messages,
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    });

    return body.choices?.[0]?.message?.content?.trim() ?? '';
  }
}
