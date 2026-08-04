import { afterEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import { createAiProvider } from './factory';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  mock.restoreAll();
});

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    return handler(url, init);
  }) as typeof fetch;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createAiProvider', () => {
  it('connects and analyzes via Ollama', async () => {
    mockFetch((url) => {
      if (url.endsWith('/api/tags')) {
        return jsonResponse({ models: [{ name: 'llama3' }] });
      }

      if (url.endsWith('/api/chat')) {
        return jsonResponse({
          message: {
            content: JSON.stringify({
              summary: 'ok',
              explanation: 'fine',
              likelyCause: 'n/a',
              recommendedActions: [],
            }),
          },
        });
      }

      return jsonResponse({ error: 'not found' }, 404);
    });

    const provider = createAiProvider('OLLAMA', {
      host: 'http://127.0.0.1',
      port: 11434,
      model: 'llama3',
    });

    const health = await provider.connect();
    assert.equal(health.status, 'online');

    const result = await provider.analyze({
      messages: [{ role: 'user', content: 'explain' }],
    });
    assert.equal(result.summary, 'ok');
  });

  it('connects and analyzes via OpenAI-compatible CUSTOM endpoint', async () => {
    let sawAuth = false;

    mockFetch((url, init) => {
      const headers = new Headers(init?.headers);
      sawAuth = headers.get('Authorization') === 'Bearer secret';

      if (url.endsWith('/models')) {
        return jsonResponse({ data: [] });
      }

      if (url.endsWith('/chat/completions')) {
        return jsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'custom',
                  explanation: 'from custom',
                  likelyCause: 'load',
                  recommendedActions: ['scale'],
                }),
              },
            },
          ],
        });
      }

      return jsonResponse({ error: 'not found' }, 404);
    });

    const provider = createAiProvider('CUSTOM', {
      baseUrl: 'http://ai.internal/v1',
      apiKey: 'secret',
      model: 'local-model',
    });

    assert.equal((await provider.healthCheck()).status, 'online');
    const result = await provider.analyze({
      messages: [{ role: 'user', content: 'hi' }],
    });
    assert.equal(result.summary, 'custom');
    assert.equal(sawAuth, true);
  });

  it('reports unreachable when fetch fails', async () => {
    mockFetch(async () => {
      throw new Error('ECONNREFUSED');
    });

    const provider = createAiProvider('OPENAI', {
      apiKey: 'k',
      model: 'gpt-4o-mini',
    });

    const health = await provider.connect();
    assert.equal(health.status, 'unreachable');
    assert.match(health.message ?? '', /ECONNREFUSED|unreachable/i);
  });

  it('analyzes via Anthropic messages API', async () => {
    mockFetch((url) => {
      if (url.includes('/messages')) {
        return jsonResponse({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                summary: 'claude',
                explanation: 'from anthropic',
                likelyCause: 'memory',
                recommendedActions: ['check rss'],
              }),
            },
          ],
        });
      }

      return jsonResponse({}, 404);
    });

    const provider = createAiProvider('ANTHROPIC', {
      apiKey: 'sk-ant',
      model: 'claude-3-haiku-20240307',
    });

    const result = await provider.analyze({
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'user' },
      ],
    });
    assert.equal(result.summary, 'claude');
  });

  it('analyzes via Gemini generateContent', async () => {
    mockFetch((url) => {
      if (url.includes(':generateContent')) {
        return jsonResponse({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'gemini',
                      explanation: 'from gemini',
                      likelyCause: 'disk',
                      recommendedActions: ['df -h'],
                    }),
                  },
                ],
              },
            },
          ],
        });
      }

      if (url.includes('/models/')) {
        return jsonResponse({ name: 'models/gemini-2.0-flash' });
      }

      return jsonResponse({}, 404);
    });

    const provider = createAiProvider('GEMINI', {
      apiKey: 'gkey',
      model: 'gemini-2.0-flash',
    });

    assert.equal((await provider.connect()).status, 'online');
    const result = await provider.analyze({
      messages: [{ role: 'user', content: 'hi' }],
    });
    assert.equal(result.summary, 'gemini');
  });

  it('analyzes via Azure OpenAI deployments', async () => {
    mockFetch((url) => {
      if (url.includes('/chat/completions')) {
        return jsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'azure',
                  explanation: 'from azure',
                  likelyCause: 'network',
                  recommendedActions: ['ping'],
                }),
              },
            },
          ],
        });
      }

      return jsonResponse({}, 404);
    });

    const provider = createAiProvider('AZURE_OPENAI', {
      apiKey: 'akey',
      endpoint: 'https://example.openai.azure.com',
      deployment: 'gpt-4o',
    });

    const result = await provider.analyze({
      messages: [{ role: 'user', content: 'hi' }],
    });
    assert.equal(result.summary, 'azure');
  });
});
