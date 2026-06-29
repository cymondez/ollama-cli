interface PullProgressEvent {
  status?: string;
  digest?: string;
  total?: number;
  completed?: number;
  error?: string | {
    message?: string;
  };
}

interface PullProgressState {
  status: string;
  digest: string;
  total?: number;
  completed?: number;
}

interface PullProgressOutput {
  isTTY?: boolean;
  write(chunk: string): unknown;
}

export interface PullProgressRendererOptions {
  output?: PullProgressOutput;
  barWidth?: number;
}

function formatBytes(value: unknown): string {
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

function shortDigest(digest: string): string {
  return digest.replace(/^sha256:/, '').slice(0, 12);
}

function progressPercent(state: PullProgressState): number {
  if (!state.total || state.total <= 0 || !state.completed) {
    return state.completed ? 100 : 0;
  }

  return Math.max(0, Math.min(100, Math.floor((state.completed / state.total) * 100)));
}

function progressBar(percent: number, width: number): string {
  const filled = Math.max(0, Math.min(width, Math.round((percent / 100) * width)));
  return `▕${'█'.repeat(filled)}${' '.repeat(width - filled)}▏`;
}

export function formatPullProgressLine(state: PullProgressState, barWidth = 40): string {
  const percent = progressPercent(state);
  const size = formatBytes(state.total);
  const suffix = size ? ` ${size}` : '';

  return `${state.status} ${shortDigest(state.digest)}: ${String(percent).padStart(3)}% ${progressBar(percent, barWidth)}${suffix}`;
}

export class PullProgressRenderer {
  private readonly output: PullProgressOutput;
  private readonly barWidth: number;
  private buffer = '';
  private activeDigest = '';
  private wroteActiveLine = false;
  private lastStatus = '';
  private succeeded = false;
  private sawEvent = false;

  constructor(options: PullProgressRendererOptions = {}) {
    this.output = options.output || process.stdout;
    this.barWidth = options.barWidth ?? 40;
  }

  write(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() || '';

    for (const line of lines) {
      this.handleLine(line);
    }
  }

  end(): void {
    if (this.buffer.trim()) {
      this.handleLine(this.buffer);
    }
    this.buffer = '';

    if (this.wroteActiveLine) {
      this.output.write('\n');
      this.wroteActiveLine = false;
    }

    if (!this.succeeded) {
      const status = this.lastStatus
        ? ` after "${this.lastStatus}"`
        : this.sawEvent
          ? ''
          : ' without progress events';
      throw new Error(`ollama pull did not complete${status}`);
    }
  }

  private handleLine(line: string): void {
    if (!line.trim()) {
      return;
    }

    const event = JSON.parse(line) as PullProgressEvent;
    this.sawEvent = true;

    if (event.error) {
      if (this.wroteActiveLine) {
        this.output.write('\n');
        this.wroteActiveLine = false;
      }

      const message = typeof event.error === 'object'
        ? event.error.message || JSON.stringify(event.error)
        : event.error;
      throw new Error(`ollama pull failed: ${message}`);
    }

    if (!event.status) {
      return;
    }

    this.lastStatus = event.status;

    if (event.status === 'success') {
      this.succeeded = true;
    }

    if (!event.digest) {
      this.writeStatus(event.status);
      return;
    }

    this.writeProgress({
      status: event.status,
      digest: event.digest,
      total: event.total,
      completed: event.completed,
    });
  }

  private writeStatus(status: string): void {
    if (this.wroteActiveLine) {
      this.output.write('\n');
      this.wroteActiveLine = false;
    }

    this.activeDigest = '';
    this.output.write(`${status}\n`);
  }

  private writeProgress(state: PullProgressState): void {
    const line = formatPullProgressLine(state, this.barWidth);
    const sameDigest = this.activeDigest === state.digest;
    const prefix = sameDigest && this.wroteActiveLine
      ? '\r\u001B[2K'
      : this.wroteActiveLine
        ? '\n'
        : '';

    this.output.write(`${prefix}${line}`);
    this.activeDigest = state.digest;
    this.wroteActiveLine = true;
  }
}
