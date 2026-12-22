import type { ProviderId } from '../types/bot';
import { readStored, writeStored } from '../state/storage';
import type { ModelInfo } from './models';

export const MODEL_CACHE_VERSION = 1;
/** Refresh a cached list when it is older than this on picker open. */
export const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;
export const MODEL_CACHE_PREFIX = 'twominds.v4.models';

export interface CachedModelList {
  version: number;
  provider: ProviderId;
  baseUrl?: string;
  fetchedAt: number;
  models: ModelInfo[];
}

/** Small stable hash for cache scope. The raw key is never stored in the key name. */
export function hashScope(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const second = Math.imul(hash ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return `${hash.toString(16).padStart(8, '0')}${second.toString(16).padStart(8, '0')}`;
}

export function normalizeBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? '').trim().replace(/\/+$/, '');
}

/** Cache identity: provider plus the key, and the base URL for custom endpoints. */
export function modelCacheScope(
  provider: ProviderId,
  apiKey?: string,
  baseUrl?: string,
): string {
  const base = provider === 'custom' ? normalizeBaseUrl(baseUrl) : '';
  return `${provider}.${hashScope(`${base}|${(apiKey ?? '').trim()}`)}`;
}

export function modelCacheKey(
  provider: ProviderId,
  apiKey?: string,
  baseUrl?: string,
): string {
  return `${MODEL_CACHE_PREFIX}.${modelCacheScope(provider, apiKey, baseUrl)}`;
}

export function isModelCacheFresh(fetchedAt: number, now: number = Date.now()): boolean {
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return false;
  const age = now - fetchedAt;
  return age >= 0 && age < MODEL_CACHE_TTL_MS;
}

const isModelInfo = (value: unknown): value is ModelInfo => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.company === 'string' &&
    item.company.trim().length > 0
  );
};

export async function loadModelCache(
  provider: ProviderId,
  apiKey?: string,
  baseUrl?: string,
): Promise<CachedModelList | null> {
  const raw = await readStored<unknown>(modelCacheKey(provider, apiKey, baseUrl));
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.provider !== provider) return null;
  if (typeof data.fetchedAt !== 'number' || !Number.isFinite(data.fetchedAt)) return null;
  if (!Array.isArray(data.models)) return null;
  const models = data.models.filter(isModelInfo);
  if (models.length === 0) return null;
  if (provider === 'custom' && normalizeBaseUrl(data.baseUrl as string | undefined) !== normalizeBaseUrl(baseUrl)) {
    return null;
  }
  return {
    version: MODEL_CACHE_VERSION,
    provider,
    baseUrl: typeof data.baseUrl === 'string' ? data.baseUrl : undefined,
    fetchedAt: data.fetchedAt,
    models,
  };
}

export async function saveModelCache(
  cache: CachedModelList,
  apiKey?: string,
): Promise<void> {
  await writeStored(modelCacheKey(cache.provider, apiKey, cache.baseUrl), {
    version: MODEL_CACHE_VERSION,
    provider: cache.provider,
    baseUrl: cache.baseUrl,
    fetchedAt: cache.fetchedAt,
    models: cache.models,
  });
}
