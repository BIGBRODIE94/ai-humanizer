import { GoogleGenerativeAI } from '@google/generative-ai';
import { BaseLLMProvider } from './base.js';
import type { ProviderName } from '../types.js';

export class GoogleProvider extends BaseLLMProvider {
  name: ProviderName = 'google';
  private genAI: GoogleGenerativeAI | null = null;
  private model: string;

  constructor(apiKey?: string, model = 'gemini-1.5-flash') {
    super();
    this.model = model;
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  isConfigured(): boolean {
    return this.genAI !== null;
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    this.ensureConfigured();
    const model = this.genAI!.getGenerativeModel({
      model: this.model,
      ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    });

    const result = await model.generateContent(prompt);
    return result.response.text();
  }

  async *generateStream(prompt: string, systemPrompt?: string): AsyncIterable<string> {
    this.ensureConfigured();
    const model = this.genAI!.getGenerativeModel({
      model: this.model,
      ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    });

    const result = await model.generateContentStream(prompt);
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) yield text;
    }
  }
}
