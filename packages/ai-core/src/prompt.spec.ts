import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildAlertPrompt } from './prompt';
import { parseAnalysisResult } from './parse-result';

describe('buildAlertPrompt', () => {
  it('includes alert, metrics, logs, and topology sections', () => {
    const context = buildAlertPrompt({
      alert: {
        id: 'a1',
        name: 'HighCpuUsage',
        severity: 'warning',
        status: 'FIRING',
        summary: 'CPU high',
        description: 'cpu > 90%',
        startsAt: '2026-08-04T12:00:00.000Z',
        labels: { instance: 'web-1:9100' },
      },
      server: {
        id: 's1',
        name: 'web-1',
        hostname: 'web-1',
        status: 'REACHABLE',
        osName: 'Ubuntu',
        osVersion: '24.04',
      },
      metrics: [{ name: 'cpu', unit: '%', points: [[1, 10], [2, 95]] }],
      logs: [{ timestamp: '2026-08-04T12:00:00.000Z', line: 'load average high' }],
      topology: [{ name: 'nginx', type: 'CONTAINER', relation: 'RUNS_ON' }],
      priorIncidents: [
        {
          id: 'inc-1',
          alertType: 'HighCpuUsage',
          outcome: 'RESOLVED',
          timeBucket: 'BACKUP_WINDOW',
          diagnosedAt: '2026-07-01T02:00:00.000Z',
          rootCause: 'backup job',
          narrativeText: 'CPU spike during nightly backup',
        },
      ],
      confidenceEvidence: {
        priorIncidentCount: 1,
        recentIncidentCount: 1,
        resolvedCount: 1,
        failedOrRejectedCount: 0,
        timeBucketMatches: 1,
        currentTimeBucket: 'BACKUP_WINDOW',
        relatedIncidentIds: ['inc-1'],
        summary: 'This has happened 1 time(s) before. Confidence: 55%.',
      },
    });

    assert.equal(context.messages[0].role, 'system');
    assert.match(context.messages[1].content, /HighCpuUsage/);
    assert.match(context.messages[1].content, /latest=95/);
    assert.match(context.messages[1].content, /load average high/);
    assert.match(context.messages[1].content, /nginx/);
    assert.match(context.messages[1].content, /Historical incidents/);
    assert.match(context.messages[1].content, /inc-1/);
    assert.match(context.messages[1].content, /Confidence evidence/);
    assert.equal(context.meta?.alertId, 'a1');
  });
});

describe('parseAnalysisResult', () => {
  it('parses JSON objects from the model', () => {
    const result = parseAnalysisResult(
      JSON.stringify({
        summary: 'CPU spike',
        explanation: 'Sustained high CPU.',
        likelyCause: 'runaway process',
        recommendedActions: ['Inspect top', 'Restart service'],
      }),
    );

    assert.equal(result.summary, 'CPU spike');
    assert.equal(result.likelyCause, 'runaway process');
    assert.deepEqual(result.recommendedActions, ['Inspect top', 'Restart service']);
  });

  it('falls back to plain text when JSON is missing', () => {
    const result = parseAnalysisResult('The disk is nearly full on /var.');
    assert.match(result.summary, /disk is nearly full/);
    assert.equal(result.explanation, 'The disk is nearly full on /var.');
  });
});
