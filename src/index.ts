#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { registerDetectCommand } from './commands/detect.js';
import { registerHumanizeCommand } from './commands/humanize.js';
import { registerBatchCommand } from './commands/batch.js';
import { registerInteractiveCommand } from './commands/interactive.js';
import {
  getConfig,
  setConfig,
  getAvailableProviders,
  clearConfig,
} from './utils/config.js';
import { displayInfo, displaySuccess, displayError } from './utils/display.js';
import type { ProviderName, StyleArchetype } from './types.js';

const program = new Command();

program
  .name('ai-humanizer')
  .description(
    chalk.bold('Advanced AI Text Detection & Humanization Tool') +
    '\n\n  Detect AI-generated text with multi-layer analysis and rewrite it\n  to be 100% undetectable using multi-LLM humanization.'
  )
  .version('1.0.0');

registerDetectCommand(program);
registerHumanizeCommand(program);
registerBatchCommand(program);
registerInteractiveCommand(program);

program
  .command('config')
  .description('Configure API keys, default provider, and preferences')
  .option('--show', 'Show current configuration')
  .option('--reset', 'Reset all configuration to defaults')
  .action(async (options) => {
    if (options.show) {
      const config = getConfig();
      const available = getAvailableProviders();

      console.log('\n' + chalk.bold.underline('Current Configuration'));
      console.log();
      console.log(`  Default Provider:   ${chalk.cyan(config.defaultProvider)}`);
      console.log(`  Default Style:      ${chalk.cyan(config.defaultStyle)}`);
      console.log(`  Max Passes:         ${chalk.cyan(String(config.maxHumanizationPasses))}`);
      console.log(`  Target AI Score:    ${chalk.cyan(config.targetAiScore + '%')}`);
      console.log();
      console.log(`  OpenAI Key:         ${config.openaiApiKey ? chalk.green('✔ configured') : chalk.red('✖ not set')}`);
      console.log(`  OpenAI Model:       ${chalk.dim(config.openaiModel)}`);
      console.log(`  Anthropic Key:      ${config.anthropicApiKey ? chalk.green('✔ configured') : chalk.red('✖ not set')}`);
      console.log(`  Anthropic Model:    ${chalk.dim(config.anthropicModel)}`);
      console.log(`  Google Key:         ${config.googleApiKey ? chalk.green('✔ configured') : chalk.red('✖ not set')}`);
      console.log(`  Google Model:       ${chalk.dim(config.googleModel)}`);
      console.log();
      console.log(`  Active Providers:   ${available.length > 0 ? available.map((p) => chalk.green(p.name)).join(', ') : chalk.red('none')}`);
      console.log();
      return;
    }

    if (options.reset) {
      clearConfig();
      displaySuccess('Configuration reset to defaults.');
      return;
    }

    try {
      const answers = await inquirer.prompt([
        {
          type: 'list',
          name: 'defaultProvider',
          message: 'Default LLM provider:',
          choices: ['openai', 'anthropic', 'google'],
          default: getConfig().defaultProvider,
        },
        {
          type: 'password',
          name: 'openaiApiKey',
          message: 'OpenAI API key (leave blank to skip):',
          mask: '*',
        },
        {
          type: 'password',
          name: 'anthropicApiKey',
          message: 'Anthropic API key (leave blank to skip):',
          mask: '*',
        },
        {
          type: 'password',
          name: 'googleApiKey',
          message: 'Google API key (leave blank to skip):',
          mask: '*',
        },
        {
          type: 'list',
          name: 'defaultStyle',
          message: 'Default humanization style:',
          choices: ['professional', 'casual', 'academic', 'student'],
          default: getConfig().defaultStyle,
        },
        {
          type: 'number',
          name: 'maxPasses',
          message: 'Maximum humanization passes (1-10):',
          default: getConfig().maxHumanizationPasses,
          validate: (v: number) => v >= 1 && v <= 10 ? true : 'Must be 1-10',
        },
        {
          type: 'number',
          name: 'targetScore',
          message: 'Target AI score threshold (0-50):',
          default: getConfig().targetAiScore,
          validate: (v: number) => v >= 0 && v <= 50 ? true : 'Must be 0-50',
        },
      ]);

      setConfig('defaultProvider', answers.defaultProvider as ProviderName);
      setConfig('defaultStyle', answers.defaultStyle as StyleArchetype);
      setConfig('maxHumanizationPasses', answers.maxPasses);
      setConfig('targetAiScore', answers.targetScore);

      if (answers.openaiApiKey) setConfig('openaiApiKey', answers.openaiApiKey);
      if (answers.anthropicApiKey) setConfig('anthropicApiKey', answers.anthropicApiKey);
      if (answers.googleApiKey) setConfig('googleApiKey', answers.googleApiKey);

      displaySuccess('Configuration saved successfully.');

      const available = getAvailableProviders();
      if (available.length > 0) {
        displayInfo(`Active providers: ${available.map((p) => chalk.green(p.name)).join(', ')}`);
      } else {
        displayInfo(
          'No providers configured yet. Set API keys via environment variables (.env) or re-run config.'
        );
      }
    } catch (error) {
      if ((error as any)?.name === 'ExitPromptError') {
        console.log(chalk.dim('\nConfig cancelled.\n'));
      } else {
        displayError(error instanceof Error ? error.message : 'Configuration failed');
      }
    }
  });

program.parse();
