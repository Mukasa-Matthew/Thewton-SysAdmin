import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { classifyTimeBucket, computeConfidence, type PriorIncidentRef } from './confidence';

function prior(overrides: Partial<PriorIncidentRef> = {}): PriorIncidentRef {
  return {
    id: overrides.id ?? 'i1',
    alertType: overrides.alertType ?? 'HighCpuUsage',
    outcome: overrides.outcome ?? 'RESOLVED',
    timeBucket: overrides.timeBucket ?? 'BACKUP_WINDOW',
    diagnosedAt: overrides.diagnosedAt ?? new Date().toISOString(),
    rootCause: overrides.rootCause ?? 'backup job',
    narrativeText: overrides.narrativeText ?? 'CPU high during backups',
  };
}

describe('computeConfidence', () => {
  it('returns a low score with no history', () => {
    const result = computeConfidence([], 'BACKUP_WINDOW');
    assert.ok(result.score < 0.3);
    assert.equal(result.evidence.priorIncidentCount, 0);
    assert.match(result.evidence.summary, /No prior incidents/);
  });

  it('scores higher for recurring resolved incidents in the same bucket', () => {
    const empty = computeConfidence([], 'BACKUP_WINDOW');
    const rich = computeConfidence(
      [
        prior({ id: 'a', outcome: 'RESOLVED', timeBucket: 'BACKUP_WINDOW' }),
        prior({ id: 'b', outcome: 'RESOLVED', timeBucket: 'BACKUP_WINDOW' }),
        prior({ id: 'c', outcome: 'RESOLVED', timeBucket: 'BACKUP_WINDOW' }),
        prior({ id: 'd', outcome: 'FAILED', timeBucket: 'BUSINESS_HOURS' }),
      ],
      'BACKUP_WINDOW',
    );

    assert.ok(rich.score > empty.score);
    assert.ok(rich.score > 0.6);
    assert.equal(rich.evidence.priorIncidentCount, 4);
    assert.equal(rich.evidence.timeBucketMatches, 3);
    assert.match(rich.evidence.summary, /4 time/);
    assert.match(rich.evidence.summary, /Confidence:/);
  });
});

describe('classifyTimeBucket', () => {
  it('classifies UTC hours into buckets', () => {
    assert.equal(classifyTimeBucket(new Date('2026-08-04T02:00:00Z')), 'BACKUP_WINDOW');
    assert.equal(classifyTimeBucket(new Date('2026-08-04T10:00:00Z')), 'BUSINESS_HOURS');
    assert.equal(classifyTimeBucket(new Date('2026-08-04T21:00:00Z')), 'OFF_HOURS');
  });
});
