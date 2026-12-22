import type { ModelInfo } from './models';
import {
  ALL_COMPANIES,
  companyFilters,
  filterModels,
  findModel,
  formatFetchedAt,
  groupModelsByCompany,
  nextActiveIndex,
  visibleGroups,
} from './modelSearch';

const models: ModelInfo[] = [
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o mini', company: 'OpenAI' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat', company: 'DeepSeek' },
  { id: 'openai/gpt-4o', name: 'GPT-4o', company: 'OpenAI' },
  { id: 'mystery/model', name: 'Mystery Model', company: 'Other' },
  { id: 'anthropic/claude-sonnet', name: 'Claude Sonnet', company: 'Anthropic' },
];

describe('groupModelsByCompany', () => {
  it('sorts companies by name, puts Other last, and sorts models by name', () => {
    const groups = groupModelsByCompany(models);
    expect(groups.map((group) => group.company)).toEqual(['Anthropic', 'DeepSeek', 'OpenAI', 'Other']);
    expect(groups[2].models.map((model) => model.name)).toEqual(['GPT-4o', 'GPT-4o mini']);
  });

  it('returns an empty list for no models', () => {
    expect(groupModelsByCompany([])).toEqual([]);
  });
});

describe('companyFilters', () => {
  it('puts All first and Other last', () => {
    expect(companyFilters(models)).toEqual(['All', 'Anthropic', 'DeepSeek', 'OpenAI', 'Other']);
    expect(companyFilters([])).toEqual(['All']);
  });
});

describe('filterModels', () => {
  it('searches display name, raw id and company without case sensitivity', () => {
    expect(filterModels(models, 'claude').map((model) => model.id)).toEqual(['anthropic/claude-sonnet']);
    expect(filterModels(models, 'DEEPSEEK-CHAT').map((model) => model.id)).toEqual(['deepseek/deepseek-chat']);
    expect(filterModels(models, 'openai').map((model) => model.id)).toEqual([
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
    ]);
    expect(filterModels(models, '   ')).toHaveLength(models.length);
  });

  it('filters to one company and combines with search', () => {
    expect(filterModels(models, '', 'OpenAI').map((model) => model.id)).toEqual([
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
    ]);
    expect(filterModels(models, 'mini', 'OpenAI').map((model) => model.id)).toEqual([
      'openai/gpt-4o-mini',
    ]);
    expect(filterModels(models, '', 'Other')).toHaveLength(1);
    expect(filterModels(models, '', 'Missing')).toEqual([]);
    expect(filterModels(models, 'mini', ALL_COMPANIES)).toHaveLength(1);
  });

  it('filters then groups for the picker section list', () => {
    const groups = visibleGroups(models, 'gpt', ALL_COMPANIES);
    expect(groups).toHaveLength(1);
    expect(groups[0].company).toBe('OpenAI');
    expect(groups[0].models).toHaveLength(2);
  });
});

describe('picker helpers', () => {
  it('finds a model by exact id', () => {
    expect(findModel(models, 'openai/gpt-4o')?.name).toBe('GPT-4o');
    expect(findModel(models, 'missing')).toBeUndefined();
  });

  it('moves keyboard selection and wraps around', () => {
    expect(nextActiveIndex(-1, 3, 1)).toBe(0);
    expect(nextActiveIndex(-1, 3, -1)).toBe(2);
    expect(nextActiveIndex(2, 3, 1)).toBe(0);
    expect(nextActiveIndex(0, 3, -1)).toBe(2);
    expect(nextActiveIndex(1, 0, 1)).toBe(-1);
    expect(nextActiveIndex(0, 3, 0)).toBe(0);
  });

  it('formats the last update time', () => {
    const now = 2_000_000_000_000;
    expect(formatFetchedAt(now, now)).toBe('Updated just now');
    expect(formatFetchedAt(now - 60_000, now)).toBe('Updated 1 min ago');
    expect(formatFetchedAt(now - 5 * 60_000, now)).toBe('Updated 5 mins ago');
    expect(formatFetchedAt(now - 2 * 3_600_000, now)).toBe('Updated 2 hours ago');
    expect(formatFetchedAt(now - 3 * 86_400_000, now)).toBe('Updated 3 days ago');
    expect(formatFetchedAt(0, now)).toBe('');
  });
});
