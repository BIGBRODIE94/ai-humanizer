export type ProviderName = 'openai' | 'anthropic' | 'google';
export type StyleArchetype = 'casual' | 'academic' | 'professional' | 'student';
export type ConfidenceLevel = 'low' | 'medium' | 'high' | 'very_high';

export interface LLMProvider {
  name: ProviderName;
  isConfigured(): boolean;
  generateText(prompt: string, systemPrompt?: string): Promise<string>;
  generateStream(prompt: string, systemPrompt?: string): AsyncIterable<string>;
}

export interface StatisticalScores {
  perplexity: number;
  burstiness: number;
  vocabularyRichness: number;
  repetitionDensity: number;
  averageSentenceLength: number;
  sentenceLengthVariance: number;
  shannonEntropy: number;
  bigramEntropy: number;
  trigramEntropy: number;
  zipfDeviation: number;
  wordRankConsistency: number;
}

export interface PatternScores {
  hedgingFrequency: number;
  transitionOveruse: number;
  structureUniformity: number;
  passiveVoiceRatio: number;
  clicheScore: number;
  listPatternScore: number;
  paragraphOpenerRepetition: number;
  conjunctionProfile: number;
  sentenceStartDiversity: number;
  pronounChainScore: number;
}

export interface SimilarityScores {
  adjacentSentenceSimilarity: number;
  paragraphCohesionUniformity: number;
  tfidfHomogeneity: number;
  semanticRepetition: number;
}

export interface WindowScores {
  entropyVariance: number;
  readabilityVariance: number;
  complexityVariance: number;
  styleConsistency: number;
  crossChunkScore: number;
}

export interface LinguisticScores {
  readabilityGrade: number;
  readabilityVariance: number;
  avgWordLength: number;
  wordLengthVariance: number;
  contractionRatio: number;
  firstPersonRatio: number;
  questionRatio: number;
  exclamationRatio: number;
  vocabularySophisticationUniformity: number;
}

export interface LLMDetectionResult {
  provider: ProviderName;
  aiProbability: number;
  reasoning: string;
}

export interface AnalysisBreakdown {
  statistical: StatisticalScores;
  patterns: PatternScores;
  similarity: SimilarityScores;
  window: WindowScores;
  linguistic: LinguisticScores;
  llmAnalysis: LLMDetectionResult[];
  layerScores: {
    statistical: number;
    pattern: number;
    similarity: number;
    window: number;
    linguistic: number;
    llm: number;
  };
  layerWeights: {
    statistical: number;
    pattern: number;
    similarity: number;
    window: number;
    linguistic: number;
    llm: number;
  };
}

export interface DetectionResult {
  aiProbability: number;
  confidence: ConfidenceLevel;
  verdict: string;
  breakdown: AnalysisBreakdown;
  suggestions: string[];
  chunkCount: number;
  textLength: number;
  timestamp: string;
}

export interface HumanizationResult {
  originalText: string;
  humanizedText: string;
  style: StyleArchetype;
  provider: ProviderName;
  passes: number;
  preScore: number;
  postScore: number;
  timestamp: string;
}

export interface AppConfig {
  defaultProvider: ProviderName;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  googleApiKey?: string;
  openaiModel: string;
  anthropicModel: string;
  googleModel: string;
  defaultStyle: StyleArchetype;
  maxHumanizationPasses: number;
  targetAiScore: number;
}

export interface BatchResult {
  file: string;
  success: boolean;
  result?: DetectionResult | HumanizationResult;
  error?: string;
}

export interface DiffSegment {
  type: 'added' | 'removed' | 'unchanged';
  value: string;
}

export interface TextChunk {
  text: string;
  index: number;
  startChar: number;
  endChar: number;
}
