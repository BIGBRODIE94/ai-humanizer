import type { LLMProvider, ProviderName } from '../types.js';

export abstract class BaseLLMProvider implements LLMProvider {
  abstract name: ProviderName;

  abstract isConfigured(): boolean;
  abstract generateText(prompt: string, systemPrompt?: string): Promise<string>;
  abstract generateStream(prompt: string, systemPrompt?: string): AsyncIterable<string>;

  protected ensureConfigured(): void {
    if (!this.isConfigured()) {
      throw new Error(
        `Provider "${this.name}" is not configured. Set the API key via 'ai-humanizer config' or in your .env file.`
      );
    }
  }
}
