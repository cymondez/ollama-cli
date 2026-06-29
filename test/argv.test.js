import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArgv, rewriteArgv } from '../dist/core/argv.js';

const config = {
  instances: {
    localhost: {
      url: 'http://localhost:11434',
    },
  },
};

test('rewrites valid instance command before commander parsing', () => {
  assert.deepEqual(
    rewriteArgv(['node', 'ollama-cli', 'localhost', 'ps'], config),
    ['node', 'ollama-cli', '--instance', 'localhost', 'ps'],
  );
});

test('preserves command options during rewrite', () => {
  assert.deepEqual(
    rewriteArgv(['node', 'ollama-cli', 'localhost', 'ps', '--json'], config),
    ['node', 'ollama-cli', '--instance', 'localhost', 'ps', '--json'],
  );
});

test('rewrites valid instance command help', () => {
  assert.deepEqual(
    normalizeArgv(['node', 'ollama-cli', 'localhost', 'run', '--help'], config),
    ['node', 'ollama-cli', '--instance', 'localhost', 'run', '--help'],
  );
});

test('does not rewrite config commands', () => {
  assert.deepEqual(
    normalizeArgv(['node', 'ollama-cli', 'config', 'list'], config),
    ['node', 'ollama-cli', 'config', 'list'],
  );
});

test('reports unknown instance before commander unknown-command fallback', () => {
  assert.throws(
    () => normalizeArgv(['node', 'ollama-cli', 'foo', 'ps'], config),
    /unknown instance: foo/,
  );
});

test('reports unknown command after valid instance', () => {
  assert.throws(
    () => normalizeArgv(['node', 'ollama-cli', 'localhost', 'foo'], config),
    /unknown command: foo/,
  );
});

test('reports missing command after valid instance', () => {
  assert.throws(
    () => normalizeArgv(['node', 'ollama-cli', 'localhost'], config),
    /missing command/,
  );
});
