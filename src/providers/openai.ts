import OpenAI from 'openai';
import { BaseLLMProvider } from './base.js';
import type { ProviderName } from '../types.js';

export class OpenAIProvider extends BaseLLMProvider {
  name: ProviderName = 'openai';
  private client: OpenAI | null = null;
  private model: string;

  constructor(apiKey?: string, model = 'gpt-4o-mini') {
    super();
    this.model = model;
    if (apiKey) {
      this.client = new OpenAI({ apiKey });
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    this.ensureConfigured();
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await this.client!.chat.completions.create({
      model: this.model,
      messages,
      temperature: 0.9,
      presence_penalty: 0.2,
      frequency_penalty: 0.3,
      max_tokens: 16384,
    });

    return response.choices[0]?.message?.content ?? '';
  }

  async *generateStream(prompt: string, systemPrompt?: string): AsyncIterable<string> {
    this.ensureConfigured();
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const stream = await this.client!.chat.completions.create({
      model: this.model,
      messages,
      temperature: 0.9,
      presence_penalty: 0.2,
      frequency_penalty: 0.3,
      max_tokens: 16384,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) yield content;
    }
  }
}
