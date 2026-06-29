import type { OllamaInstance } from '../core/types.js';

interface FormatOptions {
  header?: boolean;
}

interface ModelListResponse {
  models?: Array<{
    name?: string;
    size?: number;
    modified_at?: string;
  }>;
}

interface RunningModel {
  name?: string;
  model?: string;
  id?: string;
  digest?: string;
  processor?: string;
  size?: number;
  size_vram?: number;
  context?: string | number;
  context_length?: string | number;
  until?: string;
  expires_at?: string;
}

interface RunningModelsResponse {
  models?: RunningModel[];
}

function byteSize(value: unknown): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function shortId(value: unknown): string {
  return typeof value === 'string'
    ? value.slice(0, 12)
    : '';
}

function processor(model: RunningModel): string {
  if (model.processor) {
    return model.processor;
  }

  if (
    typeof model.size === 'number'
    && model.size > 0
    && typeof model.size_vram === 'number'
  ) {
    const gpuPercent = Math.round((model.size_vram / model.size) * 100);
    return `${gpuPercent}% GPU`;
  }

  return '';
}

function relativeUntil(value: unknown): string {
  if (typeof value !== 'string' || !value) {
    return '';
  }

  const timestamp = Date.parse(value);

  if (Number.isNaN(timestamp)) {
    return value;
  }

  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 60) {
    return diffSeconds >= 0
      ? `${absSeconds} seconds from now`
      : `${absSeconds} seconds ago`;
  }

  const absMinutes = Math.round(absSeconds / 60);

  if (absMinutes < 60) {
    return diffSeconds >= 0
      ? `${absMinutes} minutes from now`
      : `${absMinutes} minutes ago`;
  }

  const absHours = Math.round(absMinutes / 60);

  if (absHours < 24) {
    return diffSeconds >= 0
      ? `${absHours} hours from now`
      : `${absHours} hours ago`;
  }

  const absDays = Math.round(absHours / 24);

  return diffSeconds >= 0
    ? `${absDays} days from now`
    : `${absDays} days ago`;
}

function table(headers: string[], rows: string[][], options: FormatOptions = {}): string {
  const allRows = options.header === false ? rows : [headers, ...rows];

  if (allRows.length === 0) {
    return '';
  }

  const widths = headers.map((_, columnIndex) => Math.max(
    String(headers[columnIndex] ?? '').length,
    ...allRows.map((row) => String(row[columnIndex] ?? '').length),
  ));

  return allRows
    .map((row) => row
      .map((cell, columnIndex) => String(cell ?? '').padEnd(widths[columnIndex]))
      .join('  ')
      .trimEnd())
    .join('\n');
}

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function formatInstances(instances: Record<string, OllamaInstance>, options: FormatOptions = {}): string {
  const entries = Object.entries(instances);

  return table(
    ['NAME', 'URL'],
    entries.map(([name, instance]) => [name, instance.url]),
    options,
  );
}

export function formatModelList(response: unknown, options: FormatOptions = {}): string {
  const models = (response as ModelListResponse | null | undefined)?.models || [];

  return table(
    ['NAME', 'SIZE', 'MODIFIED'],
    models.map((model) => [
      model.name || '',
      byteSize(model.size),
      model.modified_at || '',
    ]),
    options,
  );
}

export function formatRunningModels(response: unknown, options: FormatOptions = {}): string {
  const models = (response as RunningModelsResponse | null | undefined)?.models || [];

  return table(
    ['NAME', 'ID', 'SIZE', 'PROCESSOR', 'CONTEXT', 'UNTIL'],
    models.map((model) => [
      model.name || model.model || '',
      shortId(model.id || model.digest),
      byteSize(model.size),
      processor(model),
      String(model.context ?? model.context_length ?? ''),
      model.until || relativeUntil(model.expires_at),
    ]),
    options,
  );
}
