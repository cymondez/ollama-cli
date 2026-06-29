import test from 'node:test';
import assert from 'node:assert/strict';
import { PullProgressRenderer, formatPullProgressLine } from '../dist/ui/pull-progress.js';

function captureRenderer() {
  const chunks = [];
  const renderer = new PullProgressRenderer({
    barWidth: 10,
    output: {
      isTTY: true,
      write(chunk) {
        chunks.push(chunk);
      },
    },
  });

  return {
    renderer,
    output: () => chunks.join(''),
  };
}

test('formats pull progress line with native-like progress bar', () => {
  assert.equal(
    formatPullProgressLine({
      status: 'pulling',
      digest: 'sha256:6540411d9e4ca638983e905959188e1be74db7ff62151c69d71a6f2748584f68',
      total: 1024,
      completed: 512,
    }, 10),
    'pulling 6540411d9e4c:  50% ▕█████     ▏ 1.0 KB',
  );
});

test('renders repeated digest updates on the same progress line', () => {
  const { renderer, output } = captureRenderer();

  renderer.write(`${JSON.stringify({ status: 'pulling manifest' })}\n`);
  renderer.write(`${JSON.stringify({
    status: 'pulling',
    digest: 'sha256:6540411d9e4ca638983e905959188e1be74db7ff62151c69d71a6f2748584f68',
    total: 100,
  })}\n`);
  renderer.write(`${JSON.stringify({
    status: 'pulling',
    digest: 'sha256:6540411d9e4ca638983e905959188e1be74db7ff62151c69d71a6f2748584f68',
    total: 100,
    completed: 50,
  })}\n`);
  renderer.write(`${JSON.stringify({ status: 'verifying sha256 digest' })}\n`);
  renderer.write(`${JSON.stringify({ status: 'success' })}\n`);
  renderer.end();

  assert.doesNotMatch(output(), /\{"status"/);
  assert.match(output(), /pulling manifest\n/);
  assert.match(output(), /pulling 6540411d9e4c:/);
  assert.match(output(), /\r\u001B\[2Kpulling 6540411d9e4c:  50%/);
  assert.match(output(), /verifying sha256 digest\nsuccess\n/);
});

test('throws when pull stream reports an error event', () => {
  const { renderer } = captureRenderer();

  renderer.write(`${JSON.stringify({ status: 'pulling manifest' })}\n`);

  assert.throws(
    () => renderer.write(`${JSON.stringify({ error: 'pull model manifest: file does not exist' })}\n`),
    /ollama pull failed: pull model manifest: file does not exist/,
  );
});

test('throws when pull stream ends without success', () => {
  const { renderer } = captureRenderer();

  renderer.write(`${JSON.stringify({ status: 'pulling manifest' })}\n`);

  assert.throws(
    () => renderer.end(),
    /ollama pull did not complete after "pulling manifest"/,
  );
});
