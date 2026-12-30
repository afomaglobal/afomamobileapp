import { isAxiosError } from 'axios';

/** Longest the app waits by itself before asking again; anything longer is shown to the customer. */
export const MAX_RATE_LIMIT_WAIT_MS = 5000;

/**
 * After "Too many tries" (429) on a read, how long to wait before asking once more, or null to
 * show the error. Only reads are repeated: sending an order or a payment twice is never safe.
 */
export function rateLimitRetryDelayMs(error: unknown, method: string | undefined): number | null {
  if ((method ?? 'get').toLowerCase() !== 'get') return null;
  if (!isAxiosError(error) || error.response?.status !== 429) return null;
  const headers = (error.response.headers ?? {}) as Record<string, unknown>;
  const fromHeader = Number(headers['retry-after'] ?? headers['ratelimit-reset']);
  const seconds = Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : 1;
  const ms = Math.ceil(seconds) * 1000;
  return ms <= MAX_RATE_LIMIT_WAIT_MS ? ms : null;
}
