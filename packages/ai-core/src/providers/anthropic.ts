import { httpJson, joinUrl } from '../http';
import { parseAnalysisResult } from '../parse-result';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, AnthropicConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

const ANTHROPIC_BASE = 'https://api.anthropic.com/v1';

export class AnthropicProvider implements AIProvider {
  constructor(private readonly config: AnthropicConfig) {}

  async connect(): Promise<ProviderHealth> {
    return this.healthCheck();
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();

    // Anthropic has no cheap list-models endpoint without billing; a minimal
    // messages call with max_tokens=1 confirms the key and network path.
    try {
      await httpJson(joinUrl(ANTHROPIC_BASE, '/messages'), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          model: this.config.model || 'claude-3-haiku-20240307',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'ping' }],
        }),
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
      throw new AiProviderError('Anthropic API key is required');
    }

    if (!this.config.model) {
      throw new AiProviderError('Anthropic model is required');
    }

    const system = context.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');
    const messages = context.messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({ role: message.role, content: message.content }));

    const { body } = await httpJson<{
      content?: { type: string; text?: string }[];
    }>(joinUrl(ANTHROPIC_BASE, '/messages'), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: 2048,
        system: system || undefined,
        messages,
      }),
    });

    const rawText = body.content
      ?.filter((block) => block.type === 'text')
      .map((block) => block.text ?? '')
      .join('')
      .trim();

    if (!rawText) {
      throw new AiProviderError('Anthropic returned an empty response');
    }

    return parseAnalysisResult(rawText);
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': this.config.apiKey,
      'anthropic-version': '2023-06-01',
    };
  }
}
