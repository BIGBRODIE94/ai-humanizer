import type { LLMProvider, StyleArchetype } from '../types.js';
import {
  getHumanizationPrompt,
  getStructureBreakingPrompt,
  getImperfectionPrompt,
  getVerificationPrompt,
} from './prompts.js';
import { replaceAIVocabulary, injectStyleMarkers } from './style-injector.js';

export interface RewriteOptions {
  style: StyleArchetype;
  maxPasses: number;
  targetScore: number;
  onPass?: (pass: number, text: string) => void;
  onVerification?: (score: number, issues: string[]) => void;
  onChunk?: (chunkIndex: number, totalChunks: number) => void;
}

const CHUNK_SIZE = 4000; // characters per chunk for humanization

function splitIntoChunks(text: string): string[] {
  if (text.length <= CHUNK_SIZE) return [text];

  const chunks: string[] = [];
  const paragraphs = text.split(/\n\s*\n/);
  let current = '';

  for (const para of paragraphs) {
    if (current.length + para.length + 2 > CHUNK_SIZE && current.length > 200) {
      chunks.push(current.trim());
      current = para;
    } else {
      current += (current ? '\n\n' : '') + para;
    }
  }

  if (current.trim().length > 50) {
    chunks.push(current.trim());
  }

  // If we still have chunks larger than CHUNK_SIZE, split by sentences
  const finalChunks: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= CHUNK_SIZE * 1.5) {
      finalChunks.push(chunk);
    } else {
      const sentences = chunk.split(/(?<=[.!?])\s+/);
      let subChunk = '';
      for (const sentence of sentences) {
        if (subChunk.length + sentence.length + 1 > CHUNK_SIZE && subChunk.length > 200) {
          finalChunks.push(subChunk.trim());
          subChunk = sentence;
        } else {
          subChunk += (subChunk ? ' ' : '') + sentence;
        }
      }
      if (subChunk.trim().length > 20) finalChunks.push(subChunk.trim());
    }
  }

  return finalChunks;
}

async function verifyText(
  provider: LLMProvider,
  text: string
): Promise<{ score: number; issues: string[] }> {
  try {
    const truncated = text.length > 6000 ? text.substring(0, 6000) : text;
    const response = await provider.generateText(
      `Analyze this text:\n\n---\n${truncated}\n---`,
      getVerificationPrompt()
    );
    const jsonMatch = response.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        score: Math.max(0, Math.min(100, Number(parsed.score) || 50)),
        issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [],
      };
    }
  } catch {
    // best-effort
  }
  return { score: 50, issues: [] };
}

async function processChunk(
  provider: LLMProvider,
  chunk: string,
  style: StyleArchetype,
  maxPasses: number,
  targetScore: number,
): Promise<{ result: string; passes: number; finalScore: number }> {
  // Pre-process locally
  let current = replaceAIVocabulary(chunk);
  current = injectStyleMarkers(current, style);

  // Pass 1: Structure breaking
  current = await provider.generateText(
    `Restructure this text:\n\n---\n${current}\n---`,
    getStructureBreakingPrompt()
  );

  // Pass 2: Main humanization rewrite
  current = await provider.generateText(current, getHumanizationPrompt(style));

  let verification = await verifyText(provider, current);
  let passCount = 2;

  while (verification.score > targetScore && passCount < maxPasses + 1) {
    passCount++;
    const issueContext = verification.issues.length > 0
      ? `\n\nThe text still has these AI-detection issues: ${verification.issues.join(', ')}. Fix them.`
      : '';
    current = await provider.generateText(
      `Add natural human imperfections to this text:${issueContext}\n\n---\n${current}\n---`,
      getImperfectionPrompt()
    );
    verification = await verifyText(provider, current);
  }

  current = replaceAIVocabulary(current);

  return { result: current, passes: passCount, finalScore: verification.score };
}

export async function rewriteText(
  provider: LLMProvider,
  text: string,
  options: RewriteOptions
): Promise<{ result: string; passes: number; finalScore: number }> {
  const { style, maxPasses, targetScore, onPass, onVerification, onChunk } = options;

  const chunks = splitIntoChunks(text);

  if (chunks.length === 1) {
    // Small text: process as single piece
    let current = replaceAIVocabulary(text);
    current = injectStyleMarkers(current, style);

    const structurePrompt = getStructureBreakingPrompt();
    current = await provider.generateText(
      `Restructure this text:\n\n---\n${current}\n---`,
      structurePrompt
    );
    onPass?.(1, current);

    const humanizePrompt = getHumanizationPrompt(style);
    current = await provider.generateText(current, humanizePrompt);
    onPass?.(2, current);

    let verification = await verifyText(provider, current);
    onVerification?.(verification.score, verification.issues);
    let passCount = 2;

    while (verification.score > targetScore && passCount < maxPasses + 1) {
      passCount++;
      const issueContext = verification.issues.length > 0
        ? `\n\nThe text still has these AI-detection issues: ${verification.issues.join(', ')}. Fix them.`
        : '';
      current = await provider.generateText(
        `Add natural human imperfections to this text:${issueContext}\n\n---\n${current}\n---`,
        getImperfectionPrompt()
      );
      onPass?.(passCount, current);
      verification = await verifyText(provider, current);
      onVerification?.(verification.score, verification.issues);
    }

    current = replaceAIVocabulary(current);
    return { result: current, passes: passCount, finalScore: verification.score };
  }

  // Large text: process each chunk independently
  const results: string[] = [];
  let totalPasses = 0;
  let maxFinalScore = 0;

  for (let i = 0; i < chunks.length; i++) {
    onChunk?.(i + 1, chunks.length);
    onPass?.(i + 1, `Processing chunk ${i + 1}/${chunks.length}...`);

    const chunkResult = await processChunk(
      provider, chunks[i], style, maxPasses, targetScore
    );

    results.push(chunkResult.result);
    totalPasses = Math.max(totalPasses, chunkResult.passes);
    maxFinalScore = Math.max(maxFinalScore, chunkResult.finalScore);
  }

  const combined = results.join('\n\n');

  // Final verification on the full combined text
  const finalVerification = await verifyText(provider, combined);
  onVerification?.(finalVerification.score, finalVerification.issues);

  return {
    result: combined,
    passes: totalPasses,
    finalScore: Math.max(maxFinalScore, finalVerification.score),
  };
}

export async function* rewriteTextStream(
  provider: LLMProvider,
  text: string,
  style: StyleArchetype
): AsyncIterable<string> {
  let preprocessed = replaceAIVocabulary(text);
  preprocessed = injectStyleMarkers(preprocessed, style);
  const humanizePrompt = getHumanizationPrompt(style);
  for await (const chunk of provider.generateStream(preprocessed, humanizePrompt)) {
    yield chunk;
  }
}
