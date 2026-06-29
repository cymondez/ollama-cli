import { runCli } from './commands/program.js';

export async function main(argv: string[] = process.argv): Promise<void> {
  try {
    await runCli(argv);
  } catch (error) {
    console.error((error as Error).message);
    process.exit((error as { exitCode?: number }).exitCode || 1);
  }
}
