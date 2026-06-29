export const CONFIG_ENV_VAR = 'OLLAMA_CLI_CONFIG';

export const KNOWN_COMMANDS = new Set([
  'ps',
  'ls',
  'list',
  'config',
  'run',
  'generate',
  'pull',
  'push',
  'show',
  'create',
  'cp',
  'rm',
  'stop',
  'version',
  'embed',
]);

export const TOP_LEVEL_COMMANDS = new Set([
  'config',
]);

export const RESERVED_INSTANCE_NAMES = new Set([
  'config',
  'help',
  'version',
  'ps',
  'ls',
  'list',
  'pull',
  'push',
  'show',
  'run',
  'generate',
  'stop',
  'rm',
  'create',
  'cp',
  'embed',
]);
