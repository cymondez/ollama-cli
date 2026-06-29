import { RESERVED_INSTANCE_NAMES } from '../core/constants.js';
import { CliError } from '../core/errors.js';
import type { OllamaCliConfig, OllamaInstance } from '../core/types.js';

const INSTANCE_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

export function validateInstanceName(name: string): void {
  if (!INSTANCE_NAME_PATTERN.test(name)) {
    throw new CliError(`invalid instance name: ${name}`);
  }

  if (RESERVED_INSTANCE_NAMES.has(name)) {
    throw new CliError(`'${name}' is reserved and cannot be used as an instance name`);
  }
}

export function resolveInstance(config: OllamaCliConfig, instanceName?: string): OllamaInstance {
  if (!instanceName) {
    throw new CliError('missing instance');
  }

  const instance = config.instances[instanceName];

  if (!instance) {
    throw new CliError(`unknown instance: ${instanceName}`);
  }

  return instance;
}

export function assertValidInstanceUrl(url: string): void {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('URL must use http or https');
    }
  } catch {
    throw new CliError(`invalid instance url: ${url}`);
  }
}
