import { diffWords } from 'diff';
import chalk from 'chalk';

export function generateColorDiff(original: string, modified: string): string {
  const changes = diffWords(original, modified);
  let output = '';

  for (const change of changes) {
    if (change.added) {
      output += chalk.green.bold(change.value);
    } else if (change.removed) {
      output += chalk.red.strikethrough(change.value);
    } else {
      output += chalk.dim(change.value);
    }
  }

  return output;
}

export function generateDiffStats(original: string, modified: string): {
  added: number;
  removed: number;
  unchanged: number;
  changePercent: number;
} {
  const changes = diffWords(original, modified);
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  for (const change of changes) {
    const words = change.value.split(/\s+/).filter(Boolean).length;
    if (change.added) added += words;
    else if (change.removed) removed += words;
    else unchanged += words;
  }

  const total = added + removed + unchanged;
  const changePercent = total > 0
    ? Math.round(((added + removed) / (total)) * 100)
    : 0;

  return { added, removed, unchanged, changePercent };
}
