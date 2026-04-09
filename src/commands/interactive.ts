import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import type { StyleArchetype, ProviderName } from '../types.js';
import { detectAI } from '../core/detector.js';
import { humanizeText } from '../core/humanizer.js';
import { getConfig, getAvailableProviders, createProvider, getDefaultProvider } from '../utils/config.js';
import { readTextFile, writeOutputFile, isFilePath, fileExists } from '../utils/file-io.js';
import { displayDetectionResult, displayHumanizationResult, displayError, displayInfo } from '../utils/display.js';
import type { Command } from 'commander';

async function getTextInput(): Promise<string> {
  const { inputMethod } = await inquirer.prompt([{
    type: 'list',
    name: 'inputMethod',
    message: 'How would you like to provide text?',
    choices: [
      { name: 'Type/paste text directly', value: 'direct' },
      { name: 'Read from file', value: 'file' },
    ],
  }]);

  if (inputMethod === 'file') {
    const { filePath } = await inquirer.prompt([{
      type: 'input',
      name: 'filePath',
      message: 'Enter file path:',
      validate: async (input: string) => {
        if (!input.trim()) return 'Please enter a file path';
        if (!(await fileExists(input.trim()))) return 'File not found';
        return true;
      },
    }]);
    return readTextFile(filePath.trim());
  }

  const { text } = await inquirer.prompt([{
    type: 'editor',
    name: 'text',
    message: 'Enter or paste your text (an editor will open):',
    waitForUseInput: false,
  }]);

  return text.trim();
}

async function interactiveLoop(): Promise<void> {
  console.log('\n' + chalk.bold.cyan('╔══════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║') + chalk.bold('    AI Humanizer — Interactive Mode   ') + chalk.bold.cyan('║'));
  console.log(chalk.bold.cyan('╚══════════════════════════════════════╝'));

  const available = getAvailableProviders();
  if (available.length === 0) {
    displayInfo('No LLM providers configured. Only local analysis is available.');
    displayInfo('Run "ai-humanizer config" to set up API keys.\n');
  } else {
    displayInfo(`Available providers: ${available.map((p) => chalk.cyan(p.name)).join(', ')}\n`);
  }

  let running = true;

  while (running) {
    const { action } = await inquirer.prompt([{
      type: 'list',
      name: 'action',
      message: 'What would you like to do?',
      choices: [
        { name: '🔍  Detect AI text', value: 'detect' },
        { name: '✏️   Humanize text', value: 'humanize' },
        { name: '🔄  Detect then Humanize', value: 'both' },
        new inquirer.Separator(),
        { name: '👋  Exit', value: 'exit' },
      ],
    }]);

    if (action === 'exit') {
      console.log(chalk.dim('\nGoodbye!\n'));
      running = false;
      continue;
    }

    const text = await getTextInput();
    if (text.length < 20) {
      displayError('Text too short (minimum 20 characters). Try again.');
      continue;
    }

    if (action === 'detect' || action === 'both') {
      const { useLocal } = available.length > 0
        ? await inquirer.prompt([{
            type: 'confirm',
            name: 'useLocal',
            message: 'Use local analysis only (faster, no API cost)?',
            default: false,
          }])
        : { useLocal: true };

      const spinner = ora('Analyzing text...').start();
      const result = await detectAI(text, {
        providers: useLocal ? [] : available,
        skipLLM: useLocal,
      });
      spinner.stop();
      displayDetectionResult(result);

      if (action === 'detect') continue;
    }

    if (action === 'humanize' || action === 'both') {
      if (available.length === 0) {
        displayError('Humanization requires an LLM provider. Run "ai-humanizer config" first.');
        continue;
      }

      const { style } = await inquirer.prompt([{
        type: 'list',
        name: 'style',
        message: 'Choose writing style:',
        choices: [
          { name: 'Professional — clear, direct, confident', value: 'professional' },
          { name: 'Casual — friendly, conversational, relaxed', value: 'casual' },
          { name: 'Academic — formal, analytical, referenced', value: 'academic' },
          { name: 'Student — earnest, personal, developing', value: 'student' },
        ],
      }]);

      let providerName: ProviderName;
      if (available.length === 1) {
        providerName = available[0].name;
      } else {
        const { selectedProvider } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedProvider',
          message: 'Choose LLM provider:',
          choices: available.map((p) => ({
            name: p.name,
            value: p.name,
          })),
        }]);
        providerName = selectedProvider;
      }

      const provider = createProvider(providerName);
      const spinner = ora('Humanizing text...').start();

      try {
        const result = await humanizeText(text, {
          style: style as StyleArchetype,
          provider,
          onProgress: (event) => {
            if (event.type === 'pass') spinner.text = `Pass ${event.pass}...`;
            if (event.type === 'verification') spinner.text = `AI score: ${event.score}%`;
          },
        });

        spinner.stop();
        displayHumanizationResult(result);

        const { saveToFile } = await inquirer.prompt([{
          type: 'confirm',
          name: 'saveToFile',
          message: 'Save humanized text to a file?',
          default: false,
        }]);

        if (saveToFile) {
          const { outputPath } = await inquirer.prompt([{
            type: 'input',
            name: 'outputPath',
            message: 'Output file path:',
            default: 'humanized-output.txt',
          }]);

          const { writeTextFile } = await import('../utils/file-io.js');
          await writeTextFile(outputPath, result.humanizedText);
          console.log(chalk.green(`  ✔ Saved to ${outputPath}\n`));
        }
      } catch (error) {
        spinner.stop();
        displayError(error instanceof Error ? error.message : 'Humanization failed');
      }
    }
  }
}

export function registerInteractiveCommand(program: Command): void {
  program
    .command('interactive')
    .alias('i')
    .description('Launch interactive guided mode')
    .action(async () => {
      try {
        await interactiveLoop();
      } catch (error) {
        if ((error as any)?.name === 'ExitPromptError') {
          console.log(chalk.dim('\nGoodbye!\n'));
        } else {
          displayError(error instanceof Error ? error.message : 'Interactive mode error');
        }
      }
    });
}
