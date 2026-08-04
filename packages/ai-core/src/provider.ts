import type { AnalysisContext, AnalysisResult, ProviderHealth } from './types';

/**
 * Contract every AI backend must implement. The orchestrator only ever calls
 * these methods and does not know which vendor answered.
 */
export interface AIProvider {
  /** Validates credentials / reachability ("Test Connection"). */
  connect(): Promise<ProviderHealth>;

  /** Runs a single analysis turn and returns a structured result. */
  analyze(context: AnalysisContext): Promise<AnalysisResult>;

  /**
   * Optional streaming variant for live-typing UIs. Providers that do not
   * support streaming throw AiProviderError.
   */
  streamAnalyze?(
    context: AnalysisContext,
    onChunk: (text: string) => void,
  ): Promise<AnalysisResult>;

  /** Lightweight status probe for the dashboard. */
  healthCheck(): Promise<ProviderHealth>;
}
