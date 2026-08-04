import { AiProviderError } from './types';

export async function httpJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T }> {
  let response: Response;

  try {
    response = await fetch(url, init);
  } catch (error) {
    throw new AiProviderError(`Provider unreachable: ${String(error)}`);
  }

  const text = await response.text();
  let body: T;

  try {
    body = (text ? JSON.parse(text) : {}) as T;
  } catch {
    throw new AiProviderError(
      `Provider returned non-JSON (${response.status}): ${text.slice(0, 200)}`,
      response.status,
    );
  }

  if (!response.ok) {
    const detail =
      typeof body === 'object' && body && 'error' in body
        ? JSON.stringify((body as { error: unknown }).error)
        : text.slice(0, 200);
    throw new AiProviderError(`Provider request failed (${response.status}): ${detail}`, response.status);
  }

  return { status: response.status, body };
}

export function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
