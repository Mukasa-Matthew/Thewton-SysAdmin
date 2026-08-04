/** Provider kinds stored on AiProviderConfig.type. */
export type AiProviderType =
  | 'OLLAMA'
  | 'OPENAI'
  | 'ANTHROPIC'
  | 'GEMINI'
  | 'AZURE_OPENAI'
  | 'CUSTOM';

export type HealthStatus = 'online' | 'degraded' | 'unreachable';

export interface ProviderHealth {
  status: HealthStatus;
  message?: string;
  latencyMs?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Decrypted, provider-specific connection settings. */
export interface OllamaConfig {
  host: string;
  port?: number | string;
  model: string;
}

export interface OpenAiConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AnthropicConfig {
  apiKey: string;
  model: string;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

export interface AzureOpenAiConfig {
  apiKey: string;
  endpoint: string;
  deployment: string;
  apiVersion?: string;
}

export interface CustomConfig {
  baseUrl: string;
  apiKey?: string;
  model: string;
}

export type AiProviderConfig =
  | OllamaConfig
  | OpenAiConfig
  | AnthropicConfig
  | GeminiConfig
  | AzureOpenAiConfig
  | CustomConfig;

export interface MetricSnapshot {
  name: string;
  /** Recent points as [unix seconds, value]. */
  points: [number, number][];
  unit?: string;
}

export interface LogSnippet {
  timestamp: string;
  line: string;
}

export interface TopologyNeighbor {
  name: string;
  type: string;
  relation: string;
}

export interface AlertContext {
  id: string;
  name: string;
  severity: string | null;
  status: string;
  summary: string | null;
  description: string | null;
  startsAt: string;
  labels: Record<string, string>;
}

export interface ServerContext {
  id: string;
  name: string;
  hostname: string;
  status: string;
  osName: string | null;
  osVersion: string | null;
}

/**
 * Structured context the orchestrator assembles before calling any provider.
 * Providers receive this as chat messages via the prompt builder; they never
 * need to know how metrics or topology were collected.
 */
export interface AnalysisContext {
  messages: ChatMessage[];
  /** Optional metadata for callers (not sent to the model). */
  meta?: {
    alertId?: string;
    providerType?: AiProviderType;
    model?: string;
  };
}

export interface AnalysisResult {
  summary: string;
  explanation: string;
  likelyCause: string;
  recommendedActions: string[];
  /** Unparsed model text, kept for debugging. */
  rawText: string;
}

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}
