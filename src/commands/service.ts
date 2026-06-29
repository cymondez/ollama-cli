import type { Command } from 'commander';
import { resolveInstance } from '../config/instances.js';
import { createOllamaClient } from '../ollama/client.js';
import { createModelBodyFromModelfile } from '../ollama/modelfile.js';
import { extractModelNames, hasModel } from '../ollama/models.js';
import { prepareMessageWithAttachments } from '../ollama/attachments.js';
import { getPackageVersion } from '../core/package-info.js';
import { CliError } from '../core/errors.js';
import { formatJson } from '../ui/formatters.js';
import { END_OF_INPUT, INTERRUPTED_INPUT, confirmDestructive, promptForMultilineValue, promptForSelection, promptForValue } from '../ui/prompts.js';
import { PullProgressRenderer } from '../ui/pull-progress.js';
import { withWaitingSpinner } from '../ui/spinner.js';
import type { CliContext, OllamaCliConfig } from '../core/types.js';
import type { createI18n } from '../i18n/index.js';

type I18n = ReturnType<typeof createI18n>;

interface JsonOption {
  json?: boolean;
}

interface StreamJsonOption extends JsonOption {
  stream?: boolean;
}

interface QuietJsonOption extends JsonOption {
  quiet?: boolean;
}

interface RunOption extends StreamJsonOption {
  prompt?: string;
  num_ctx?: string;
  keep_alive?: string;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: string[];
}

interface RunRequestSettings {
  options?: Record<string, unknown>;
  keep_alive?: string;
}

interface RunSession {
  model: string;
  messages: ChatMessage[];
  options: Record<string, unknown>;
  keepAlive?: string;
  format?: string;
  template?: string;
  history: boolean;
  wordwrap: boolean;
}

function printJson(value: unknown): void {
  console.log(formatJson(value));
}

function parseNumCtx(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const match = /^(\d+)(k|kb)?$/i.exec(value.trim());

  if (!match) {
    throw new CliError(`invalid num_ctx: ${value}`);
  }

  const size = Number(match[1]);
  const unit = match[2]?.toLowerCase();

  return unit === 'k' || unit === 'kb'
    ? size * 1024
    : size;
}

function runRequestSettings(options: RunOption): RunRequestSettings {
  const numCtx = parseNumCtx(options.num_ctx);
  const settings: RunRequestSettings = {};

  if (numCtx !== undefined) {
    settings.options = {
      num_ctx: numCtx,
    };
  }

  if (options.keep_alive) {
    settings.keep_alive = options.keep_alive;
  }

  return settings;
}

function createRunSession(model: string, options: RunOption): RunSession {
  const settings = runRequestSettings(options);

  return {
    model,
    messages: [],
    options: settings.options || {},
    keepAlive: settings.keep_alive,
    history: true,
    wordwrap: true,
  };
}

function sessionRequestSettings(session: RunSession): RunRequestSettings & { format?: string; template?: string } {
  const settings: RunRequestSettings & { format?: string; template?: string } = {};

  if (Object.keys(session.options).length > 0) {
    settings.options = session.options;
  }

  if (session.keepAlive) {
    settings.keep_alive = session.keepAlive;
  }

  if (session.format) {
    settings.format = session.format;
  }

  if (session.template) {
    settings.template = session.template;
  }

  return settings;
}

function getAssistantContent(value: unknown): string {
  if (typeof value === 'object' && value !== null && 'message' in value) {
    const message = (value as { message?: { content?: string } }).message;
    return message?.content || '';
  }

  return '';
}

function printResult(value: unknown, options: JsonOption = {}): void {
  if (options.json) {
    printJson(value);
    return;
  }

  if (typeof value === 'object' && value !== null && 'message' in value) {
    const message = (value as { message?: { content?: string } }).message;
    if (message?.content) {
      console.log(message.content);
      return;
    }
  }

  if (typeof value === 'object' && value !== null && 'response' in value) {
    const response = (value as { response?: string }).response;
    if (response) {
      console.log(response);
      return;
    }
  }

  printJson(value);
}

