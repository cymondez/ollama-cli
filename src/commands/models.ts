import type { Command } from 'commander';
import { resolveInstance } from '../config/instances.js';
import { createOllamaClient } from '../ollama/client.js';
import { formatModelList, formatRunningModels } from '../ui/formatters.js';
import { outputJsonOrText } from './output.js';
import type { CliContext, OllamaCliConfig, OutputOptions } from '../core/types.js';
import type { createI18n } from '../i18n/index.js';

type I18n = ReturnType<typeof createI18n>;

export function registerModelCommands(program: Command, config: OllamaCliConfig, context: CliContext, i18n: I18n): void {
  const s = i18n.strings;

  program
    .command('ps')
    .description(s.commands.ps)
    .helpOption('-h, --help', s.options.help)
    .option('--json', s.options.json)
    .option('--no-header', s.options.noHeader)
    .action(async (options: OutputOptions, command: Command) => {
      const { instance: instanceName } = command.optsWithGlobals<{ instance?: string }>();
      const instance = resolveInstance(config, instanceName);
      const client = createOllamaClient(instance, { fetch: context.fetch });
      const response = await client.listRunningModels();
      outputJsonOrText(response, formatRunningModels, options);
    });

  program
    .command('ls')
    .alias('list')
    .description(s.commands.ls)
    .helpOption('-h, --help', s.options.help)
    .option('--json', s.options.json)
    .option('--no-header', s.options.noHeader)
    .action(async (options: OutputOptions, command: Command) => {
      const { instance: instanceName } = command.optsWithGlobals<{ instance?: string }>();
      const instance = resolveInstance(config, instanceName);
      const client = createOllamaClient(instance, { fetch: context.fetch });
      const response = await client.listModels();
      outputJsonOrText(response, formatModelList, options);
    });
}
