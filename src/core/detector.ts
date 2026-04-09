import type { DetectionResult, LLMDetectionResult, LLMProvider } from '../types.js';
import { analyzeStatistical } from '../analysis/statistical.js';
import { analyzePatterns } from '../analysis/patterns.js';
import { analyzeSimilarity } from '../analysis/similarity.js';
import { analyzeLinguistic } from '../analysis/linguistic.js';
import { analyzeWindows } from '../analysis/window.js';
import { computeCompositeScore, getVerdict, getSuggestions } from './scorer.js';

const DETECTION_SYSTEM_PROMPT = `You are an expert AI text detection system with knowledge of how GPT, Claude, Gemini, and other LLMs generate text. Your task is to determine the probability that the given text was AI-generated.

Analyze these specific signals:
1. Sentence length uniformity (AI keeps sentences similar length)
2. Vocabulary predictability (AI uses common collocations)
3. Transition word overuse (However, Furthermore, Additionally at sentence starts)
4. Hedging phrases (It is important to note, It should be noted)
5. AI-specific vocabulary (delve, tapestry, landscape, multifaceted, paradigm, robust)
6. Lack of contractions, colloquialisms, personal voice
7. Paragraph structure symmetry (AI makes all paragraphs similar size)
8. Semantic repetition (same idea rephrased multiple times)
9. Overly formal/academic vocabulary for the topic
10. Perfect logical flow without human-like tangents or asides

Be STRICT. Most AI text scores 70-95%. Genuine human text scores 5-30%.

Respond in this EXACT JSON format only (no other text):
{"aiProbability": <number 0-100>, "reasoning": "<brief explanation>"}`;

async function llmDetect(
  provider: LLMProvider,
  text: string
): Promise<LLMDetectionResult> {
  const truncated = text.length > 8000 ? text.substring(0, 8000) + '\n\n[text truncated]' : text;
  const prompt = `Analyze this text and determine the probability it was AI-generated:\n\n---\n${truncated}\n---`;

  try {
    const response = await provider.generateText(prompt, DETECTION_SYSTEM_PROMPT);
    const jsonMatch = response.match(/\{[\s\S]*?\}/);
    if (!jsonMatch) {
      return { provider: provider.name, aiProbability: 50, reasoning: 'Failed to parse response' };
    }
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      provider: provider.name,
      aiProbability: Math.max(0, Math.min(100, Number(parsed.aiProbability) || 50)),
      reasoning: String(parsed.reasoning || 'No reasoning provided'),
    };
  } catch (error) {
    return {
      provider: provider.name,
      aiProbability: 50,
      reasoning: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

export interface DetectOptions {
  providers?: LLMProvider[];
  skipLLM?: boolean;
}

export async function detectAI(
  text: string,
  options: DetectOptions = {}
): Promise<DetectionResult> {
  const { providers = [], skipLLM = false } = options;

  const statistical = analyzeStatistical(text);
  const patterns = analyzePatterns(text);
  const similarity = analyzeSimilarity(text);
  const linguistic = analyzeLinguistic(text);
  const window = analyzeWindows(text);

  let llmResults: LLMDetectionResult[] = [];
  if (!skipLLM && providers.length > 0) {
    llmResults = await Promise.all(providers.map((p) => llmDetect(p, text)));
  }

  const { score, confidence, breakdown } = computeCompositeScore(
    statistical, patterns, similarity, window, linguistic, llmResults
  );

  return {
    aiProbability: score,
    confidence,
    verdict: getVerdict(score),
    breakdown,
    suggestions: getSuggestions(score, breakdown),
    chunkCount: Math.ceil(text.length / 2000),
    textLength: text.length,
    timestamp: new Date().toISOString(),
  };
}
