import type {
  HumanizationResult,
  LLMProvider,
  StyleArchetype,
  ProviderName,
} from '../types.js';
import { detectAI } from './detector.js';
import { rewriteText } from '../strategies/rewriter.js';
import { getConfig } from '../utils/config.js';

export interface HumanizeOptions {
  style?: StyleArchetype;
  provider: LLMProvider;
  maxPasses?: number;
  targetScore?: number;
  onProgress?: (event: ProgressEvent) => void;
}

export type ProgressEvent =
  | { type: 'detecting'; message: string }
  | { type: 'pass'; pass: number; message: string }
  | { type: 'verification'; score: number; issues: string[] }
  | { type: 'complete'; message: string };

export async function humanizeText(
  text: string,
  options: HumanizeOptions
): Promise<HumanizationResult> {
  const config = getConfig();
  const {
    style = config.defaultStyle,
    provider,
    maxPasses = config.maxHumanizationPasses,
    targetScore = config.targetAiScore,
    onProgress,
  } = options;

  onProgress?.({ type: 'detecting', message: 'Analyzing original text...' });

  const preDetection = await detectAI(text, { skipLLM: true });
  const preScore = preDetection.aiProbability;

  onProgress?.({
    type: 'detecting',
    message: `Original AI score: ${preScore}% — starting humanization`,
  });

  const { result, passes, finalScore } = await rewriteText(provider, text, {
    style,
    maxPasses,
    targetScore,
    onPass: (pass, _currentText) => {
      onProgress?.({
        type: 'pass',
        pass,
        message: `Pass ${pass} complete`,
      });
    },
    onVerification: (score, issues) => {
      onProgress?.({ type: 'verification', score, issues });
    },
  });

  const postDetection = await detectAI(result, { skipLLM: true });
  const postScore = postDetection.aiProbability;

  onProgress?.({
    type: 'complete',
    message: `Humanization complete: ${preScore}% → ${postScore}% AI score in ${passes} passes`,
  });

  return {
    originalText: text,
    humanizedText: result,
    style,
    provider: provider.name,
    passes,
    preScore,
    postScore,
    timestamp: new Date().toISOString(),
  };
}
