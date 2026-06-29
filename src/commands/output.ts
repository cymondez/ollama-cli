import { formatJson } from '../ui/formatters.js';
import type { OutputOptions } from '../core/types.js';

export function outputJsonOrText(
  value: unknown,
  formatter: (value: unknown, options: { header?: boolean }) => string,
  options: OutputOptions,
): void {
  if (options.json) {
    console.log(formatJson(value));
    return;
  }

  const output = formatter(value, {
    header: options.header,
  });

  if (output) {
    console.log(output);
  }
}
