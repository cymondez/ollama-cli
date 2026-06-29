import { UpstreamError } from '../core/errors.js';
import type { OllamaInstance, UrlTestResult } from '../core/types.js';

export interface OllamaClientOptions {
  fetch?: typeof fetch;
}

export class OllamaClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(baseUrl: string, options: OllamaClientOptions = {}) {
    this.baseUrl = String(baseUrl || '').replace(/\/+$/, '');
    this.fetchImpl = options.fetch || globalThis.fetch;
  }

  async get(path: string): Promise<unknown> {
    return this.request(path, { method: 'GET' });
  }

  async post(path: string, body: unknown): Promise<unknown> {
    return this.request(path, { method: 'POST', body });
  }

  async delete(path: string, body: unknown): Promise<unknown> {
    return this.request(path, { method: 'DELETE', body });
  }

  async request(path: string, options: { method?: string; body?: unknown } = {}): Promise<unknown> {
    if (!this.fetchImpl) {
      throw new UpstreamError('fetch API is not available in this Node.js runtime');
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: options.method || 'GET',
      headers: options.body
        ? { 'content-type': 'application/json' }
        : undefined,
      body: options.body
        ? JSON.stringify(options.body)
        : undefined,
    });

    const text = await response.text();

    if (!response.ok) {
      let message = text || response.statusText;

      try {
        const json = JSON.parse(text) as { error?: { message?: string } | string };
        message = typeof json.error === 'object'
          ? json.error.message || message
          : json.error || message;
      } catch {
        // Keep the upstream text if it is not JSON.
      }

      throw new UpstreamError(`ollama request failed: ${message}`, {
        status: response.status,
        path,
      });
    }

    if (!text) {
      return null;
    }

    try {
      return JSON.parse(text) as unknown;
    } catch (error) {
      throw new UpstreamError(`invalid JSON response from Ollama: ${(error as Error).message}`, {
        status: response.status,
        path,
      });
    }
  }

  async stream(path: string, body: unknown, write: (chunk: string) => void = (chunk) => process.stdout.write(chunk)): Promise<void> {
    if (!this.fetchImpl) {
      throw new UpstreamError('fetch API is not available in this Node.js runtime');
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new UpstreamError(`ollama request failed: ${text || response.statusText}`, {
        status: response.status,
        path,
      });
    }

    if (!response.body) {
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      write(decoder.decode(value, { stream: true }));
    }

    const tail = decoder.decode();
    if (tail) {
      write(tail);
    }
  }

  async streamChatContent(body: unknown, write: (chunk: string) => void = (chunk) => process.stdout.write(chunk)): Promise<string> {
    if (!this.fetchImpl) {
      throw new UpstreamError('fetch API is not available in this Node.js runtime');
    }

    const response = await this.fetchImpl(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new UpstreamError(`ollama request failed: ${text || response.statusText}`, {
        status: response.status,
        path: '/api/chat',
      });
    }

    if (!response.body) {
      return '';
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';

    const flushLine = (line: string): void => {
      if (!line.trim()) {
        return;
      }

      const json = JSON.parse(line) as { message?: { content?: string } };
      const nextContent = json.message?.content;

      if (nextContent) {
        content += nextContent;
        write(nextContent);
      }
    };

    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        flushLine(line);
      }
    }

    buffer += decoder.decode();
    flushLine(buffer);

    return content;
  }

  listModels(): Promise<unknown> {
    return this.get('/api/tags');
  }

  listRunningModels(): Promise<unknown> {
    return this.get('/api/ps');
  }

  chat(body: unknown): Promise<unknown> {
    return this.post('/api/chat', body);
  }

  streamChat(body: unknown): Promise<void> {
    return this.stream('/api/chat', body);
  }

  generate(body: unknown): Promise<unknown> {
    return this.post('/api/generate', body);
  }

  streamGenerate(body: unknown): Promise<void> {
    return this.stream('/api/generate', body);
  }

  pullModel(body: unknown): Promise<unknown> {
    return this.post('/api/pull', body);
  }

  streamPullModel(body: unknown, write?: (chunk: string) => void): Promise<void> {
    return this.stream('/api/pull', body, write);
  }

  pushModel(body: unknown): Promise<unknown> {
    return this.post('/api/push', body);
  }

  streamPushModel(body: unknown): Promise<void> {
    return this.stream('/api/push', body);
  }

  showModel(body: unknown): Promise<unknown> {
    return this.post('/api/show', body);
  }

  createModel(body: unknown): Promise<unknown> {
    return this.post('/api/create', body);
  }

  streamCreateModel(body: unknown): Promise<void> {
    return this.stream('/api/create', body);
  }

  copyModel(body: unknown): Promise<unknown> {
    return this.post('/api/copy', body);
  }

  deleteModel(body: unknown): Promise<unknown> {
    return this.delete('/api/delete', body);
  }

  embed(body: unknown): Promise<unknown> {
    return this.post('/api/embed', body);
  }

  version(): Promise<unknown> {
    return this.get('/api/version');
  }
}

export function createOllamaClient(instance: OllamaInstance, options: OllamaClientOptions = {}): OllamaClient {
  return new OllamaClient(instance.url, options);
}

export async function testOllamaUrl(url: string, options: OllamaClientOptions = {}): Promise<UrlTestResult> {
  try {
    const client = new OllamaClient(url, options);
    await client.get('/api/version');
    return {
      ok: true,
      message: 'ok',
    };
  } catch (error) {
    return {
      ok: false,
      message: (error as Error).message,
    };
  }
}