function printVersion(value: unknown): void {
  if (typeof value === 'object' && value !== null && 'version' in value) {
    const version = (value as { version?: unknown }).version;

    if (typeof version === 'string') {
      console.log(version);
      return;
    }
  }

  printJson(value);
}

async function modelValue(value: string | undefined, context: CliContext, i18n: I18n): Promise<string> {
  return promptForValue({
    value,
    message: i18n.strings.options.model,
    placeholder: 'llama3.2',
    messages: i18n.strings.prompts,
    promptAdapter: context.promptAdapter,
  });
}

async function textOption(value: string | undefined, message: string, placeholder: string, context: CliContext, i18n: I18n): Promise<string> {
  return promptForValue({
    value,
    message,
    placeholder,
    messages: i18n.strings.prompts,
    promptAdapter: context.promptAdapter,
  });
}

async function multilineText(message: string, promptMarker: string, context: CliContext, i18n: I18n): Promise<string | typeof END_OF_INPUT | typeof INTERRUPTED_INPUT> {
  return promptForMultilineValue({
    message,
    promptMarker,
    interruptMessage: i18n.strings.prompts.chatExitHint,
    messages: i18n.strings.prompts,
    promptAdapter: context.promptAdapter,
  });
}

function getClient(command: Command, config: OllamaCliConfig, context: CliContext) {
  const { instance: instanceName } = command.optsWithGlobals<{ instance?: string }>();
  const instance = resolveInstance(config, instanceName);
  return createOllamaClient(instance, { fetch: context.fetch });
}

async function modelExists(client: ReturnType<typeof createOllamaClient>, model: string): Promise<boolean> {
  return hasModel(await client.listModels(), model);
}

async function promptForModel(
  client: ReturnType<typeof createOllamaClient>,
  context: CliContext,
  i18n: I18n,
): Promise<string> {
  const s = i18n.strings;
  const names = extractModelNames(await client.listModels());
  const manualValue = '__manual__';

  if (names.length === 0) {
    return modelValue(undefined, context, i18n);
  }

  const selected = await promptForSelection({
    message: s.prompts.selectModel,
    options: [
      ...names.map((name) => ({
        value: name,
        label: name,
      })),
      {
        value: manualValue,
        label: s.prompts.enterModelManually,
      },
    ],
    messages: s.prompts,
    promptAdapter: context.promptAdapter,
  });

  if (selected === manualValue) {
    return modelValue(undefined, context, i18n);
  }

  return selected;
}

async function promptForRunningModel(
  client: ReturnType<typeof createOllamaClient>,
  context: CliContext,
  i18n: I18n,
): Promise<string> {
  const s = i18n.strings;
  const names = extractModelNames(await client.listRunningModels());

  if (names.length === 0) {
    return modelValue(undefined, context, i18n);
  }

  return promptForSelection({
    message: s.prompts.selectModel,
    options: names.map((name) => ({
      value: name,
      label: name,
    })),
    messages: s.prompts,
    promptAdapter: context.promptAdapter,
  });
}

async function pullModelWithProgress(client: ReturnType<typeof createOllamaClient>, model: string, quiet?: boolean): Promise<void> {
  if (quiet) {
    await client.pullModel({ model, stream: false });
    return;
  }

  const renderer = new PullProgressRenderer();

  await client.streamPullModel({ model, stream: true }, (chunk) => {
    renderer.write(chunk);
  });
  renderer.end();
}

function waitForRunChat<T>(task: Promise<T>, context: CliContext): Promise<T> {
  return withWaitingSpinner(task, context.spinner);
}

