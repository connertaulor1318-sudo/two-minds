import type { Bot, ProviderId } from '../types/bot';

/** The settings part that picks one model for every character. */
export interface DefaultModelConfig {
  useDefaultModel: boolean;
  defaultProvider: ProviderId;
  defaultModel: string;
  defaultBaseUrl?: string;
}

export interface ResolvedModel {
  provider: ProviderId;
  model: string;
  baseUrl?: string;
  /** True when the default model replaced the character's own choice. */
  fromDefault: boolean;
}

/**
 * The model a character uses right now.
 * With the default model on, every character uses the same provider and model.
 * The character's own saved provider and model are never changed.
 */
export function resolveModel(
  bot: Pick<Bot, 'provider' | 'model' | 'baseUrl'>,
  config: DefaultModelConfig,
): ResolvedModel {
  if (!config.useDefaultModel) {
    return { provider: bot.provider, model: bot.model, baseUrl: bot.baseUrl, fromDefault: false };
  }
  return {
    provider: config.defaultProvider,
    model: config.defaultModel,
    baseUrl: config.defaultProvider === 'custom' ? config.defaultBaseUrl : undefined,
    fromDefault: true,
  };
}
