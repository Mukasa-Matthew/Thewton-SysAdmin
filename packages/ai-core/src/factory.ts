import type { AIProvider } from './provider';
import { AnthropicProvider } from './providers/anthropic';
import { AzureOpenAiProvider } from './providers/azure-openai';
import { CustomProvider } from './providers/custom';
import { GeminiProvider } from './providers/gemini';
import { OllamaProvider } from './providers/ollama';
import { OpenAiProvider } from './providers/openai';
import type {
  AiProviderType,
  AnthropicConfig,
  AzureOpenAiConfig,
  CustomConfig,
  GeminiConfig,
  OllamaConfig,
  OpenAiConfig,
} from './types';
import { AiProviderError } from './types';

/** Builds a concrete provider from a type + decrypted config blob. */
export function createAiProvider(
  type: AiProviderType,
  config: Record<string, unknown>,
): AIProvider {
  switch (type) {
    case 'OLLAMA':
      return new OllamaProvider(config as unknown as OllamaConfig);
    case 'OPENAI':
      return new OpenAiProvider(config as unknown as OpenAiConfig);
    case 'ANTHROPIC':
      return new AnthropicProvider(config as unknown as AnthropicConfig);
    case 'GEMINI':
      return new GeminiProvider(config as unknown as GeminiConfig);
    case 'AZURE_OPENAI':
      return new AzureOpenAiProvider(config as unknown as AzureOpenAiConfig);
    case 'CUSTOM':
      return new CustomProvider(config as unknown as CustomConfig);
    default:
      throw new AiProviderError(`Unsupported AI provider type: ${String(type)}`);
  }
}
