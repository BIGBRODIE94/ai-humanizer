import Conf from 'conf';
import dotenv from 'dotenv';
import { resolve } from 'path';
import type { AppConfig, ProviderName, LLMProvider } from '../types.js';
import { OpenAIProvider } from '../providers/openai.js';
import { AnthropicProvider } from '../providers/anthropic.js';
import { GoogleProvider } from '../providers/google.js';

dotenv.config({ path: resolve(process.cwd(), '.env') });

const store = new Conf<Partial<AppConfig>>({
  projectName: 'ai-humanizer',
  defaults: {
    defaultProvider: 'openai',
    openaiModel: 'gpt-4o-mini',
    anthropicModel: 'claude-sonnet-4-20250514',
    googleModel: 'gemini-1.5-flash',
    defaultStyle: 'professional',
    maxHumanizationPasses: 3,
    targetAiScore: 20,
  },
});

export function getConfig(): AppConfig {
  return {
    defaultProvider: (store.get('defaultProvider') ?? 'openai') as ProviderName,
    openaiApiKey: process.env.OPENAI_API_KEY ?? store.get('openaiApiKey'),
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? store.get('anthropicApiKey'),
    googleApiKey: process.env.GOOGLE_API_KEY ?? store.get('googleApiKey'),
    openaiModel: store.get('openaiModel') ?? 'gpt-4o-mini',
    anthropicModel: store.get('anthropicModel') ?? 'claude-sonnet-4-20250514',
    googleModel: store.get('googleModel') ?? 'gemini-1.5-flash',
    defaultStyle: (store.get('defaultStyle') ?? 'professional') as AppConfig['defaultStyle'],
    maxHumanizationPasses: store.get('maxHumanizationPasses') ?? 3,
    targetAiScore: store.get('targetAiScore') ?? 20,
  };
}

export function setConfig(key: keyof AppConfig, value: string | number): void {
  store.set(key, value);
}

export function clearConfig(): void {
  store.clear();
}

export function createProvider(name: ProviderName): LLMProvider {
  const config = getConfig();
  switch (name) {
    case 'openai':
      return new OpenAIProvider(config.openaiApiKey, config.openaiModel);
    case 'anthropic':
      return new AnthropicProvider(config.anthropicApiKey, config.anthropicModel);
    case 'google':
      return new GoogleProvider(config.googleApiKey, config.googleModel);
  }
}

export function getAvailableProviders(): LLMProvider[] {
  const providers: LLMProvider[] = [
    createProvider('openai'),
    createProvider('anthropic'),
    createProvider('google'),
  ];
  return providers.filter((p) => p.isConfigured());
}

export function getDefaultProvider(): LLMProvider {
  const config = getConfig();
  const primary = createProvider(config.defaultProvider);
  if (primary.isConfigured()) return primary;

  const available = getAvailableProviders();
  if (available.length === 0) {
    throw new Error(
      'No LLM providers configured. Run "ai-humanizer config" to set up API keys.'
    );
  }
  return available[0];
}
