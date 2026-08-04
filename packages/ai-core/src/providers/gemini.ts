import { httpJson, joinUrl } from '../http';
import { parseAnalysisResult } from '../parse-result';
import type { AIProvider } from '../provider';
import type { AnalysisContext, AnalysisResult, GeminiConfig, ProviderHealth } from '../types';
import { AiProviderError } from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiProvider implements AIProvider {
  constructor(private readonly config: GeminiConfig) {}

  async connect(): Promise<ProviderHealth> {
    return this.healthCheck();
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();

    try {
      await httpJson(
        `${joinUrl(GEMINI_BASE, `/models/${encodeURIComponent(this.config.model || 'gemini-2.0-flash')}`)}?key=${encodeURIComponent(this.config.apiKey)}`,
      );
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
      throw new AiProviderError('Gemini API key is required');
    }

    if (!this.config.model) {
      throw new AiProviderError('Gemini model is required');
    }

    const system = context.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');
    const contents = context.messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }],
      }));

    const url = `${joinUrl(GEMINI_BASE, `/models/${encodeURIComponent(this.config.model)}:generateContent`)}?key=${encodeURIComponent(this.config.apiKey)}`;

    const { body } = await httpJson<{
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    }>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents,
        generationConfig: { temperature: 0.2 },
      }),
    });

    const rawText = body.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();

    if (!rawText) {
      throw new AiProviderError('Gemini returned an empty response');
    }

    return parseAnalysisResult(rawText);
  }
}
