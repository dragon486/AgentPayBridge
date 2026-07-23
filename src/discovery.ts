import type { ProbeResult } from './types.js';

/**
 * Performs an unauthenticated HTTP GET request to capture response status, headers, and body.
 * The resulting ProbeResult is evaluated by adapter `supports()` methods for protocol identification.
 */
export async function probe(url: string): Promise<ProbeResult> {
  const response = await fetch(url, { method: 'GET' });
  const contentType = response.headers.get('content-type') ?? '';

  let body: unknown;
  if (contentType.includes('application/json')) {
    body = await response.json().catch(() => undefined);
  } else {
    body = await response.text().catch(() => undefined);
  }

  const headers: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headers[key] = value;
  });

  return { url, httpStatus: response.status, headers, body };
}
