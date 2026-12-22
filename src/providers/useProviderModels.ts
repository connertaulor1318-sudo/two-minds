import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProviderId, Side } from '../types/bot';
import { loadProviderKey } from './keys';
import { fetchProviderModels, modelFetchMessage, MOCK_MODELS, type ModelInfo } from './models';
import { MODEL_CACHE_VERSION, isModelCacheFresh, loadModelCache, normalizeBaseUrl, saveModelCache } from './modelCache';
import { providerLabel } from './catalog';

export interface ProviderModelState {
  models: ModelInfo[];
  fetchedAt: number | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  hasKey: boolean;
  refresh: () => void;
  reset: () => void;
}

interface Options {
  enabled: boolean;
  provider?: ProviderId;
  baseUrl?: string;
  keySlot?: Side;
  keyNonce?: number;
}

/**
 * Load, cache and refresh the model list for one provider and key.
 * The cache is read first. If it is missing or old, the provider is asked
 * directly. A failed refresh keeps the cached list and shows the error.
 */
export function useProviderModels({
  enabled,
  provider,
  baseUrl,
  keySlot,
  keyNonce = 0,
}: Options): ProviderModelState {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const requestRef = useRef(0);

  const reset = useCallback(() => {
    requestRef.current += 1;
    setModels([]);
    setFetchedAt(null);
    setLoading(false);
    setRefreshing(false);
    setError(null);
    setHasKey(false);
  }, []);

  const run = useCallback(
    async (force: boolean) => {
      const currentProvider = provider;
      if (!currentProvider) return;
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      const base = currentProvider === 'custom' ? normalizeBaseUrl(baseUrl) : undefined;
      setError(null);

      if (currentProvider === 'mock') {
        setModels([...MOCK_MODELS]);
        setFetchedAt(Date.now());
        setLoading(false);
        setRefreshing(false);
        setHasKey(true);
        return;
      }

      const key = await loadProviderKey(currentProvider, keySlot).catch(() => null);
      if (requestRef.current !== requestId) return;
      setHasKey(Boolean(key));

      const cached = await loadModelCache(currentProvider, key ?? '', base);
      if (requestRef.current !== requestId) return;
      if (cached) {
        setModels(cached.models);
        setFetchedAt(cached.fetchedAt);
      } else {
        setModels([]);
        setFetchedAt(null);
      }

      if (currentProvider === 'custom' && !base) {
        setError('Add the base URL for this custom provider to sync its models.');
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!key) {
        setError(`Add a key for ${providerLabel(currentProvider)} to sync its models.`);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!force && cached && isModelCacheFresh(cached.fetchedAt)) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const hasCached = Boolean(cached && cached.models.length > 0);
      setLoading(!hasCached);
      setRefreshing(hasCached);
      try {
        const list = await fetchProviderModels({ provider: currentProvider, apiKey: key, baseUrl: base });
        if (requestRef.current !== requestId) return;
        const now = Date.now();
        setModels(list);
        setFetchedAt(now);
        setError(null);
        setLoading(false);
        setRefreshing(false);
        await saveModelCache(
          {
            version: MODEL_CACHE_VERSION,
            provider: currentProvider,
            baseUrl: base,
            fetchedAt: now,
            models: list,
          },
          key,
        );
      } catch (fetchError) {
        if (requestRef.current !== requestId) return;
        setError(modelFetchMessage(fetchError));
        setLoading(false);
        setRefreshing(false);
      }
    },
    [provider, baseUrl, keySlot],
  );

  useEffect(() => {
    if (!enabled || !provider) return;
    const timer = setTimeout(() => {
      void run(false);
    }, 0);
    return () => {
      clearTimeout(timer);
      requestRef.current += 1;
    };
  }, [enabled, provider, baseUrl, keySlot, keyNonce, run]);

  const refresh = useCallback(() => {
    if (!enabled || !provider) return;
    void run(true);
  }, [enabled, provider, run]);

  return { models, fetchedAt, loading, refreshing, error, hasKey, refresh, reset };
}
