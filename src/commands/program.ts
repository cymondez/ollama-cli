import { Command, Option } from 'commander';
import { normalizeArgv } from '../core/argv.js';
import { loadConfig, saveConfig } from '../config/store.js';
import { createI18n, detectLocale, localeFromArgv } from '../i18n/index.js';
import { registerConfigCommand } from './config.js';
import { registerModelCommands } from './models.js';
import { registerServiceCommands } from './service.js';
import type { CliContext } from '../core/types.js';

export function createProgram(context: CliContext = {}): Command {
  const configPath = context.configPath;
  const config = context.config || loadConfig(configPath);
  const i18n = createI18n(context.locale || 'en');
  const s = i18n.strings;

  const program = new Command();

  program
    .name('ollama-cli')
    .description(s.rootDescription)
    .usage(s.usage)
    .showHelpAfterError()
    .helpOption('-h, --help', s.options.help)
    .addHelpCommand('help [command]', s.options.help)
    .addOption(
      new Option('--instance <name>', s.instanceOption).hideHelp(),
    )
    .option('--lang <locale>', s.langOption)
    .addHelpText('after', `\n${s.examples}\n`);

  registerModelCommands(program, config, context, i18n);
  registerServiceCommands(program, config, context, i18n);
  registerConfigCommand(program, context, i18n);

  return program;
}

export async function runCli(argv: string[] = process.argv, context: CliContext = {}): Promise<void> {
  const configPath = context.configPath;
  const config = context.config || loadConfig(configPath);
  const explicitLocale = localeFromArgv(argv);
  const locale = context.locale || detectLocale(argv, process.env, config.language);

  if (!context.locale && explicitLocale && config.language !== explicitLocale) {
    config.language = explicitLocale;
    saveConfig(config, configPath);
  }

  const program = createProgram({
    ...context,
    config,
    configPath,
    locale,
  });
  const rewrittenArgv = normalizeArgv(argv, config);

  await program.parseAsync(rewrittenArgv);
}
