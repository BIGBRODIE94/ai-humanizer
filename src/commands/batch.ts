import ora from 'ora';
import chalk from 'chalk';
import Table from 'cli-table3';
import type { Command } from 'commander';
import type { StyleArchetype, BatchResult } from '../types.js';
import { detectAI } from '../core/detector.js';
import { humanizeText } from '../core/humanizer.js';
import { getDefaultProvider, getAvailableProviders, createProvider } from '../utils/config.js';
import { readTextFile, writeOutputFile, findTextFiles } from '../utils/file-io.js';
import { displayError, displaySuccess, displayInfo } from '../utils/display.js';

interface BatchOptions {
  pattern?: string;
  mode: 'detect' | 'humanize';
  style?: StyleArchetype;
  provider?: string;
  local?: boolean;
}

export function registerBatchCommand(program: Command): void {
  program
    .command('batch <directory>')
    .description('Batch process multiple text files')
    .option('-m, --mode <mode>', 'Operation mode: detect or humanize', 'detect')
    .option('--pattern <glob>', 'File name pattern filter (e.g., "*.txt")')
    .option('-s, --style <style>', 'Writing style for humanize mode', 'professional')
    .option('-p, --provider <name>', 'LLM provider')
    .option('-l, --local', 'Local analysis only (detect mode)')
    .action(async (directory: string, options: BatchOptions) => {
      try {
        const files = await findTextFiles(directory, options.pattern);

        if (files.length === 0) {
          return displayError(`No text files found in ${directory}`);
        }

        displayInfo(`Found ${chalk.bold(files.length)} text files in ${directory}`);

        const provider = options.provider
          ? createProvider(options.provider as any)
          : (() => { try { return getDefaultProvider(); } catch { return null; } })();

        const results: BatchResult[] = [];
        const spinner = ora({ spinner: 'dots12' }).start();

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const progress = `[${i + 1}/${files.length}]`;
          spinner.text = `${progress} Processing ${file}...`;

          try {
            const text = await readTextFile(file);

            if (text.trim().length < 20) {
              results.push({ file, success: false, error: 'Too short' });
              continue;
            }

            if (options.mode === 'detect') {
              const providers = options.local || !provider
                ? []
                : [provider];
              const result = await detectAI(text, {
                providers,
                skipLLM: options.local || !provider,
              });
              results.push({ file, success: true, result });
            } else {
              if (!provider) {
                results.push({ file, success: false, error: 'No LLM provider configured' });
                continue;
              }
              const result = await humanizeText(text, {
                style: (options.style as StyleArchetype) || 'professional',
                provider,
              });
              await writeOutputFile(file, result.humanizedText);
              results.push({ file, success: true, result });
            }
          } catch (error) {
            results.push({
              file,
              success: false,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }

        spinner.stop();

        const table = new Table({
          head: options.mode === 'detect'
            ? [chalk.cyan('File'), chalk.cyan('AI Score'), chalk.cyan('Verdict')]
            : [chalk.cyan('File'), chalk.cyan('Before'), chalk.cyan('After'), chalk.cyan('Status')],
          style: { head: [], border: [] },
        });

        for (const r of results) {
          if (!r.success) {
            if (options.mode === 'detect') {
              table.push([r.file, chalk.red('ERR'), chalk.red(r.error ?? 'Failed')]);
            } else {
              table.push([r.file, '-', '-', chalk.red(r.error ?? 'Failed')]);
            }
          } else if (options.mode === 'detect' && r.result && 'aiProbability' in r.result) {
            const det = r.result;
            const scoreStr = det.aiProbability >= 60
              ? chalk.red(`${det.aiProbability}%`)
              : det.aiProbability >= 35
                ? chalk.yellow(`${det.aiProbability}%`)
                : chalk.green(`${det.aiProbability}%`);
            table.push([r.file, scoreStr, det.verdict]);
          } else if (r.result && 'humanizedText' in r.result) {
            const hum = r.result;
            table.push([
              r.file,
              chalk.red(`${hum.preScore}%`),
              chalk.green(`${hum.postScore}%`),
              chalk.green('✔'),
            ]);
          }
        }

        console.log('\n' + table.toString());

        const succeeded = results.filter((r) => r.success).length;
        const failed = results.length - succeeded;
        console.log();
        displaySuccess(`Processed ${succeeded}/${results.length} files${failed > 0 ? ` (${failed} failed)` : ''}`);
      } catch (error) {
        displayError(error instanceof Error ? error.message : 'Batch processing failed');
      }
    });
}