function printRunHelp(): void {
  console.log(`Available Commands:
  /set            Set session variables
  /show           Show model information
  /load <model>   Load a session or model
  /save <model>   Save your current session
  /clear          Clear session context
  /bye            Exit
  /?, /help       Help for a command
  /? shortcuts    Help for keyboard shortcuts

Use """ to begin a multi-line message.
Use /path/to/file to include .jpg, .jpeg, .png, or .webp images.`);
}

function printRunShortcutsHelp(): void {
  console.log(`Available Shortcuts:
  Ctrl + d        Exit
  Ctrl + c        Ignore interrupt
  Shift + Enter   Insert a newline`);
}

function printSetHelp(): void {
  console.log(`Available Commands:
  /set parameter <name> <value>   Set a model parameter for this session
  /set system <message>           Set the system message
  /set template <template>        Set the prompt template value
  /set format json                Enable JSON mode
  /set noformat                   Disable JSON mode
  /set history                    Enable session history
  /set nohistory                  Disable session history
  /set wordwrap                   Enable word wrap
  /set nowordwrap                 Disable word wrap`);
}

function printShowHelp(): void {
  console.log(`Available Commands:
  /show info         Show model information
  /show license      Show model license
  /show modelfile    Show Modelfile
  /show parameters   Show model parameters
  /show system       Show system message
  /show template     Show prompt template`);
}

function isKnownSlashCommand(input: string): boolean {
  const [commandName = ''] = input.trim().split(/\s+/);
  const command = commandName.toLowerCase();

  return [
    '/bye',
    '/exit',
    '/quit',
    '/?',
    '/help',
    '/set',
    '/show',
    '/load',
    '/save',
    '/clear',
  ].includes(command);
}

function parseSessionValue(value: string): unknown {
  const trimmed = value.trim();

  if (/^(true|false)$/i.test(trimmed)) {
    return trimmed.toLowerCase() === 'true';
  }

  if (/^-?\d+$/.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }

  if (/^-?\d+\.\d+$/.test(trimmed)) {
    return Number.parseFloat(trimmed);
  }

  return value;
}

function setSystemMessage(session: RunSession, content: string): void {
  session.messages = [
    { role: 'system', content },
    ...session.messages.filter((message) => message.role !== 'system'),
  ];
}

function showField(value: unknown, field: string): void {
  if (typeof value !== 'object' || value === null) {
    printJson(value);
    return;
  }

  const body = value as Record<string, unknown>;
  const next = body[field];

  if (typeof next === 'string') {
    console.log(next);
    return;
  }

  printJson(next ?? value);
}

async function ensureModelAvailable(client: ReturnType<typeof createOllamaClient>, model: string): Promise<void> {
  if (!await modelExists(client, model)) {
    await pullModelWithProgress(client, model);
  }
}

async function preloadSessionModel(
  client: ReturnType<typeof createOllamaClient>,
  session: RunSession,
  context: CliContext,
): Promise<void> {
  await waitForRunChat(client.chat({
    model: session.model,
    messages: [],
    stream: false,
    ...sessionRequestSettings(session),
  }), context);
}

