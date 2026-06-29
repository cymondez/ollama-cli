export type Locale = 'en' | 'zh-TW' | 'ja';

export interface OllamaInstance {
  url: string;
}

export interface OllamaCliConfig {
  instances: Record<string, OllamaInstance>;
  language?: Locale;
}

export interface PromptAdapter {
  text(options: {
    message: string;
    placeholder?: string;
    initialValue?: string;
  }): Promise<string>;
  multilineText?(options: {
    message: string;
    placeholder?: string;
    promptMarker?: string;
    interruptMessage?: string;
    initialValue?: string;
  }): Promise<string>;
  select?<T extends string>(options: {
    message: string;
    options: Array<{
      value: T;
      label: string;
      hint?: string;
    }>;
    initialValue?: T;
  }): Promise<T>;
  confirm(options: {
    message: string;
    initialValue?: boolean;
  }): Promise<boolean>;
  description(message: string, title?: string): void;
}

export interface UrlTestResult {
  ok: boolean;
  message: string;
}

export interface CliContext {
  configPath?: string;
  fetch?: typeof fetch;
  config?: OllamaCliConfig;
  locale?: string;
  promptAdapter?: PromptAdapter;
  spinner?: {
    enabled?: boolean;
    intervalMs?: number;
    output?: {
      isTTY?: boolean;
      write(chunk: string): unknown;
    };
  };
}

export interface OutputOptions {
  json?: boolean;
  header?: boolean;
}
