import ora from 'ora';
import chalk from 'chalk';
import type { Command } from 'commander';
import type { StyleArchetype } from '../types.js';
import { humanizeText } from '../core/humanizer.js';
import { getDefaultProvider, createProvider } from '../utils/config.js';
import { readTextFile, writeOutputFile, isFilePath, fileExists } from '../utils/file-io.js';
import { displayHumanizationResult, displayError, displaySuccess } from '../utils/display.js';

interface HumanizeOptions {
  style?: StyleArchetype;
  provider?: string;
  output?: string;
  passes?: string;
  target?: string;
  file?: string;
  noDiff?: boolean;
}

export function registerHumanizeCommand(program: Command): void {
  program
    .command('humanize [text...]')
    .description('Humanize AI-generated text to make it undetectable')
    .option('-f, --file <path>', 'Read text from a file')
    .option('-s, --style <style>', 'Writing style: casual, academic, professional, student', 'professional')
    .option('-p, --provider <name>', 'LLM provider (openai, anthropic, google)')
    .option('-o, --output <path>', 'Write humanized text to file')
    .option('--passes <number>', 'Maximum rewriting passes', '3')
    .option('--target <number>', 'Target AI score threshold', '20')
    .option('--no-diff', 'Hide diff comparison')
    .action(async (textParts: string[], options: HumanizeOptions) => {
      try {
        let text: string;
        let inputFile: string | undefined;

        if (options.file) {
          if (!(await fileExists(options.file))) {
            return displayError(`File not found: ${options.file}`);
          }
          text = await readTextFile(options.file);
          inputFile = options.file;
        } else if (textParts.length > 0) {
          const joined = textParts.join(' ');
          if (isFilePath(joined) && await fileExists(joined)) {
            text = await readTextFile(joined);
            inputFile = joined;
          } else {
            text = joined;
          }
        } else {
          return displayError(
            'No text provided. Usage: ai-humanizer humanize "your text here" or ai-humanizer humanize -f file.txt'
          );
        }

        if (text.trim().length < 20) {
          return displayError('Text is too short to humanize (minimum 20 characters).');
        }

        const provider = options.provider
          ? createProvider(options.provider as any)
          : getDefaultProvider();

        const spinner = ora({
          text: 'Starting humanization...',
          spinner: 'dots12',
        }).start();

        const result = await humanizeText(text, {
          style: (options.style as StyleArchetype) || 'professional',
          provider,
          maxPasses: parseInt(options.passes ?? '3', 10),
          targetScore: parseInt(options.target ?? '20', 10),
          onProgress: (event) => {
            switch (event.type) {
              case 'detecting':
                spinner.text = event.message;
                break;
              case 'pass':
                spinner.text = `Rewriting pass ${event.pass}...`;
                break;
              case 'verification':
                spinner.text = `Verification: AI score ${event.score}%`;
                break;
              case 'complete':
                spinner.succeed(event.message);
                break;
            }
          },
        });

        spinner.stop();
        displayHumanizationResult(result, options.noDiff !== true);

        if (options.output) {
          await writeOutputFile(options.output, result.humanizedText, '');
          displaySuccess(`Humanized text saved to ${options.output}`);
        } else if (inputFile) {
          const outputPath = await writeOutputFile(inputFile, result.humanizedText);
          displaySuccess(`Humanized text saved to ${outputPath}`);
        }
      } catch (error) {
        displayError(error instanceof Error ? error.message : 'Humanization failed');
      }
    });
}
