import { KNOWN_COMMANDS, TOP_LEVEL_COMMANDS } from './constants.js';
import { CliError } from './errors.js';
import type { OllamaCliConfig } from './types.js';

const HELP_FLAGS = new Set(['-h', '--help']);
const VERSION_FLAGS = new Set(['-V', '--version']);

export function rewriteArgv(argv: string[], config: OllamaCliConfig): string[] {
  const [node, bin, ...args] = argv;

  if (args.length < 2) {
    return argv;
  }

  const [maybeInstance, maybeCommand, ...rest] = args;

  if (
    config.instances[maybeInstance]
    && KNOWN_COMMANDS.has(maybeCommand)
    && !TOP_LEVEL_COMMANDS.has(maybeInstance)
  ) {
    return [
      node,
      bin,
      '--instance',
      maybeInstance,
      maybeCommand,
      ...rest,
    ];
  }

  return argv;
}

export function normalizeArgv(argv: string[], config: OllamaCliConfig): string[] {
  const [, , ...args] = argv;

  if (args.length === 0) {
    return argv;
  }

  const [first, second] = args;

  if (HELP_FLAGS.has(first) || VERSION_FLAGS.has(first)) {
    return argv;
  }

  if (TOP_LEVEL_COMMANDS.has(first)) {
    return argv;
  }

  if (config.instances[first]) {
    if (HELP_FLAGS.has(second)) {
      const [node, bin] = argv;
      return [node, bin, second];
    }

    if (!second) {
      throw new CliError('missing command');
    }

    if (!KNOWN_COMMANDS.has(second)) {
      throw new CliError(`unknown command: ${second}`);
    }

    return rewriteArgv(argv, config);
  }

  if (second && KNOWN_COMMANDS.has(second)) {
    throw new CliError(`unknown instance: ${first}`);
  }

  return argv;
}
