import Anthropic from '@anthropic-ai/sdk';
import { BaseLLMProvider } from './base.js';
import type { ProviderName } from '../types.js';

export class AnthropicProvider extends BaseLLMProvider {
  name: ProviderName = 'anthropic';
  private client: Anthropic | null = null;
  private model: string;

  constructor(apiKey?: string, model = 'claude-sonnet-4-20250514') {
    super();
    this.model = model;
    if (apiKey) {
      this.client = new Anthropic({ apiKey });
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    this.ensureConfigured();
    const response = await this.client!.messages.create({
      model: this.model,
      temperature: 0.9,
      max_tokens: 8192,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: [{ role: 'user', content: prompt }],
    });

    const block = response.content[0];
    return block.type === 'text' ? block.text : '';
  }

  async *generateStream(prompt: string, systemPrompt?: string): AsyncIterable<string> {
    this.ensureConfigured();
    const stream = this.client!.messages.stream({
      model: this.model,
      temperature: 0.9,
      max_tokens: 8192,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: [{ role: 'user', content: prompt }],
    });

    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield event.delta.text;
      }
    }
  }
}