async function handleSlashCommand(options: {
  input: string;
  session: RunSession;
  client: ReturnType<typeof createOllamaClient>;
  context: CliContext;
}): Promise<boolean> {
  const input = options.input.trim();
  const [commandName = '', ...tokens] = input.split(/\s+/);
  const command = commandName.toLowerCase();
  const rest = input.slice(commandName.length).trim();

  if (command === '/bye' || command === '/exit' || command === '/quit') {
    return false;
  }

  if (command === '/?' || command === '/help') {
    if (tokens[0]?.toLowerCase() === 'shortcuts') {
      printRunShortcutsHelp();
      return true;
    }

    printRunHelp();
    return true;
  }

  if (command === '/set') {
    const [name = '', parameterName = '', ...valueParts] = tokens;
    const normalized = name.toLowerCase();

    if (!normalized || normalized === 'help' || normalized === '?') {
      printSetHelp();
      return true;
    }

    if (normalized === 'parameter') {
      const parameterValue = valueParts.join(' ');

      if (!parameterName || !parameterValue) {
        printSetHelp();
        return true;
      }

      options.session.options[parameterName] = parameterName === 'num_ctx'
        ? parseNumCtx(parameterValue)
        : parseSessionValue(parameterValue);
      return true;
    }

    if (normalized === 'system') {
      setSystemMessage(options.session, rest.slice(name.length).trim());
      return true;
    }

    if (normalized === 'template') {
      options.session.template = rest.slice(name.length).trim();
      return true;
    }

    if (normalized === 'format') {
      options.session.format = rest.slice(name.length).trim() || 'json';
      return true;
    }

    if (normalized === 'noformat') {
      delete options.session.format;
      return true;
    }

    if (normalized === 'history') {
      options.session.history = true;
      return true;
    }

    if (normalized === 'nohistory') {
      options.session.history = false;
      return true;
    }

    if (normalized === 'wordwrap') {
      options.session.wordwrap = true;
      return true;
    }

    if (normalized === 'nowordwrap') {
      options.session.wordwrap = false;
      return true;
    }

    printSetHelp();
    return true;
  }

  if (command === '/show') {
    const target = tokens[0]?.toLowerCase() || 'info';
    const response = await options.client.showModel({ model: options.session.model });

    if (target === 'info') {
      printJson(response);
      return true;
    }

    if (target === 'license') {
      showField(response, 'license');
      return true;
    }

    if (target === 'modelfile') {
      showField(response, 'modelfile');
      return true;
    }

    if (target === 'parameters') {
      showField(response, 'parameters');
      return true;
    }

    if (target === 'system') {
      showField(response, 'system');
      return true;
    }

    if (target === 'template') {
      showField(response, 'template');
      return true;
    }

    printShowHelp();
    return true;
  }

  if (command === '/load') {
    const model = rest;

    if (!model) {
      console.log('usage: /load <model>');
      return true;
    }

    await ensureModelAvailable(options.client, model);
    options.session.model = model;
    options.session.messages = [];
    await preloadSessionModel(options.client, options.session, options.context);
    console.log(`Loaded ${model}`);
    return true;
  }

  if (command === '/save') {
    const model = rest;

    if (!model) {
      console.log('usage: /save <model>');
      return true;
    }

    await options.client.createModel({
      model,
      from: options.session.model,
      messages: options.session.messages,
      stream: false,
    });
    console.log(`Saved ${model}`);
    return true;
  }

  if (command === '/clear') {
    options.session.messages = options.session.messages.filter((message) => message.role === 'system');
    console.log('Session context cleared');
    return true;
  }

  console.log(`Unknown command: ${commandName}`);
  printRunHelp();
  return true;
}

async function runInteractiveChat(
  model: string,
  options: RunOption,
  command: Command,
  config: OllamaCliConfig,
  context: CliContext,
  i18n: I18n,
): Promise<void> {
  const s = i18n.strings;
  const client = getClient(command, config, context);
  const session = createRunSession(model, options);

  await preloadSessionModel(client, session, context);

  for (;;) {
    const input = await multilineText(s.prompts.chatInput, '>>>', context, i18n);

    if (input === END_OF_INPUT) {
      return;
    }

    if (input === INTERRUPTED_INPUT) {
      continue;
    }

    const messageInput = input;

    const commandText = messageInput.trim().toLowerCase();

    if (commandText.startsWith('/') && isKnownSlashCommand(messageInput)) {
      const keepRunning = await handleSlashCommand({
        input: messageInput,
        session,
        client,
        context,
      });

      if (!keepRunning) {
        return;
      }

      continue;
    }

    const preparedMessage = prepareMessageWithAttachments(messageInput);

    if (!preparedMessage.images && commandText.startsWith('/')) {
      const keepRunning = await handleSlashCommand({
        input: messageInput,
        session,
        client,
        context,
      });

      if (!keepRunning) {
        return;
      }

      continue;
    }

    if (!preparedMessage.content.trim() && !preparedMessage.images) {
      continue;
    }

    const userMessage: ChatMessage = {
      role: 'user',
      content: preparedMessage.content,
      ...(preparedMessage.images ? { images: preparedMessage.images } : {}),
    };
    const requestMessages = session.history
      ? [...session.messages, userMessage]
      : [
        ...session.messages.filter((message) => message.role === 'system'),
        userMessage,
      ];

    const body = {
      model: session.model,
      messages: requestMessages,
      stream: Boolean(options.stream),
      ...sessionRequestSettings(session),
    };

    if (options.stream) {
      const content = await client.streamChatContent(body);
      process.stdout.write('\n');

      if (session.history) {
        session.messages.push(userMessage);
      }

      if (session.history && content) {
        session.messages.push({
          role: 'assistant',
          content,
        });
      }

      continue;
    }

    const response = await waitForRunChat(client.chat(body), context);
    const content = getAssistantContent(response);

    printResult(response, options);

    if (session.history) {
      session.messages.push(userMessage);
    }

    if (session.history && content) {
      session.messages.push({
        role: 'assistant',
        content,
      });
    }
  }
}

