import fs from 'node:fs';

export interface ParsedModelfile {
  from?: string;
  template?: string;
  system?: string;
  license?: string;
  parameters?: Record<string, string | number | boolean | Array<string | number | boolean>>;
  messages?: Array<{
    role: string;
    content: string;
  }>;
  unsupported: string[];
}

export interface CreateModelBody {
  model: string;
  from?: string;
  template?: string;
  system?: string;
  license?: string;
  parameters?: Record<string, string | number | boolean | Array<string | number | boolean>>;
  messages?: Array<{
    role: string;
    content: string;
  }>;
  stream: boolean;
  quantize?: string;
  draft_quantize?: string;
  experimental?: boolean;
}

function stripInlineComment(line: string): string {
  let quote: string | null = null;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if ((char === '"' || char === "'") && line[index - 1] !== '\\') {
      quote = quote === char ? null : quote || char;
      continue;
    }

    if (char === '#' && !quote) {
      return line.slice(0, index).trimEnd();
    }
  }

  return line.trimEnd();
}

function unquote(value: string): string {
  const trimmed = value.trim();

  if (trimmed.startsWith('"""') && trimmed.endsWith('"""')) {
    return trimmed.slice(3, -3);
  }

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

function parseValue(value: string): string | number | boolean {
  const text = unquote(value);
  const number = Number(text);

  if (text === 'true') {
    return true;
  }

  if (text === 'false') {
    return false;
  }

  if (text.trim() !== '' && Number.isFinite(number)) {
    return number;
  }

  return text;
}

function pushParameter(
  parameters: Record<string, string | number | boolean | Array<string | number | boolean>>,
  key: string,
  value: string | number | boolean,
): void {
  const current = parameters[key];

  if (current === undefined) {
    parameters[key] = value;
    return;
  }

  if (Array.isArray(current)) {
    current.push(value);
    return;
  }

  parameters[key] = [current, value];
}

function collectLogicalLines(content: string): string[] {
  const physicalLines = content.split(/\r?\n/);
  const logicalLines: string[] = [];
  let current = '';
  let inBlock = false;

  for (const line of physicalLines) {
    const quoteCount = (line.match(/"""/g) || []).length;

    current = current
      ? `${current}\n${line}`
      : line;

    if (quoteCount % 2 === 1) {
      inBlock = !inBlock;
    }

    if (!inBlock) {
      logicalLines.push(current);
      current = '';
    }
  }

  if (current) {
    logicalLines.push(current);
  }

  return logicalLines;
}

export function parseModelfile(content: string): ParsedModelfile {
  const parsed: ParsedModelfile = {
    unsupported: [],
  };
  const parameters: Record<string, string | number | boolean | Array<string | number | boolean>> = {};
  const messages: Array<{ role: string; content: string }> = [];

  for (const rawLine of collectLogicalLines(content)) {
    const line = stripInlineComment(rawLine).trim();

    if (!line) {
      continue;
    }

    const match = /^([A-Za-z_]+)\s+([\s\S]*)$/.exec(line);

    if (!match) {
      continue;
    }

    const instruction = match[1].toUpperCase();
    const value = match[2].trim();

    switch (instruction) {
      case 'FROM':
        parsed.from = unquote(value);
        break;
      case 'TEMPLATE':
        parsed.template = unquote(value);
        break;
      case 'SYSTEM':
        parsed.system = unquote(value);
        break;
      case 'LICENSE':
        parsed.license = unquote(value);
        break;
      case 'PARAMETER': {
        const parameterMatch = /^(\S+)\s+([\s\S]+)$/.exec(value);

        if (parameterMatch) {
          pushParameter(parameters, parameterMatch[1], parseValue(parameterMatch[2]));
        }
        break;
      }
      case 'MESSAGE': {
        const messageMatch = /^(\S+)\s+([\s\S]+)$/.exec(value);

        if (messageMatch) {
          messages.push({
            role: messageMatch[1],
            content: unquote(messageMatch[2]),
          });
        }
        break;
      }
      case 'ADAPTER':
      case 'REQUIRES':
        parsed.unsupported.push(instruction);
        break;
      default:
        parsed.unsupported.push(instruction);
        break;
    }
  }

  if (Object.keys(parameters).length > 0) {
    parsed.parameters = parameters;
  }

  if (messages.length > 0) {
    parsed.messages = messages;
  }

  return parsed;
}

export function createModelBodyFromModelfile(options: {
  model: string;
  filePath: string;
  stream: boolean;
  quantize?: string;
  draftQuantize?: string;
  experimental?: boolean;
}): CreateModelBody {
  const parsed = parseModelfile(fs.readFileSync(options.filePath, 'utf8'));

  return {
    model: options.model,
    from: parsed.from,
    template: parsed.template,
    system: parsed.system,
    license: parsed.license,
    parameters: parsed.parameters,
    messages: parsed.messages,
    stream: options.stream,
    quantize: options.quantize,
    draft_quantize: options.draftQuantize,
    experimental: options.experimental || undefined,
  };
}
