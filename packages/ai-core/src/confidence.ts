/**
 * Confidence is computed in application code from structured evidence.
 * The LLM may narrate these numbers; it must never invent them.
 */

export interface PriorIncidentRef {
  id: string;
  alertType: string;
  outcome: string;
  timeBucket: string;
  diagnosedAt: string;
  rootCause?: string | null;
  narrativeText: string;
}

export interface ConfidenceEvidence {
  priorIncidentCount: number;
  recentIncidentCount: number;
  resolvedCount: number;
  failedOrRejectedCount: number;
  timeBucketMatches: number;
  currentTimeBucket: string;
  relatedIncidentIds: string[];
  summary: string;
}

export interface ConfidenceResult {
  /** Score in [0, 1]. */
  score: number;
  evidence: ConfidenceEvidence;
}

const RECENT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Scores how strongly historical incidents support a diagnosis for the
 * current alert. Empty history yields a low baseline (no false certainty).
 */
export function computeConfidence(
  priors: PriorIncidentRef[],
  currentTimeBucket: string,
  now = new Date(),
): ConfidenceResult {
  const priorIncidentCount = priors.length;
  const recentCutoff = now.getTime() - RECENT_WINDOW_MS;

  let recentIncidentCount = 0;
  let resolvedCount = 0;
  let failedOrRejectedCount = 0;
  let timeBucketMatches = 0;

  for (const prior of priors) {
    if (new Date(prior.diagnosedAt).getTime() >= recentCutoff) {
      recentIncidentCount += 1;
    }

    if (prior.outcome === 'RESOLVED') {
      resolvedCount += 1;
    } else if (prior.outcome === 'FAILED' || prior.outcome === 'REJECTED') {
      failedOrRejectedCount += 1;
    }

    if (prior.timeBucket === currentTimeBucket && currentTimeBucket !== 'UNKNOWN') {
      timeBucketMatches += 1;
    }
  }

  // Soft saturating curves so a handful of strong matches already scores high.
  const priorFactor = 1 - Math.exp(-priorIncidentCount / 3);
  const recentFactor = 1 - Math.exp(-recentIncidentCount / 2);
  const decided = resolvedCount + failedOrRejectedCount;
  const outcomeFactor =
    decided === 0 ? 0.35 : Math.max(0, resolvedCount / decided);
  const bucketFactor =
    currentTimeBucket === 'UNKNOWN' || priorIncidentCount === 0
      ? 0.4
      : timeBucketMatches / priorIncidentCount;

  const score = clamp01(
    0.15 +
      0.35 * priorFactor +
      0.2 * recentFactor +
      0.2 * outcomeFactor +
      0.1 * bucketFactor,
  );

  const summary = buildSummary({
    priorIncidentCount,
    recentIncidentCount,
    resolvedCount,
    failedOrRejectedCount,
    timeBucketMatches,
    currentTimeBucket,
    score,
  });

  return {
    score,
    evidence: {
      priorIncidentCount,
      recentIncidentCount,
      resolvedCount,
      failedOrRejectedCount,
      timeBucketMatches,
      currentTimeBucket,
      relatedIncidentIds: priors.map((prior) => prior.id),
      summary,
    },
  };
}

function buildSummary(parts: {
  priorIncidentCount: number;
  recentIncidentCount: number;
  resolvedCount: number;
  failedOrRejectedCount: number;
  timeBucketMatches: number;
  currentTimeBucket: string;
  score: number;
}): string {
  if (parts.priorIncidentCount === 0) {
    return 'No prior incidents match this alert yet. Confidence is low until history accumulates.';
  }

  const bucketNote =
    parts.timeBucketMatches > 0 && parts.currentTimeBucket !== 'UNKNOWN'
      ? `, ${parts.timeBucketMatches} during ${humanBucket(parts.currentTimeBucket)}`
      : '';

  return (
    `This has happened ${parts.priorIncidentCount} time(s) before` +
    `${bucketNote}. ` +
    `${parts.resolvedCount} resolved, ${parts.failedOrRejectedCount} failed/rejected ` +
    `(${parts.recentIncidentCount} in the last 90 days). ` +
    `Confidence: ${Math.round(parts.score * 100)}%.`
  );
}

function humanBucket(bucket: string): string {
  switch (bucket) {
    case 'BACKUP_WINDOW':
      return 'scheduled backup windows';
    case 'BUSINESS_HOURS':
      return 'business hours';
    case 'OFF_HOURS':
      return 'off hours';
    default:
      return bucket.toLowerCase();
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Heuristic time-of-day bucket used as a structured retrieval filter. */
export function classifyTimeBucket(date: Date): 'BACKUP_WINDOW' | 'BUSINESS_HOURS' | 'OFF_HOURS' | 'UNKNOWN' {
  const hour = date.getUTCHours();

  // Common backup windows: 00:00–05:59 UTC.
  if (hour >= 0 && hour < 6) {
    return 'BACKUP_WINDOW';
  }

  // Rough business hours: 08:00–17:59 UTC.
  if (hour >= 8 && hour < 18) {
    return 'BUSINESS_HOURS';
  }

  if (hour >= 18 || hour < 8) {
    return 'OFF_HOURS';
  }

  return 'UNKNOWN';
}
