import ora from 'ora';
import chalk from 'chalk';
import type { Command } from 'commander';
import { detectAI } from '../core/detector.js';
import { getDefaultProvider, getAvailableProviders, createProvider } from '../utils/config.js';
import { readTextFile, isFilePath, fileExists } from '../utils/file-io.js';
import { displayDetectionResult, displayError } from '../utils/display.js';

interface DetectOptions {
  provider?: string;
  local?: boolean;
  file?: string;
}

export function registerDetectCommand(program: Command): void {
  program
    .command('detect [text...]')
    .description('Detect AI-generated text and show probability score')
    .option('-f, --file <path>', 'Read text from a file')
    .option('-p, --provider <name>', 'LLM provider to use (openai, anthropic, google)')
    .option('-l, --local', 'Use only local analysis (no API calls)')
    .action(async (textParts: string[], options: DetectOptions) => {
      try {
        let text: string;

        if (options.file) {
          if (!(await fileExists(options.file))) {
            return displayError(`File not found: ${options.file}`);
          }
          text = await readTextFile(options.file);
        } else if (textParts.length > 0) {
          const joined = textParts.join(' ');
          if (isFilePath(joined) && await fileExists(joined)) {
            text = await readTextFile(joined);
          } else {
            text = joined;
          }
        } else {
          return displayError(
            'No text provided. Usage: ai-humanizer detect "your text here" or ai-humanizer detect -f file.txt'
          );
        }

        if (text.trim().length < 20) {
          return displayError('Text is too short for meaningful analysis (minimum 20 characters).');
        }

        const spinner = ora({
          text: options.local ? 'Running local analysis...' : 'Analyzing text...',
          spinner: 'dots12',
        }).start();

        let providers: import('../types.js').LLMProvider[] = [];
        if (!options.local) {
          try {
            if (options.provider) {
              const p = createProvider(options.provider as any);
              if (p.isConfigured()) providers = [p];
            } else {
              providers = getAvailableProviders();
            }
          } catch {
            providers = [];
          }
        }

        const result = await detectAI(text, {
          providers,
          skipLLM: options.local,
        });

        spinner.stop();
        displayDetectionResult(result);
      } catch (error) {
        displayError(error instanceof Error ? error.message : 'Detection failed');
      }
    });
}
