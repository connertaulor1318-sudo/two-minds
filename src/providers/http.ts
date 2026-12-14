import { ProviderError, type ProviderErrorKind } from './errors';

export interface RequestOptions {
  url: string;
  init: {
    method: 'POST';
    headers: Record<string, string>;
    body: string;
  };
  fetchImpl?: typeof fetch;
  /** True on the web target, where a network failure is often a blocked request. */
  browser?: boolean;
}

function kindForStatus(status: number, body: string): ProviderErrorKind {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'model';
  if (status === 429) return 'rate';
  if (status >= 500) return 'server';
  if (status === 400 || status === 422) {
    return /model|does not exist|not found|unknown model/i.test(body) ? 'model' : 'config';
  }
  return 'config';
}

const short = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, 180);

/** One JSON POST, with every failure turned into a plain ProviderError. */
export async function postJson(options: RequestOptions): Promise<unknown> {
  const doFetch = options.fetchImpl ?? fetch;
  let response: Response;

  try {
    response = await doFetch(options.url, options.init);
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    if (options.browser) throw new ProviderError('browser', detail);
    throw new ProviderError('network', detail);
  }

  let text = '';
  try {
    text = await response.text();
  } catch {
    text = '';
  }

  if (!response.ok) {
    throw new ProviderError(kindForStatus(response.status, text), short(text));
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ProviderError('parse', short(text));
  }
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function readPath(value: unknown, path: (string | number)[]): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (Array.isArray(current)) {
      current = current[Number(key)];
    } else {
      const record = asRecord(current);
      if (!record) return undefined;
      current = record[String(key)];
    }
  }
  return current;
}
