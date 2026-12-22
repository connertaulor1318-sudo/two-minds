export {
  PROVIDERS,
  PROVIDER_ORDER,
  providerInfo,
  providerLabel,
  defaultModelFor,
} from './catalog';
export type { ProviderInfo, ProviderShape } from './catalog';
export { MOCK_MODEL } from './catalog';
export { detectCompany } from './companies';
export {
  fetchProviderModels,
  modelFetchMessage,
  modelsUrl,
  MOCK_MODELS,
  ModelFetchError,
  parseAnthropicPage,
  parseGeminiModels,
  parseOpenAiModels,
  parseOpenRouterModels,
} from './models';
export type { ModelInfo, RawModel } from './models';
export {
  ALL_COMPANIES,
  companyFilters,
  filterModels,
  findModel,
  formatFetchedAt,
  groupModelsByCompany,
  nextActiveIndex,
  visibleGroups,
} from './modelSearch';
export type { CompanyGroup } from './modelSearch';
export { buildClient } from './registry';
export type { BuildClientInput } from './registry';
export { prepareClient, prepareClientForSide } from './runtime';
export type { Prepared } from './runtime';
export {
  saveProviderKey,
  removeProviderKey,
  hasProviderKey,
  loadProviderKey,
  keysAreLocalOnly,
} from './keys';
export { ProviderError, PLAIN_MESSAGES } from './errors';
export type { ProviderErrorKind } from './errors';
export type { ProviderClient, TestResult } from './types';
