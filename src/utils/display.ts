import chalk from 'chalk';
import Table from 'cli-table3';
import type { DetectionResult, HumanizationResult, ConfidenceLevel } from '../types.js';
import { generateColorDiff, generateDiffStats } from './diff.js';

function scoreColor(score: number): typeof chalk {
  if (score >= 80) return chalk.red.bold;
  if (score >= 60) return chalk.redBright;
  if (score >= 40) return chalk.yellow;
  if (score >= 20) return chalk.green;
  return chalk.greenBright.bold;
}

function scoreBar(score: number, width = 30): string {
  const filled = Math.round((score / 100) * width);
  const empty = width - filled;
  const color = scoreColor(score);
  return color('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
}

function confidenceLabel(level: ConfidenceLevel): string {
  const map: Record<ConfidenceLevel, string> = {
    low: chalk.yellow('● Low'),
    medium: chalk.blue('●● Medium'),
    high: chalk.green('●●● High'),
    very_high: chalk.greenBright.bold('●●●● Very High'),
  };
  return map[level];
}

function fmtScore(val: number): string {
  const color = scoreColor(val);
  return color(`${val.toFixed(1)}%`);
}

export function displayDetectionResult(result: DetectionResult): void {
  const color = scoreColor(result.aiProbability);

  console.log('\n' + chalk.bold.underline('AI Detection Results'));
  console.log();
  console.log(`  AI Probability:  ${scoreBar(result.aiProbability)} ${color(`${result.aiProbability}%`)}`);
  console.log(`  Confidence:      ${confidenceLabel(result.confidence)}`);
  console.log(`  Verdict:         ${chalk.bold(result.verdict)}`);
  console.log(`  Text Length:     ${chalk.dim(result.textLength + ' chars')}  Chunks: ${chalk.dim(String(result.chunkCount))}`);
  console.log();

  const { statistical: s, patterns: p, similarity: sim, window: w, linguistic: l, layerScores: ls, layerWeights: lw } = result.breakdown;

  const table = new Table({
    head: [chalk.cyan('Layer / Metric'), chalk.cyan('Score'), chalk.cyan('Weight')],
    colWidths: [42, 12, 10],
    style: { head: [], border: [] },
  });

  table.push(
    [chalk.bold('1. Statistical Analysis'), fmtScore(ls.statistical), `${(lw.statistical * 100).toFixed(0)}%`],
    ['  Perplexity (char+word entropy)', fmtScore(s.perplexity), ''],
    ['  Burstiness (sentence length CV)', fmtScore(s.burstiness), ''],
    ['  Shannon Entropy', fmtScore(s.shannonEntropy), ''],
    ['  Bigram Entropy', fmtScore(s.bigramEntropy), ''],
    ['  Trigram Entropy', fmtScore(s.trigramEntropy), ''],
    ['  Zipf\'s Law Deviation', fmtScore(s.zipfDeviation), ''],
    ['  Vocabulary Richness (TTR+hapax)', fmtScore(s.vocabularyRichness), ''],
    ['  Repetition Density (3+4-gram)', fmtScore(s.repetitionDensity), ''],
    ['  Word Rank Consistency', fmtScore(s.wordRankConsistency), ''],
    [chalk.bold('2. Pattern Analysis'), fmtScore(ls.pattern), `${(lw.pattern * 100).toFixed(0)}%`],
    ['  Hedging/Filler Phrases', fmtScore(p.hedgingFrequency), ''],
    ['  Transition Word Overuse', fmtScore(p.transitionOveruse), ''],
    ['  Structure Uniformity', fmtScore(p.structureUniformity), ''],
    ['  Passive Voice Ratio', fmtScore(p.passiveVoiceRatio), ''],
    ['  AI Clichés', fmtScore(p.clicheScore), ''],
    ['  Paragraph Opener Repetition', fmtScore(p.paragraphOpenerRepetition), ''],
    ['  Sentence Start Diversity', fmtScore(p.sentenceStartDiversity), ''],
    ['  Conjunction Profile', fmtScore(p.conjunctionProfile), ''],
    ['  Pronoun Chain Score', fmtScore(p.pronounChainScore), ''],
    [chalk.bold('3. Similarity Analysis (TF-IDF)'), fmtScore(ls.similarity), `${(lw.similarity * 100).toFixed(0)}%`],
    ['  Adjacent Sentence Similarity', fmtScore(sim.adjacentSentenceSimilarity), ''],
    ['  Paragraph Cohesion Uniformity', fmtScore(sim.paragraphCohesionUniformity), ''],
    ['  TF-IDF Homogeneity', fmtScore(sim.tfidfHomogeneity), ''],
    ['  Semantic Repetition', fmtScore(sim.semanticRepetition), ''],
    [chalk.bold('4. Window Analysis (cross-chunk)'), fmtScore(ls.window), `${(lw.window * 100).toFixed(0)}%`],
    ['  Entropy Variance', fmtScore(w.entropyVariance), ''],
    ['  Readability Variance', fmtScore(w.readabilityVariance), ''],
    ['  Complexity Variance', fmtScore(w.complexityVariance), ''],
    ['  Style Consistency', fmtScore(w.styleConsistency), ''],
    ['  Cross-Chunk Score', fmtScore(w.crossChunkScore), ''],
    [chalk.bold('5. Linguistic Analysis'), fmtScore(ls.linguistic), `${(lw.linguistic * 100).toFixed(0)}%`],
    ['  Readability Grade', chalk.dim(`${l.readabilityGrade.toFixed(1)}`), ''],
    ['  Readability Variance', fmtScore(l.readabilityVariance), ''],
    ['  Word Length Variance', fmtScore(l.wordLengthVariance), ''],
    ['  Vocab Sophistication Uniformity', fmtScore(l.vocabularySophisticationUniformity), ''],
    ['  Contraction Ratio', chalk.dim(`${(l.contractionRatio * 100).toFixed(2)}%`), ''],
    ['  First-Person Ratio', chalk.dim(`${(l.firstPersonRatio * 100).toFixed(2)}%`), ''],
  );

  if (result.breakdown.llmAnalysis.length > 0) {
    table.push([chalk.bold('6. LLM Analysis'), fmtScore(ls.llm), `${(lw.llm * 100).toFixed(0)}%`]);
    for (const llm of result.breakdown.llmAnalysis) {
      table.push([`  ${llm.provider}: ${chalk.dim(llm.reasoning.substring(0, 50))}`, fmtScore(llm.aiProbability), '']);
    }
  }

  console.log(table.toString());

  if (result.suggestions.length > 0) {
    console.log('\n' + chalk.bold.underline('Suggestions to Humanize'));
    for (const suggestion of result.suggestions) {
      console.log(`  ${chalk.yellow('→')} ${suggestion}`);
    }
  }
  console.log();
}

export function displayHumanizationResult(result: HumanizationResult, showDiff = true): void {
  const preColor = scoreColor(result.preScore);
  const postColor = scoreColor(result.postScore);
  const improvement = result.preScore - result.postScore;

  console.log('\n' + chalk.bold.underline('Humanization Results'));
  console.log();
  console.log(`  Style:      ${chalk.cyan(result.style)}`);
  console.log(`  Provider:   ${chalk.cyan(result.provider)}`);
  console.log(`  Passes:     ${chalk.cyan(String(result.passes))}`);
  console.log();
  console.log(`  Before:     ${scoreBar(result.preScore)} ${preColor(`${result.preScore}%`)}`);
  console.log(`  After:      ${scoreBar(result.postScore)} ${postColor(`${result.postScore}%`)}`);
  console.log(`  Improvement: ${chalk.greenBright.bold(`↓ ${improvement.toFixed(1)} points`)}`);

  if (showDiff) {
    const stats = generateDiffStats(result.originalText, result.humanizedText);
    console.log();
    console.log(chalk.bold.underline('Changes'));
    console.log(`  Words added: ${chalk.green(`+${stats.added}`)}  removed: ${chalk.red(`-${stats.removed}`)}  unchanged: ${chalk.dim(String(stats.unchanged))}  (${stats.changePercent}% modified)`);
    console.log();
    console.log(chalk.dim('─'.repeat(60)));
    console.log(generateColorDiff(result.originalText, result.humanizedText));
    console.log(chalk.dim('─'.repeat(60)));
  }

  console.log();
  console.log(chalk.bold.underline('Humanized Text'));
  console.log();
  console.log(result.humanizedText);
  console.log();
}

export function displayError(message: string): void {
  console.error(`\n  ${chalk.red.bold('✖')} ${chalk.red(message)}\n`);
}

export function displaySuccess(message: string): void {
  console.log(`\n  ${chalk.green.bold('✔')} ${chalk.green(message)}\n`);
}

export function displayInfo(message: string): void {
  console.log(`  ${chalk.blue('ℹ')} ${message}`);
}
