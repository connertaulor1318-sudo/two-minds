import { detectCompany } from './companies';

describe('detectCompany', () => {
  it.each([
    ['deepseek/deepseek-chat', 'DeepSeek'],
    ['anthropic/claude-sonnet-4', 'Anthropic'],
    ['openai/gpt-4.1-mini', 'OpenAI'],
    ['google/gemini-2.5-flash', 'Google'],
    ['meta-llama/llama-3.3-70b-instruct', 'Meta'],
    ['qwen/qwen-2.5-72b-instruct', 'Alibaba'],
    ['mistralai/mistral-large', 'Mistral'],
    ['x-ai/grok-4', 'xAI'],
    ['cohere/command-r-plus', 'Cohere'],
    ['microsoft/phi-4', 'Microsoft'],
    ['moonshotai/kimi-k2', 'Moonshot'],
    ['z-ai/glm-4.5', 'Z.ai'],
    ['baidu/ernie-4.0', 'Baidu'],
    ['amazon/nova-pro', 'Amazon'],
    ['nvidia/llama-3.1-nemotron', 'NVIDIA'],
    ['unknown-vendor/custom-model', 'Other'],
  ])('uses the id vendor prefix for %s', (id, company) => {
    expect(detectCompany(id)).toBe(company);
  });

  it.each([
    ['gpt-4o-mini', 'OpenAI'],
    ['o1-preview', 'OpenAI'],
    ['o3-mini', 'OpenAI'],
    ['o4-mini', 'OpenAI'],
    ['claude-haiku-4-5', 'Anthropic'],
    ['gemini-2.5-pro', 'Google'],
    ['gemma-3-27b', 'Google'],
    ['deepseek-chat', 'DeepSeek'],
    ['llama-3.1-8b', 'Meta'],
    ['qwen2.5-32b', 'Alibaba'],
    ['mistral-small', 'Mistral'],
    ['mixtral-8x7b', 'Mistral'],
    ['codestral-latest', 'Mistral'],
    ['grok-3', 'xAI'],
    ['command-r', 'Cohere'],
    ['phi-4-mini', 'Microsoft'],
    ['kimi-k2', 'Moonshot'],
    ['moonshot-v1', 'Moonshot'],
    ['glm-4.5', 'Z.ai'],
    ['ernie-4.0', 'Baidu'],
    ['nova-lite', 'Amazon'],
  ])('maps the model family for %s', (id, company) => {
    expect(detectCompany(id)).toBe(company);
  });

  it('handles colon separators and provider prefixes', () => {
    expect(detectCompany('deepseek:deepseek-chat')).toBe('DeepSeek');
    expect(detectCompany('models/gemini-2.5-flash')).toBe('Google');
  });

  it('falls back to the display name, then to Other', () => {
    expect(detectCompany('custom-model', 'Anthropic: Claude Sonnet')).toBe('Anthropic');
    expect(detectCompany('custom-model', 'Gemini 2.5 Flash')).toBe('Google');
    expect(detectCompany('my-internal-model', 'Office Helper')).toBe('Other');
    expect(detectCompany('', '')).toBe('Other');
  });
});
