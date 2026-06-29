import type { Command } from 'commander';
import { CliError } from '../core/errors.js';
import type { CliContext, Locale, OllamaCliConfig, OutputOptions } from '../core/types.js';
import { assertValidInstanceUrl, validateInstanceName } from '../config/instances.js';
import { loadConfig, saveConfig } from '../config/store.js';
import { testOllamaUrl } from '../ollama/client.js';
import { formatInstances } from '../ui/formatters.js';
import { promptForConfigAdd, promptForConfigRemove, promptForSelection } from '../ui/prompts.js';
import { outputJsonOrText } from './output.js';
import { normalizeLocale } from '../i18n/index.js';
import type { createI18n } from '../i18n/index.js';

type I18n = ReturnType<typeof createI18n>;
const LANGUAGE_OPTIONS: Locale[] = ['zh-TW', 'en', 'ja'];

function assertInstanceDoesNotExist(config: OllamaCliConfig, name: string, message: (name: string) => string): void {
  if (config.instances[name]) {
    throw new CliError(message(name));
  }
}

function assertInstanceExists(config: OllamaCliConfig, name: string, message: (name: string) => string): void {
  if (!config.instances[name]) {
    throw new CliError(message(name));
  }
}

export function registerConfigCommand(program: Command, context: CliContext, i18n: I18n): void {
  const s = i18n.strings;
  const configPath = context.configPath;

  const configCmd = program
    .command('config')
    .helpOption('-h, --help', s.options.help)
    .addHelpCommand('help [command]', s.options.help)
    .description(s.commands.config);

  configCmd
    .command('add')
    .description(s.commands.configAdd)
    .helpOption('-h, --help', s.options.help)
    .argument('[name]', s.args.name)
    .option('--url <url>', s.options.url)
    .option('--ignore-test', s.options.ignoreTest)
    .action(async (nameArg: string | undefined, options: { url?: string; ignoreTest?: boolean }) => {
      let nextName = nameArg;
      let nextUrl = options.url;

      if (!nextName || !nextUrl || !options.ignoreTest) {
        const prompted = await promptForConfigAdd({
          name: nextName,
          url: nextUrl,
          ignoreTest: options.ignoreTest,
          messages: s.prompts,
          promptAdapter: context.promptAdapter,
          validateName(name) {
            validateInstanceName(name);
            assertInstanceDoesNotExist(loadConfig(configPath), name, s.output.instanceAlreadyExists);
          },
          testUrl: (url) => testOllamaUrl(url, { fetch: context.fetch }),
          urlTestFailedMessage: s.output.urlTestFailed,
        });
        nextName = prompted.name;
        nextUrl = prompted.url;
      }

      if (!nextName || !nextUrl) {
        throw new CliError(s.output.missingAdd);
      }

      validateInstanceName(nextName);
      assertValidInstanceUrl(nextUrl);

      const latestConfig = loadConfig(configPath);
      assertInstanceDoesNotExist(latestConfig, nextName, s.output.instanceAlreadyExists);
      latestConfig.instances[nextName] = { url: nextUrl };
      saveConfig(latestConfig, configPath);

      console.log(s.output.added(nextName, nextUrl));
    });

  configCmd
    .command('modify')
    .alias('m')
    .description(s.commands.configModify)
    .helpOption('-h, --help', s.options.help)
    .argument('[name]', s.args.name)
    .option('--url <url>', s.options.url)
    .option('--ignore-test', s.options.ignoreTest)
    .action(async (nameArg: string | undefined, options: { url?: string; ignoreTest?: boolean }) => {
      let nextName = nameArg;
      let nextUrl = options.url;
      let existingUrl: string | undefined;

      if (nextName) {
        validateInstanceName(nextName);
        const latestConfig = loadConfig(configPath);
        assertInstanceExists(latestConfig, nextName, s.output.instanceNotFound);
        existingUrl = latestConfig.instances[nextName].url;
      }

      if (!nextName || !nextUrl || !options.ignoreTest) {
        const prompted = await promptForConfigAdd({
          name: nextName,
          url: nextUrl,
          initialUrl: (name) => loadConfig(configPath).instances[name]?.url || existingUrl,
          ignoreTest: options.ignoreTest,
          messages: s.prompts,
          promptAdapter: context.promptAdapter,
          validateName(name) {
            validateInstanceName(name);
            const latestConfig = loadConfig(configPath);
            assertInstanceExists(latestConfig, name, s.output.instanceNotFound);
            existingUrl = latestConfig.instances[name].url;
          },
          testUrl: (url) => testOllamaUrl(url, { fetch: context.fetch }),
          urlTestFailedMessage: s.output.urlTestFailed,
        });
        nextName = prompted.name;
        nextUrl = prompted.url;
      }

      if (!nextName || !nextUrl) {
        throw new CliError(s.output.missingModify);
      }

      validateInstanceName(nextName);
      assertValidInstanceUrl(nextUrl);

      const latestConfig = loadConfig(configPath);
      assertInstanceExists(latestConfig, nextName, s.output.instanceNotFound);
      latestConfig.instances[nextName] = { url: nextUrl };
      saveConfig(latestConfig, configPath);

      console.log(s.output.modified(nextName, nextUrl));
    });

  configCmd
    .command('list')
    .alias('ls')
    .description(s.commands.configList)
    .helpOption('-h, --help', s.options.help)
    .option('--json', s.options.json)
    .option('--no-header', s.options.noHeader)
    .action((options: OutputOptions) => {
      const latestConfig = loadConfig(configPath);
      outputJsonOrText(
        latestConfig.instances,
        (value, formatOptions) => formatInstances(value as OllamaCliConfig['instances'], formatOptions),
        options,
      );
    });

  configCmd
    .command('language')
    .alias('lang')
    .description(s.commands.configLanguage)
    .helpOption('-h, --help', s.options.help)
    .argument('[locale]', s.args.locale)
    .action(async (localeArg: string | undefined) => {
      const selected = localeArg
        ? normalizeLocale(localeArg)
        : await promptForSelection({
          message: s.prompts.selectLanguage,
          options: LANGUAGE_OPTIONS.map((locale) => ({
            value: locale,
            label: locale,
          })),
          messages: s.prompts,
          promptAdapter: context.promptAdapter,
        });

      if (!selected) {
        throw new CliError(s.output.invalidLanguage(localeArg || ''));
      }

      const latestConfig = loadConfig(configPath);
      latestConfig.language = selected;
      saveConfig(latestConfig, configPath);

      console.log(s.output.languageSet(selected));
    });

  configCmd
    .command('remove')
    .alias('rm')
    .description(s.commands.configRemove)
    .helpOption('-h, --help', s.options.help)
    .argument('[name]', s.args.name)
    .option('--force', s.options.force)
    .action(async (nameArg: string | undefined, options: { force?: boolean }) => {
      let name = nameArg;

      if (!name || !options.force) {
        const prompted = await promptForConfigRemove({
          name,
          messages: s.prompts,
          promptAdapter: context.promptAdapter,
        });
        name = prompted.name;
      }

      if (!name) {
        throw new CliError(s.output.missingRemove);
      }

      const latestConfig = loadConfig(configPath);

      if (!latestConfig.instances[name]) {
        throw new CliError(s.output.instanceNotFound(name));
      }

      delete latestConfig.instances[name];
      saveConfig(latestConfig, configPath);

      console.log(s.output.removed(name));
    });
}
