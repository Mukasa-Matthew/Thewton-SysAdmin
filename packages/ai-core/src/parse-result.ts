import type { AnalysisResult } from './types';

/**
 * Tries to parse a JSON object from the model reply. Falls back to wrapping
 * the raw text so the UI always has something to show.
 */
export function parseAnalysisResult(rawText: string): AnalysisResult {
  const trimmed = rawText.trim();
  const jsonBlock = extractJson(trimmed);

  if (jsonBlock) {
    try {
      const parsed = JSON.parse(jsonBlock) as Partial<AnalysisResult>;

      return {
        summary: String(parsed.summary ?? '').trim() || firstSentence(trimmed),
        explanation: String(parsed.explanation ?? trimmed).trim(),
        likelyCause: String(parsed.likelyCause ?? parsed.summary ?? 'Unknown').trim(),
        recommendedActions: normalizeActions(parsed.recommendedActions),
        rawText: trimmed,
      };
    } catch {
      // Fall through to plain-text wrapping.
    }
  }

  return {
    summary: firstSentence(trimmed),
    explanation: trimmed,
    likelyCause: 'See explanation',
    recommendedActions: [],
    rawText: trimmed,
  };
}

function extractJson(text: string): string | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);

  if (fenced) {
    return fenced[1].trim();
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');

  if (start >= 0 && end > start) {
    return text.slice(start, end + 1);
  }

  return null;
}

function normalizeActions(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => String(item).trim()).filter(Boolean);
}

function firstSentence(text: string): string {
  const match = /^(.+?[.!?])\s/.exec(text);
  const sentence = (match?.[1] ?? text.split('\n')[0] ?? text).trim();
  return sentence.length > 240 ? `${sentence.slice(0, 237)}...` : sentence;
}