export function registerServiceCommands(program: Command, config: OllamaCliConfig, context: CliContext, i18n: I18n): void {
  const s = i18n.strings;

  program
    .command('run')
    .description(s.commands.run)
    .helpOption('-h, --help', s.options.help)
    .argument('[model]', s.args.model)
    .option('--prompt <prompt>', s.options.prompt)
    .option('--num_ctx <value>', s.options.numCtx)
    .option('--keep_alive <value>', s.options.keepAlive)
    .option('--stream', s.options.stream)
    .option('--json', s.options.json)
    .action(async (modelArg: string | undefined, options: RunOption, command: Command) => {
      const client = getClient(command, config, context);
      const model = modelArg || await promptForModel(client, context, i18n);

      if (!await modelExists(client, model)) {
        await pullModelWithProgress(client, model);
      }

      if (!options.prompt) {
        await runInteractiveChat(model, options, command, config, context, i18n);
        return;
      }

      const body = {
        model,
        messages: [{ role: 'user', content: options.prompt }],
        stream: Boolean(options.stream),
        ...runRequestSettings(options),
      };

      if (options.stream) {
        await client.streamChat(body);
        return;
      }

      printResult(await waitForRunChat(client.chat(body), context), options);
    });

  program
    .command('generate')
    .description(s.commands.generate)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('--prompt <prompt>', s.options.prompt)
    .option('--stream', s.options.stream)
    .option('--json', s.options.json)
    .action(async (model: string, options: { prompt?: string } & StreamJsonOption, command: Command) => {
      const prompt = await textOption(options.prompt, s.options.prompt, 'Hello', context, i18n);
      const client = getClient(command, config, context);
      const body = { model, prompt, stream: Boolean(options.stream) };

      if (options.stream) {
        await client.streamGenerate(body);
        return;
      }

      printResult(await client.generate(body), options);
    });

  program
    .command('pull')
    .description(s.commands.pull)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('-q, --quiet', s.options.quiet)
    .option('--json', s.options.json)
    .action(async (model: string, options: QuietJsonOption, command: Command) => {
      const client = getClient(command, config, context);

      if (!options.quiet) {
        await pullModelWithProgress(client, model);
        return;
      }

      printResult(await client.pullModel({ model, stream: false }), options);
    });

  program
    .command('push')
    .description(s.commands.push)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('--stream', s.options.stream)
    .option('--json', s.options.json)
    .action(async (model: string, options: StreamJsonOption, command: Command) => {
      const client = getClient(command, config, context);
      const body = { model, stream: Boolean(options.stream) };

      if (options.stream) {
        await client.streamPushModel(body);
        return;
      }

      printResult(await client.pushModel(body), options);
    });

  program
    .command('show')
    .description(s.commands.show)
    .helpOption('-h, --help', s.options.help)
    .argument('[model]', s.args.model)
    .option('--json', s.options.json)
    .action(async (modelArg: string | undefined, options: JsonOption, command: Command) => {
      const client = getClient(command, config, context);
      const model = modelArg || await promptForModel(client, context, i18n);
      printResult(await client.showModel({ model }), { json: true });
    });

  program
    .command('create')
    .description(s.commands.create)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('-f, --file <file>', s.options.file, 'Modelfile')
    .option('-q, --quantize <level>', s.options.quantize)
    .option('--draft-quantize <level>', s.options.draftQuantize)
    .option('--experimental', s.options.experimental)
    .option('--stream', s.options.stream)
    .option('--json', s.options.json)
    .action(async (model: string, options: {
      file?: string;
      quantize?: string;
      draftQuantize?: string;
      experimental?: boolean;
    } & StreamJsonOption, command: Command) => {
      const client = getClient(command, config, context);
      const body = createModelBodyFromModelfile({
        model,
        filePath: options.file || 'Modelfile',
        stream: Boolean(options.stream),
        quantize: options.quantize,
        draftQuantize: options.draftQuantize,
        experimental: options.experimental,
      });

      if (options.stream) {
        await client.streamCreateModel(body);
        return;
      }

      printResult(await client.createModel(body), options);
    });

  program
    .command('cp')
    .description(s.commands.cp)
    .helpOption('-h, --help', s.options.help)
    .argument('<source>', s.args.source)
    .argument('<destination>', s.args.destination)
    .option('--json', s.options.json)
    .action(async (source: string, destination: string, options: JsonOption, command: Command) => {
      const client = getClient(command, config, context);
      printResult(await client.copyModel({ source, destination }), options);
    });

  program
    .command('rm')
    .description(s.commands.rm)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('--force', s.options.force)
    .option('--json', s.options.json)
    .action(async (model: string, options: { force?: boolean } & JsonOption, command: Command) => {
      await confirmDestructive({
        force: options.force,
        message: s.prompts.confirmDeleteModel,
        messages: s.prompts,
        promptAdapter: context.promptAdapter,
      });
      const client = getClient(command, config, context);
      printResult(await client.deleteModel({ model }), options);
    });

  program
    .command('stop')
    .description(s.commands.stop)
    .helpOption('-h, --help', s.options.help)
    .argument('[model]', s.args.model)
    .option('--force', s.options.force)
    .option('--json', s.options.json)
    .action(async (modelArg: string | undefined, options: { force?: boolean } & JsonOption, command: Command) => {
      const client = getClient(command, config, context);
      const model = modelArg || await promptForRunningModel(client, context, i18n);

      await confirmDestructive({
        force: options.force,
        message: s.prompts.confirmStopModel,
        messages: s.prompts,
        promptAdapter: context.promptAdapter,
      });
      printResult(await client.chat({ model, messages: [], keep_alive: 0 }), options);
    });

  program
    .command('version')
    .description(s.commands.version)
    .helpOption('-h, --help', s.options.help)
    .action(async function (this: Command) {
      const command = this;
      const { instance: instanceName } = command.optsWithGlobals<{ instance?: string }>();

      if (!instanceName) {
        console.log(getPackageVersion());
        return;
      }

      const client = getClient(command, config, context);
      printVersion(await client.version());
    });

  program
    .command('embed')
    .description(s.commands.embed)
    .helpOption('-h, --help', s.options.help)
    .argument('<model>', s.args.model)
    .option('--input <text>', s.options.input)
    .option('--json', s.options.json)
    .action(async (model: string, options: { input?: string } & JsonOption, command: Command) => {
      const input = await textOption(options.input, s.options.input, 'Hello world', context, i18n);
      const client = getClient(command, config, context);
      printResult(await client.embed({ model, input }), { json: true });
    });
}
