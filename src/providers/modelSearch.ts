import type { ModelInfo } from './models';
import { OTHER_COMPANY } from './companyTable';

export const ALL_COMPANIES = 'All';

export interface CompanyGroup {
  company: string;
  models: ModelInfo[];
}

const sortCompanyNames = (names: string[]): string[] =>
  names.sort((a, b) => {
    if (a === OTHER_COMPANY) return 1;
    if (b === OTHER_COMPANY) return -1;
    return a.localeCompare(b, 'en', { sensitivity: 'base' });
  });

/** Sort models into company sections. "Other" is always last. */
export function groupModelsByCompany(models: readonly ModelInfo[]): CompanyGroup[] {
  const map = new Map<string, ModelInfo[]>();
  for (const model of models) {
    const company = model.company || OTHER_COMPANY;
    const list = map.get(company);
    if (list) list.push(model);
    else map.set(company, [model]);
  }
  return sortCompanyNames([...map.keys()]).map((company) => ({
    company,
    models: [...(map.get(company) ?? [])].sort((a, b) => {
      const byName = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      return byName !== 0 ? byName : a.id.localeCompare(b.id);
    }),
  }));
}

/** Company filter chips, with "All" first. */
export function companyFilters(models: readonly ModelInfo[]): string[] {
  const seen = new Set<string>();
  for (const model of models) seen.add(model.company || OTHER_COMPANY);
  return [ALL_COMPANIES, ...sortCompanyNames([...seen])];
}

/** Search by display name, raw id and company, and filter to one company. */
export function filterModels(
  models: readonly ModelInfo[],
  query: string,
  company: string = ALL_COMPANIES,
): ModelInfo[] {
  const needle = query.trim().toLowerCase();
  return models.filter((model) => {
    if (company !== ALL_COMPANIES && model.company !== company) return false;
    if (needle.length === 0) return true;
    return `${model.name} ${model.id} ${model.company}`.toLowerCase().includes(needle);
  });
}

/** Filter, then group into company sections. */
export function visibleGroups(
  models: readonly ModelInfo[],
  query: string,
  company: string = ALL_COMPANIES,
): CompanyGroup[] {
  return groupModelsByCompany(filterModels(models, query, company));
}

export function findModel(models: readonly ModelInfo[], id: string): ModelInfo | undefined {
  return models.find((model) => model.id === id);
}

/** Move the keyboard selection through a list of `count` items. */
export function nextActiveIndex(current: number, count: number, delta: number): number {
  if (count <= 0) return -1;
  if (delta === 0) return current < 0 ? 0 : Math.min(current, count - 1);
  if (current < 0) return delta > 0 ? 0 : count - 1;
  return (current + delta + count * 10) % count;
}

/** Short relative time for the last model refresh. */
export function formatFetchedAt(fetchedAt: number, now: number = Date.now()): string {
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return '';
  const diff = Math.max(0, now - fetchedAt);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'Updated just now';
  if (diff < hour) {
    const mins = Math.floor(diff / minute);
    return `Updated ${mins} ${mins === 1 ? 'min' : 'mins'} ago`;
  }
  if (diff < day) {
    const hours = Math.floor(diff / hour);
    return `Updated ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }
  const days = Math.floor(diff / day);
  return `Updated ${days} ${days === 1 ? 'day' : 'days'} ago`;
}
