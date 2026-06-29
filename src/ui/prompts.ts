import { CliError } from '../core/errors.js';
import { END_OF_INPUT, INTERRUPTED_INPUT, readChatInput } from './chat-input.js';
import type { PromptAdapter, UrlTestResult } from '../core/types.js';

type PromptMessages = Record<string, string>;

export { END_OF_INPUT, INTERRUPTED_INPUT };
export type MultilinePromptResult = string | typeof END_OF_INPUT | typeof INTERRUPTED_INPUT;

async function createClackPromptAdapter(messages: PromptMessages): Promise<PromptAdapter> {
  const prompts = await import('@clack/prompts');

  return {
    async text(options) {
      const value = await prompts.text(options);

      if (prompts.isCancel(value)) {
        prompts.cancel(messages.cancelled);
        throw new CliError('cancelled');
      }

      return String(value);
    },
    async confirm(options) {
      const value = await prompts.confirm(options);

      if (prompts.isCancel(value)) {
        prompts.cancel(messages.cancelled);
        throw new CliError('cancelled');
      }

      return Boolean(value);
    },
    async select<T extends string>(options: {
      message: string;
      options: Array<{
        value: T;
        label: string;
        hint?: string;
      }>;
      initialValue?: T;
    }): Promise<T> {
      const value = await prompts.select(options as Parameters<typeof prompts.select>[0]);

      if (prompts.isCancel(value)) {
        prompts.cancel(messages.cancelled);
        throw new CliError('cancelled');
      }

      return value as T;
    },
    description(message, title) {
      prompts.note(message, title);
    },
  };
}

export async function promptForConfigAdd(options: {
  name?: string;
  url?: string;
  initialUrl?: string | ((name: string) => string | undefined);
  ignoreTest?: boolean;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
  validateName?: (name: string) => void;
  testUrl: (url: string) => Promise<UrlTestResult>;
  urlTestFailedMessage: (message: string) => string;
}): Promise<{ name: string; url: string }> {
  const prompt = options.promptAdapter || await createClackPromptAdapter(options.messages);
  let name = options.name;
  let url = options.url;

  if (!name) {
    name = await prompt.text({
      message: options.messages.instanceName,
      placeholder: 'localhost',
    });
  }

  options.validateName?.(name);
  const initialUrl = typeof options.initialUrl === 'function'
    ? options.initialUrl(name)
    : options.initialUrl;

  for (;;) {
    while (!url) {
      url = await prompt.text({
        message: options.messages.instanceUrl,
        placeholder: 'http://localhost:11434',
        initialValue: initialUrl,
      });
    }

    if (options.ignoreTest) {
      break;
    }

    const shouldTest = await prompt.confirm({
      message: options.messages.testUrl,
      initialValue: true,
    });

    if (!shouldTest) {
      break;
    }

    const result = await options.testUrl(url);

    prompt.description(
      result.ok
        ? options.messages.urlTestSuccess
        : `${options.messages.urlTestFailed} ${result.message}`,
      options.messages.urlTestTitle,
    );

    if (result.ok) {
      break;
    }

    const retry = await prompt.confirm({
      message: options.messages.retryUrl,
      initialValue: true,
    });

    if (!retry) {
      throw new CliError(options.urlTestFailedMessage(result.message));
    }

    url = '';
  }

  return {
    name,
    url,
  };
}

export async function promptForConfigRemove(options: {
  name?: string;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
}): Promise<{ name: string }> {
  const prompt = options.promptAdapter || await createClackPromptAdapter(options.messages);
  let name = options.name;

  if (!name) {
    name = await prompt.text({
      message: options.messages.instanceName,
      placeholder: 'localhost',
    });
  }

  const confirmed = await prompt.confirm({
    message: options.messages.confirmRemove,
    initialValue: false,
  });

  if (!confirmed) {
    throw new CliError('cancelled');
  }

  return { name };
}

export async function promptForValue(options: {
  value?: string;
  message: string;
  placeholder?: string;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
}): Promise<string> {
  if (options.value) {
    return options.value;
  }

  const prompt = options.promptAdapter || await createClackPromptAdapter(options.messages);

  return prompt.text({
    message: options.message,
    placeholder: options.placeholder,
  });
}

export async function promptForMultilineValue(options: {
  message: string;
  placeholder?: string;
  promptMarker?: string;
  interruptMessage?: string;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
}): Promise<MultilinePromptResult> {
  if (options.promptAdapter?.multilineText) {
    const value = await options.promptAdapter.multilineText({
      message: options.message,
      placeholder: options.placeholder,
      promptMarker: options.promptMarker,
      interruptMessage: options.interruptMessage,
    });

    if (value === '\u0004') {
      return END_OF_INPUT;
    }

    if (value === '\u0003') {
      options.promptAdapter.description(options.interruptMessage || options.messages.chatExitHint);
      return INTERRUPTED_INPUT;
    }

    return value;
  }

  return readChatInput({
    message: options.message,
    promptMarker: options.promptMarker,
    interruptMessage: options.interruptMessage,
  });
}

export async function promptForSelection<T extends string>(options: {
  message: string;
  options: Array<{
    value: T;
    label: string;
    hint?: string;
  }>;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
}): Promise<T> {
  const prompt = options.promptAdapter || await createClackPromptAdapter(options.messages);

  if (!prompt.select) {
    throw new CliError('select prompt is not available');
  }

  return prompt.select({
    message: options.message,
    options: options.options,
  });
}

export async function confirmDestructive(options: {
  force?: boolean;
  message: string;
  messages: PromptMessages;
  promptAdapter?: PromptAdapter;
}): Promise<void> {
  if (options.force) {
    return;
  }

  const prompt = options.promptAdapter || await createClackPromptAdapter(options.messages);
  const confirmed = await prompt.confirm({
    message: options.message,
    initialValue: false,
  });

  if (!confirmed) {
    throw new CliError('cancelled');
  }
}
