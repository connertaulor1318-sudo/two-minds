import { Platform } from 'react-native';
import type { ProviderId } from '../types/bot';
import { PROVIDERS } from './catalog';
import { detectCompany } from './companies';

/** One model from a provider, with a display name and a company group. */
export interface ModelInfo {
  id: string;
  name: string;
  company: string;
}

/** A model before company grouping. */
export interface RawModel {
  id: string;
  name: string;
}

export const MOCK_MODELS: readonly ModelInfo[] = [
  { id: 'mock-1', name: 'Mock (offline)', company: 'Other' },
];

export type ModelFetchErrorKind =
  | 'auth'
  | 'network'
  | 'browser'
  | 'rate'
  | 'server'
  | 'notfound'
  | 'config'
  | 'parse'
  | 'empty';

export class ModelFetchError extends Error {
  readonly kind: ModelFetchErrorKind;
  constructor(kind: ModelFetchErrorKind, message: string) {
    super(message);
    this.name = 'ModelFetchError';
    this.kind = kind;
  }
}

const trimSlash = (value: string): string => value.trim().replace(/\/+$/, '');
const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** Base URL used for the model list endpoint of one provider. */
export function modelsUrl(provider: ProviderId, baseUrl?: string): string {
  const info = PROVIDERS[provider];
  const raw = provider === 'custom' ? baseUrl ?? '' : info.baseUrl ?? baseUrl ?? '';
  const base = trimSlash(raw);
  if (!base) return '';
  if (/\/models$/i.test(base)) return base;
  return `${base}/models`;
}

const readModelName = (record: Record<string, unknown>, id: string): string => {
  for (const key of ['name', 'display_name', 'displayName', 'label', 'title']) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return id;
};

const dedupeModels = (models: RawModel[]): RawModel[] => {
  const seen = new Set<string>();
  const list: RawModel[] = [];
  for (const model of models) {
    const id = model.id.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    list.push({ id, name: model.name.trim() || id });
  }
  return list;
};

/** OpenRouter: `{ data: [{ id, name }] }`. The id carries the company prefix. */
export function parseOpenRouterModels(data: unknown): RawModel[] {
  const root = asRecord(data);
  const rows = Array.isArray(root?.data) ? (root.data as unknown[]) : [];
  const list: RawModel[] = [];
  for (const row of rows) {
    const record = asRecord(row);
    if (!record || typeof record.id !== 'string') continue;
    const id = record.id.trim();
    if (!id) continue;
    list.push({ id, name: readModelName(record, id) });
  }
  return dedupeModels(list);
}

/** OpenAI-compatible lists: plain array, `{ data: [...] }` or `{ models: [...] }`. */
export function parseOpenAiModels(data: unknown): RawModel[] {
  const root = asRecord(data);
  const rows = Array.isArray(data)
    ? data
    : Array.isArray(root?.data)
      ? (root.data as unknown[])
      : Array.isArray(root?.models)
        ? (root.models as unknown[])
        : [];
  const list: RawModel[] = [];
  for (const row of rows) {
    if (typeof row === 'string') {
      list.push({ id: row, name: row });
      continue;
    }
    const record = asRecord(row);
    if (!record || typeof record.id !== 'string') continue;
    const id = record.id.trim();
    if (!id) continue;
    list.push({ id, name: readModelName(record, id) });
  }
  return dedupeModels(list);
}

export interface AnthropicPage {
  models: RawModel[];
  hasMore: boolean;
  lastId: string | null;
}

/** One Anthropic page: `{ data: [{ id, display_name }], has_more, last_id }`. */
export function parseAnthropicPage(data: unknown): AnthropicPage {
  const root = asRecord(data);
  const rows = Array.isArray(root?.data) ? (root.data as unknown[]) : [];
  const list: RawModel[] = [];
  for (const row of rows) {
    const record = asRecord(row);
    if (!record || typeof record.id !== 'string') continue;
    const id = record.id.trim();
    if (!id) continue;
    list.push({ id, name: readModelName(record, id) });
  }
  const models = dedupeModels(list);
  const hasMore = root?.has_more === true;
  const lastIdRaw = root?.last_id;
  const lastId =
    typeof lastIdRaw === 'string' && lastIdRaw.trim().length > 0
      ? lastIdRaw.trim()
      : models.length > 0
        ? models[models.length - 1].id
        : null;
  return { models, hasMore, lastId };
}

export interface GeminiPage {
  models: RawModel[];
  nextPageToken: string | null;
}

