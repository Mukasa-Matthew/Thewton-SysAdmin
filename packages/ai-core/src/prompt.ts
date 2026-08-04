import type { ConfidenceEvidence, PriorIncidentRef } from './confidence';
import type {
  AlertContext,
  AnalysisContext,
  ChatMessage,
  LogSnippet,
  MetricSnapshot,
  ServerContext,
  TopologyNeighbor,
} from './types';

export interface KnowledgeSnippet {
  id: string;
  title: string;
  body: string;
  alertType?: string | null;
}

export interface AlertPromptInput {
  alert: AlertContext;
  server?: ServerContext | null;
  metrics?: MetricSnapshot[];
  logs?: LogSnippet[];
  topology?: TopologyNeighbor[];
  /** Historical incidents retrieved by the memory layer. */
  priorIncidents?: PriorIncidentRef[];
  knowledgeEntries?: KnowledgeSnippet[];
  confidenceEvidence?: ConfidenceEvidence;
}

const SYSTEM_PROMPT = `You are Thewton SysAdmin, an infrastructure intelligence assistant.
Explain alerts using ONLY the provided metrics, logs, topology, historical incidents, and knowledge-base context.
Do not invent hosts, metrics, or incidents that are not in the context.
When confidence evidence is provided, cite those numbers and prior incidents — never invent a confidence percentage.
Respond with a single JSON object (no markdown fences) using this shape:
{
  "summary": "one-sentence plain-language summary",
  "explanation": "2-4 paragraph explanation grounded in the evidence",
  "likelyCause": "most likely root cause",
  "recommendedActions": ["action 1", "action 2"]
}`;

/** Builds the AnalysisContext the orchestrator hands to any AIProvider. */
export function buildAlertPrompt(input: AlertPromptInput): AnalysisContext {
  const sections: string[] = [];

  sections.push('## Alert');
  sections.push(JSON.stringify(input.alert, null, 2));

  if (input.server) {
    sections.push('## Server');
    sections.push(JSON.stringify(input.server, null, 2));
  }

  if (input.metrics?.length) {
    sections.push('## Recent metrics');
    for (const metric of input.metrics) {
      const sample = summarizeSeries(metric.points);
      sections.push(
        `- ${metric.name}${metric.unit ? ` (${metric.unit})` : ''}: latest=${sample.latest ?? 'n/a'}, min=${sample.min ?? 'n/a'}, max=${sample.max ?? 'n/a'}, points=${metric.points.length}`,
      );
    }
  } else {
    sections.push('## Recent metrics\n(none available)');
  }

  if (input.logs?.length) {
    sections.push('## Recent logs');
    for (const line of input.logs.slice(0, 40)) {
      sections.push(`[${line.timestamp}] ${line.line}`);
    }
  } else {
    sections.push('## Recent logs\n(none available)');
  }

  if (input.topology?.length) {
    sections.push('## Topology neighborhood');
    for (const neighbor of input.topology) {
      sections.push(`- ${neighbor.relation}: ${neighbor.name} (${neighbor.type})`);
    }
  } else {
    sections.push('## Topology neighborhood\n(none available)');
  }

  if (input.priorIncidents?.length) {
    sections.push('## Historical incidents');
    for (const prior of input.priorIncidents.slice(0, 8)) {
      sections.push(
        `- [${prior.id}] ${prior.diagnosedAt} type=${prior.alertType} outcome=${prior.outcome} bucket=${prior.timeBucket}` +
          `\n  cause=${prior.rootCause ?? 'n/a'}` +
          `\n  ${prior.narrativeText.slice(0, 400)}`,
      );
    }
  } else {
    sections.push('## Historical incidents\n(none available)');
  }

  if (input.knowledgeEntries?.length) {
    sections.push('## Knowledge base');
    for (const entry of input.knowledgeEntries.slice(0, 6)) {
      sections.push(`- ${entry.title}: ${entry.body.slice(0, 400)}`);
    }
  } else {
    sections.push('## Knowledge base\n(none available)');
  }

  if (input.confidenceEvidence) {
    sections.push('## Confidence evidence (authoritative — cite, do not invent)');
    sections.push(JSON.stringify(input.confidenceEvidence, null, 2));
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `${sections.join('\n\n')}\n\nExplain this alert in plain language.`,
    },
  ];

  return {
    messages,
    meta: { alertId: input.alert.id },
  };
}

function summarizeSeries(points: [number, number][]): {
  latest: number | null;
  min: number | null;
  max: number | null;
} {
  if (points.length === 0) {
    return { latest: null, min: null, max: null };
  }

  let min = points[0][1];
  let max = points[0][1];

  for (const [, value] of points) {
    if (value < min) min = value;
    if (value > max) max = value;
  }

  return { latest: points[points.length - 1][1], min, max };
}
