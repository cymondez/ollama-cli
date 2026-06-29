import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFIG_ENV_VAR } from '../core/constants.js';
import { CliError } from '../core/errors.js';
import type { OllamaCliConfig } from '../core/types.js';

export function getConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  return env[CONFIG_ENV_VAR] || path.join(os.homedir(), '.ollama-cli', 'config.json');
}

export function createEmptyConfig(): OllamaCliConfig {
  return {
    instances: {},
  };
}

export function normalizeConfig(config: Partial<OllamaCliConfig> | null | undefined): OllamaCliConfig {
  return {
    ...config,
    instances: config?.instances && typeof config.instances === 'object'
      ? config.instances
      : {},
    language: config?.language,
  };
}

export function loadConfig(configPath = getConfigPath()): OllamaCliConfig {
  if (!fs.existsSync(configPath)) {
    return createEmptyConfig();
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    return normalizeConfig(JSON.parse(raw) as Partial<OllamaCliConfig>);
  } catch (error) {
    throw new CliError(`failed to load config: ${(error as Error).message}`);
  }
}

export function saveConfig(config: OllamaCliConfig, configPath = getConfigPath()): void {
  const normalized = normalizeConfig(config);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(normalized, null, 2)}\n`);
}