/** Gemini: keep only models that support generateContent, strip `models/`. */
export function parseGeminiModels(data: unknown): GeminiPage {
  const root = asRecord(data);
  const rows = Array.isArray(root?.models) ? (root.models as unknown[]) : [];
  const list: RawModel[] = [];
  for (const row of rows) {
    const record = asRecord(row);
    if (!record || typeof record.name !== 'string') continue;
    const methods = record.supportedGenerationMethods;
    if (!Array.isArray(methods) || !methods.includes('generateContent')) continue;
    const id = record.name.trim().replace(/^models\//, '');
    if (!id) continue;
    // `name` on a Gemini row is the resource path, so use the display fields.
    const name = readModelName(
      { displayName: record.displayName, display_name: record.display_name, label: record.label, title: record.title },
      id,
    );
    list.push({ id, name });
  }
  const token = root?.nextPageToken;
  return {
    models: dedupeModels(list),
    nextPageToken: typeof token === 'string' && token.trim().length > 0 ? token.trim() : null,
  };
}

export function toModelInfos(models: readonly RawModel[]): ModelInfo[] {
  return models.map((model) => ({
    id: model.id,
    name: model.name,
    company: detectCompany(model.id, model.name),
  }));
}

interface GetJsonOptions {
  url: string;
  headers: Record<string, string>;
  fetchImpl?: typeof fetch;
  browser?: boolean;
}

async function getJson(options: GetJsonOptions): Promise<unknown> {
  const doFetch = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await doFetch(options.url, { method: 'GET', headers: options.headers });
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    if (options.browser) {
      throw new ModelFetchError(
        'browser',
        'The provider blocks requests from this browser. Check CORS or use the desktop app.',
      );
    }
    throw new ModelFetchError('network', detail ? `No network. ${detail}` : 'No network. Check the connection.');
  }

  let text = '';
  try {
    text = await response.text();
  } catch {
    text = '';
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new ModelFetchError('auth', 'The key was refused. Check the key and try again.');
    }
    if (response.status === 404) {
      throw new ModelFetchError('notfound', 'No model list was found at this address. Check the base URL.');
    }
    if (response.status === 429) {
      throw new ModelFetchError('rate', 'The provider is busy. Try again in a moment.');
    }
    if (response.status >= 500) {
      throw new ModelFetchError('server', 'The provider had a problem. Try again later.');
    }
    throw new ModelFetchError(
      'config',
      `The provider refused the model list request (${response.status}). Check the key and base URL.`,
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ModelFetchError('parse', 'The provider sent a model list that could not be read.');
  }
}

export interface FetchProviderModelsInput {
  provider: ProviderId;
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  browser?: boolean;
}

const ANTHROPIC_VERSION = '2023-06-01';
const BROWSER = Platform.OS === 'web';
const MAX_PAGES = 20;

/** Fetch the current model list directly from the provider. */
export async function fetchProviderModels(input: FetchProviderModelsInput): Promise<ModelInfo[]> {
  const { provider } = input;
  if (provider === 'mock') return [...MOCK_MODELS];

  const key = (input.apiKey ?? '').trim();
  const browser = input.browser ?? BROWSER;
  const fetchImpl = input.fetchImpl;

  if (!key) {
    throw new ModelFetchError('auth', 'Add a key for this provider to sync its models.');
  }

  if (provider === 'openrouter') {
    const data = await getJson({
      url: modelsUrl(provider),
      headers: {
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': 'https://two-minds.app',
        'X-Title': 'Two Minds',
      },
      fetchImpl,
      browser,
    });
    const models = toModelInfos(parseOpenRouterModels(data));
    if (models.length === 0) throw new ModelFetchError('empty', 'The provider returned no models for this key.');
    return models;
  }

  if (provider === 'openai' || provider === 'crowllm') {
    const data = await getJson({
      url: modelsUrl(provider),
      headers: { Authorization: `Bearer ${key}` },
      fetchImpl,
      browser,
    });
    const models = toModelInfos(parseOpenAiModels(data));
    if (models.length === 0) throw new ModelFetchError('empty', 'The provider returned no models for this key.');
    return models;
  }

  if (provider === 'custom') {
    const base = trimSlash(input.baseUrl ?? '');
    if (!base) {
      throw new ModelFetchError('config', 'Add the base URL for this custom provider first.');
    }
    const url = modelsUrl('custom', base);
    const headers = { Authorization: `Bearer ${key}` };
    let data: unknown;
    try {
      data = await getJson({ url, headers, fetchImpl, browser });
    } catch (error) {
      const canRetryV1 =
        error instanceof ModelFetchError &&
        error.kind === 'notfound' &&
        !/\/v1\/models$/i.test(url) &&
        !/\/v1$/i.test(base);
      if (!canRetryV1) throw error;
      data = await getJson({ url: `${base}/v1/models`, headers, fetchImpl, browser });
    }
    const models = toModelInfos(parseOpenAiModels(data));
    if (models.length === 0) throw new ModelFetchError('empty', 'The endpoint returned no models.');
    return models;
  }

  if (provider === 'anthropic') {
    const baseUrl = modelsUrl('anthropic');
    const headers = {
      'x-api-key': key,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    const all: RawModel[] = [];
    let afterId: string | null = null;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const query = afterId ? `?limit=1000&after_id=${encodeURIComponent(afterId)}` : '?limit=1000';
      const data = await getJson({ url: `${baseUrl}${query}`, headers, fetchImpl, browser });
      const parsed = parseAnthropicPage(data);
      all.push(...parsed.models);
      if (!parsed.hasMore || !parsed.lastId) break;
      afterId = parsed.lastId;
    }
    const models = toModelInfos(dedupeModels(all));
    if (models.length === 0) throw new ModelFetchError('empty', 'The provider returned no models for this key.');
    return models;
  }

  if (provider === 'gemini') {
    const baseUrl = modelsUrl('gemini');
    const all: RawModel[] = [];
    let pageToken: string | null = null;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const tokenQuery = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `${baseUrl}?key=${encodeURIComponent(key)}&pageSize=1000${tokenQuery}`;
      const data = await getJson({ url, headers: {}, fetchImpl, browser });
      const parsed = parseGeminiModels(data);
      all.push(...parsed.models);
      if (!parsed.nextPageToken) break;
      pageToken = parsed.nextPageToken;
    }
    const models = toModelInfos(dedupeModels(all));
    if (models.length === 0) {
      throw new ModelFetchError('empty', 'The provider returned no chat models for this key.');
    }
    return models;
  }

  throw new ModelFetchError('config', 'This provider cannot sync a model list.');
}

/** Plain sentence for any fetch failure. */
export function modelFetchMessage(error: unknown): string {
  if (error instanceof ModelFetchError) return error.message;
  return 'The model list could not be loaded. Try again.';
}
