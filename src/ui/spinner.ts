interface SpinnerOutput {
  isTTY?: boolean;
  write(chunk: string): unknown;
}

export interface SpinnerOptions {
  enabled?: boolean;
  intervalMs?: number;
  output?: SpinnerOutput;
}

const WAITING_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export function startWaitingSpinner(options: SpinnerOptions = {}): () => void {
  const output = options.output || process.stderr;
  const enabled = options.enabled ?? Boolean(output.isTTY);

  if (!enabled) {
    return () => {};
  }

  let frameIndex = 0;
  output.write(`\n${WAITING_FRAMES[frameIndex]} `);

  const timer = setInterval(() => {
    frameIndex = (frameIndex + 1) % WAITING_FRAMES.length;
    output.write(`\r${WAITING_FRAMES[frameIndex]} `);
  }, options.intervalMs || 80);

  return () => {
    clearInterval(timer);
    output.write('\r\x1b[2K');
  };
}

export async function withWaitingSpinner<T>(task: Promise<T>, options: SpinnerOptions = {}): Promise<T> {
  const stop = startWaitingSpinner(options);

  try {
    return await task;
  } finally {
    stop();
  }
}
