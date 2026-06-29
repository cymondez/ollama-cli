import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { runCli as runCliInProcess } from '../dist/commands/program.js';

const binPath = path.resolve('bin/ollama-cli.js');

function tmpConfigPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ollama-cli-test-'));
  return path.join(dir, 'config.json');
}

function runCli(args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [binPath, ...args], {
      env: {
        ...process.env,
        OLLAMA_CLI_CONFIG: options.configPath || tmpConfigPath(),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.on('close', (code) => {
      resolve({
        code,
        stdout,
        stderr,
      });
    });
  });
}

function writeConfig(configPath, config) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
}

async function withMockOllama(handler) {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    let rawBody = '';
    for await (const chunk of request) {
      rawBody += chunk;
    }

    const captured = {
      method: request.method,
      url: request.url,
    };

    if (rawBody) {
      captured.body = JSON.parse(rawBody);
    }

    requests.push(captured);

    if (request.url === '/api/tags') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({
        models: [
          {
            name: 'llama3.2',
            size: 1024,
            modified_at: '2026-06-28T00:00:00Z',
          },
        ],
      }));
      return;
    }

    if (request.url === '/api/ps') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({
        models: [
            {
              name: 'llama3.2',
              digest: '7fbdbf8f5e45a75bb122155ed546e765b4d9c53a1285f62fd9f506baa1c5a47e',
              size: 1024,
              size_vram: 1024,
              context_length: 8192,
              expires_at: new Date(Date.now() + 13 * 60 * 1000).toISOString(),
            },
        ],
      }));
      return;
    }

    if (request.url === '/api/version') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ version: '0.0.0-test' }));
      return;
    }

    if (request.url === '/api/chat') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({
        message: {
          role: 'assistant',
          content: 'chat ok',
        },
      }));
      return;
    }

    if (request.url === '/api/generate') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ response: 'generate ok' }));
      return;
    }

    if (request.url === '/api/pull') {
      if (captured.body?.stream) {
        response.setHeader('content-type', 'application/x-ndjson');
        response.end(`${JSON.stringify({ status: 'success' })}\n`);
        return;
      }

      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ ok: true, body: captured.body ?? null }));
      return;
    }

    if (
      request.url === '/api/push'
      || request.url === '/api/show'
      || request.url === '/api/create'
      || request.url === '/api/copy'
      || request.url === '/api/delete'
      || request.url === '/api/embed'
    ) {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ ok: true, body: captured.body ?? null }));
      return;
    }

    response.statusCode = 404;
    response.end(JSON.stringify({ error: 'not found' }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    return await handler(`http://127.0.0.1:${address.port}`, requests);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('top-level help does not list instance aliases', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const result = await runCli(['--help'], { configPath });

  assert.equal(result.code, 0);
  assert.match(result.stdout, /Commands:/);
  assert.match(result.stdout, /\bps\b/);
  assert.match(result.stdout, /\bls\b/);
  assert.match(result.stdout, /\bconfig\b/);
  const commandsSection = result.stdout.split('Commands:')[1].split('Examples:')[0];
  assert.doesNotMatch(commandsSection, /localhost/);
});

test('config add, list alias, and remove alias manage instances', async () => {
  const configPath = tmpConfigPath();

  const add = await runCli(['config', 'add', 'localhost', '--url', 'http://localhost:11434', '--ignore-test'], { configPath });
  assert.equal(add.code, 0, add.stderr);
  assert.match(add.stdout, /Added instance 'localhost'/);

  const list = await runCli(['config', 'ls'], { configPath });
  assert.equal(list.code, 0, list.stderr);
  assert.match(list.stdout, /localhost/);
  assert.match(list.stdout, /http:\/\/localhost:11434/);

  const remove = await runCli(['config', 'rm', 'localhost', '--force'], { configPath });
  assert.equal(remove.code, 0, remove.stderr);
  assert.match(remove.stdout, /Removed instance 'localhost'/);
});

test('config add rejects reserved aliases', async () => {
  const result = await runCli(['config', 'add', 'ps', '--url', 'http://localhost:11434', '--ignore-test']);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /'ps' is reserved and cannot be used as an instance name/);
});

test('config add rejects existing aliases', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const result = await runCli(['config', 'add', 'localhost', '--url', 'http://127.0.0.1:11434', '--ignore-test'], { configPath });

  assert.equal(result.code, 1);
  assert.match(result.stderr, /instance 'localhost' already exists/);
});

test('config modify updates existing aliases', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const modify = await runCli(['config', 'modify', 'localhost', '--url', 'http://127.0.0.1:11434', '--ignore-test'], { configPath });
  assert.equal(modify.code, 0, modify.stderr);
  assert.match(modify.stdout, /Modified instance 'localhost'/);

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(config.instances.localhost.url, 'http://127.0.0.1:11434');
});

test('config m aliases modify and rejects missing instances', async () => {
  const configPath = tmpConfigPath();

  const result = await runCli(['config', 'm', 'localhost', '--url', 'http://127.0.0.1:11434', '--ignore-test'], { configPath });

  assert.equal(result.code, 1);
  assert.match(result.stderr, /instance 'localhost' does not exist/);
});

test('config list empty output shows header only', async () => {
  const result = await runCli(['config', 'ls']);

  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'NAME  URL');
});

test('config list empty output supports --no-header', async () => {
  const result = await runCli(['config', 'ls', '--no-header']);

  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, '');
});

test('ls maps to GET /api/tags and supports json output', async () => {
  await withMockOllama(async (url, requests) => {
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });

    const result = await runCli(['localhost', 'ls', '--json'], { configPath });

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(requests[0], { method: 'GET', url: '/api/tags' });
    assert.equal(JSON.parse(result.stdout).models[0].name, 'llama3.2');
  });
});

test('ls empty output shows header only and supports --no-header', async () => {
  const requests = [];
  const server = http.createServer((request, response) => {
    requests.push({ method: request.method, url: request.url });
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ models: [] }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    const url = `http://127.0.0.1:${address.port}`;
    const configPath = tmpConfigPath();
    writeConfig(configPath, { instances: { localhost: { url } } });

    const withHeader = await runCli(['localhost', 'ls'], { configPath });
    assert.equal(withHeader.code, 0, withHeader.stderr);
    assert.equal(withHeader.stdout.trim(), 'NAME  SIZE  MODIFIED');

    const noHeader = await runCli(['localhost', 'ls', '--no-header'], { configPath });
    assert.equal(noHeader.code, 0, noHeader.stderr);
    assert.equal(noHeader.stdout, '');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('ps maps to GET /api/ps and supports json output', async () => {
  await withMockOllama(async (url, requests) => {
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });

    const result = await runCli(['localhost', 'ps', '--json'], { configPath });

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(requests[0], { method: 'GET', url: '/api/ps' });
    assert.equal(JSON.parse(result.stdout).models[0].name, 'llama3.2');
  });
});

test('ps table output follows native ollama header', async () => {
  await withMockOllama(async (url) => {
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });

    const result = await runCli(['localhost', 'ps'], { configPath });

    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout.split(/\r?\n/)[0], /^NAME\s+ID\s+SIZE\s+PROCESSOR\s+CONTEXT\s+UNTIL$/);
    assert.match(result.stdout, /7fbdbf8f5e45/);
    assert.doesNotMatch(result.stdout, /7fbdbf8f5e45a75b/);
    assert.match(result.stdout, /100% GPU/);
    assert.match(result.stdout, /13 minutes from now/);
    assert.doesNotMatch(result.stdout, /VRAM/);
    assert.doesNotMatch(result.stdout, /EXPIRES/);
  });
});

test('run help uses positional model and prompt option', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const result = await runCli(['localhost', 'run', '--help'], { configPath });

  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /Usage: ollama-cli run \[options\] \[model\]/);
  assert.match(result.stdout, /--prompt <prompt>/);
  assert.match(result.stdout, /--num_ctx <value>/);
  assert.match(result.stdout, /--keep_alive <value>/);
  assert.doesNotMatch(result.stdout, /--model <model>/);
});

test('run without prompt preloads model and enters interactive chat', async () => {
  const requests = [];
  const multilineOptions = [];
  const descriptions = [];
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const textResponses = ['\u0003', 'Hello', '/bye'];
  const promptAdapter = {
    async multilineText(options) {
      multilineOptions.push(options);
      return textResponses.shift();
    },
    async text() {
      throw new Error('text prompt should not handle interactive chat input');
    },
    async confirm() {
      return true;
    },
    description(message) {
      descriptions.push(message);
    },
  };
  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({
        models: [{ name: 'llama3.2' }],
      }), { status: 200 });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;
  const logs = [];

  try {
    console.log = (message) => {
      logs.push(String(message));
    };
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'llama3.2'], {
      configPath,
      promptAdapter,
      fetch,
      locale: 'en',
    });
  } finally {
    console.log = originalLog;
  }

  assert.deepEqual(requests[0], {
    method: 'GET',
    url: '/api/tags',
    body: undefined,
  });
  assert.deepEqual(requests[1], {
    method: 'POST',
    url: '/api/chat',
    body: {
      model: 'llama3.2',
      messages: [],
      stream: false,
    },
  });
  assert.deepEqual(requests[2], {
    method: 'POST',
    url: '/api/chat',
    body: {
      model: 'llama3.2',
      messages: [{ role: 'user', content: 'Hello' }],
      stream: false,
    },
  });
  assert.equal(multilineOptions[0].promptMarker, '>>>');
  assert.equal(multilineOptions[0].placeholder, undefined);
  assert.equal(multilineOptions[0].interruptMessage, 'Use Ctrl + d or /bye to exit.');
  assert.deepEqual(descriptions, ['Use Ctrl + d or /bye to exit.']);
  assert.equal(requests[2].body.messages[0].content, 'Hello');
  assert.doesNotMatch(requests[2].body.messages[0].content, /^>>>/);
});

test('run interactive slash commands update session and call matching APIs', async () => {
  const requests = [];
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const inputs = [
    '/?',
    '/set parameter temperature 0.5',
    '/set system Be brief',
    '/set format json',
    '/set template {{ .Prompt }}',
    'Hello',
    '/clear',
    'Again',
    '/load other-model',
    '/save saved-model',
    '/bye',
  ];
  const promptAdapter = {
    async multilineText() {
      return inputs.shift();
    },
    async text() {
      throw new Error('text prompt should not handle interactive chat input');
    },
    async confirm() {
      return true;
    },
    description() {},
  };
  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({
        models: [{ name: 'llama3.2' }, { name: 'other-model' }],
      }), { status: 200 });
    }

    if (String(url).endsWith('/api/create')) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;
  const logs = [];

  try {
    console.log = (message) => {
      logs.push(String(message));
    };
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'llama3.2'], {
      configPath,
      promptAdapter,
      fetch,
      locale: 'en',
    });
  } finally {
    console.log = originalLog;
  }

  assert.deepEqual(requests.map((request) => request.url), [
    '/api/tags',
    '/api/chat',
    '/api/chat',
    '/api/chat',
    '/api/tags',
    '/api/chat',
    '/api/create',
  ]);
  assert.deepEqual(requests[2].body, {
    model: 'llama3.2',
    messages: [
      { role: 'system', content: 'Be brief' },
      { role: 'user', content: 'Hello' },
    ],
    stream: false,
    options: {
      temperature: 0.5,
    },
    format: 'json',
    template: '{{ .Prompt }}',
  });
  assert.deepEqual(requests[3].body.messages, [
    { role: 'system', content: 'Be brief' },
    { role: 'user', content: 'Again' },
  ]);
  assert.equal(requests[5].body.model, 'other-model');
  assert.deepEqual(requests[5].body.messages, []);
  assert.deepEqual(requests[6].body, {
    model: 'saved-model',
    from: 'other-model',
    messages: [],
    stream: false,
  });
  assert.match(logs[0], /Use """ to begin a multi-line message/);
  assert.match(logs[0], /\.jpg, \.jpeg, \.png, or \.webp images/);
  assert.doesNotMatch(logs[0], /\.wav/);
});

test('run interactive chat supports triple-quoted multiline messages and image paths', async () => {
  const requests = [];
  const configPath = tmpConfigPath();
  const imagePath = path.join(path.dirname(configPath), 'sample.png');
  fs.writeFileSync(imagePath, Buffer.from('image-bytes'));
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const inputs = [
    'line 1\nline 2',
    `${imagePath} describe this image`,
    '/bye',
  ];
  const promptAdapter = {
    async multilineText() {
      return inputs.shift();
    },
    async text() {
      throw new Error('text prompt should not handle interactive chat input');
    },
    async confirm() {
      return true;
    },
    description() {},
  };
  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({
        models: [{ name: 'llama3.2' }],
      }), { status: 200 });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;
  const originalError = console.error;

  try {
    console.log = () => {};
    console.error = () => {};
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'llama3.2'], {
      configPath,
      promptAdapter,
      fetch,
      locale: 'en',
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }

  assert.equal(requests[2].body.messages[0].content, 'line 1\nline 2');
  assert.deepEqual(requests[3].body.messages[2], {
    role: 'user',
    content: 'describe this image',
    images: [Buffer.from('image-bytes').toString('base64')],
  });
});

test('run pulls missing model before chat', async () => {
  const requests = [];
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({ models: [] }), { status: 200 });
    }

    if (String(url).endsWith('/api/pull')) {
      return new Response(`${JSON.stringify({ status: 'success' })}\n`, {
        status: 200,
        headers: {
          'content-type': 'application/x-ndjson',
        },
      });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;
  const originalWrite = process.stdout.write;

  try {
    console.log = () => {};
    process.stdout.write = () => true;
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'missing-model', '--prompt', 'Hello'], {
      configPath,
      fetch,
      locale: 'en',
    });
  } finally {
    console.log = originalLog;
    process.stdout.write = originalWrite;
  }

  assert.equal(requests[0].url, '/api/tags');
  assert.deepEqual(requests[1], {
    method: 'POST',
    url: '/api/pull',
    body: {
      model: 'missing-model',
      stream: true,
    },
  });
  assert.deepEqual(requests[2], {
    method: 'POST',
    url: '/api/chat',
    body: {
      model: 'missing-model',
      messages: [{ role: 'user', content: 'Hello' }],
      stream: false,
    },
  });
});

test('pull renders NDJSON progress as progress bars', async () => {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    let rawBody = '';
    for await (const chunk of request) {
      rawBody += chunk;
    }

    requests.push({
      method: request.method,
      url: request.url,
      body: rawBody ? JSON.parse(rawBody) : undefined,
    });

    response.setHeader('content-type', 'application/x-ndjson');
    response.write(`${JSON.stringify({ status: 'pulling manifest' })}\n`);
    response.write(`${JSON.stringify({
      status: 'pulling',
      digest: 'sha256:6540411d9e4ca638983e905959188e1be74db7ff62151c69d71a6f2748584f68',
      total: 1024,
    })}\n`);
    response.write(`${JSON.stringify({
      status: 'pulling',
      digest: 'sha256:6540411d9e4ca638983e905959188e1be74db7ff62151c69d71a6f2748584f68',
      total: 1024,
      completed: 1024,
    })}\n`);
    response.write(`${JSON.stringify({ status: 'verifying sha256 digest' })}\n`);
    response.write(`${JSON.stringify({ status: 'writing manifest' })}\n`);
    response.end(`${JSON.stringify({ status: 'success' })}\n`);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url: `http://127.0.0.1:${address.port}`,
        },
      },
    });

    const result = await runCli(['localhost', 'pull', 'ornith:9b'], { configPath });

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(requests[0], {
      method: 'POST',
      url: '/api/pull',
      body: {
        model: 'ornith:9b',
        stream: true,
      },
    });
    assert.doesNotMatch(result.stdout, /\{"status"/);
    assert.match(result.stdout, /pulling manifest/);
    assert.match(result.stdout, /pulling 6540411d9e4c: 100%/);
    assert.match(result.stdout, /▕█+/);
    assert.match(result.stdout, /verifying sha256 digest/);
    assert.match(result.stdout, /writing manifest/);
    assert.match(result.stdout, /success/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('pull reports NDJSON error events instead of exiting silently', async () => {
  const server = http.createServer(async (_request, response) => {
    response.setHeader('content-type', 'application/x-ndjson');
    response.write(`${JSON.stringify({ status: 'pulling manifest' })}\n`);
    response.end(`${JSON.stringify({ error: 'pull model manifest: file does not exist' })}\n`);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url: `http://127.0.0.1:${address.port}`,
        },
      },
    });

    const result = await runCli(['localhost', 'pull', 'missing:latest'], { configPath });

    assert.equal(result.code, 1);
    assert.match(result.stdout, /pulling manifest/);
    assert.match(result.stderr, /ollama pull failed: pull model manifest: file does not exist/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('run interactive chat exits on Ctrl+D without sending a user message', async () => {
  const requests = [];
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const promptAdapter = {
    async multilineText() {
      return '\u0004';
    },
    async text() {
      throw new Error('text prompt should not handle interactive chat input');
    },
    async confirm() {
      return true;
    },
    description() {},
  };
  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({
        models: [{ name: 'llama3.2' }],
      }), { status: 200 });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };

  await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'llama3.2'], {
    configPath,
    promptAdapter,
    fetch,
    locale: 'en',
  });

  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1], {
    method: 'POST',
    url: '/api/chat',
    body: {
      model: 'llama3.2',
      messages: [],
      stream: false,
    },
  });
});

test('run maps num_ctx and keep_alive to chat request body', async () => {
  await withMockOllama(async (url, requests) => {
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });

    const numeric = await runCli(['localhost', 'run', 'llama3.2', '--prompt', 'Hello', '--num_ctx', '8192', '--keep_alive', '10m', '--json'], { configPath });
    assert.equal(numeric.code, 0, numeric.stderr);
    assert.deepEqual(requests[1].body, {
      model: 'llama3.2',
      messages: [{ role: 'user', content: 'Hello' }],
      stream: false,
      options: {
        num_ctx: 8192,
      },
      keep_alive: '10m',
    });

    requests.length = 0;

    const shorthand = await runCli(['localhost', 'run', 'llama3.2', '--prompt', 'Hello', '--num_ctx', '8k', '--json'], { configPath });
    assert.equal(shorthand.code, 0, shorthand.stderr);
    assert.deepEqual(requests[1].body.options, {
      num_ctx: 8192,
    });
  });
});

test('run shows waiting spinner while waiting for non-stream chat response', async () => {
  const configPath = tmpConfigPath();
  const spinnerChunks = [];
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const fetch = async (url) => {
    if (String(url).endsWith('/api/tags')) {
      return new Response(JSON.stringify({
        models: [{ name: 'llama3.2' }],
      }), { status: 200 });
    }

    await new Promise((resolve) => setTimeout(resolve, 15));
    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: 'chat ok',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;

  try {
    console.log = () => {};
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'run', 'llama3.2', '--prompt', 'Hello'], {
      configPath,
      fetch,
      locale: 'en',
      spinner: {
        enabled: true,
        intervalMs: 1000,
        output: {
          write(chunk) {
            spinnerChunks.push(chunk);
          },
        },
      },
    });
  } finally {
    console.log = originalLog;
  }

  assert.match(spinnerChunks.join(''), /\n⠋ /);
});

test('stop without model selects a running model', async () => {
  const requests = [];
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const promptAdapter = {
    async text() {
      throw new Error('text prompt should not be used when running models are available');
    },
    async select(options) {
      assert.deepEqual(options.options.map((option) => option.value), ['gemma4:e2b']);
      return 'gemma4:e2b';
    },
    async confirm() {
      return true;
    },
    description() {},
  };
  const fetch = async (url, options = {}) => {
    requests.push({
      method: options.method,
      url: new URL(String(url)).pathname,
      body: options.body ? JSON.parse(String(options.body)) : undefined,
    });

    if (String(url).endsWith('/api/ps')) {
      return new Response(JSON.stringify({
        models: [{ name: 'gemma4:e2b' }],
      }), { status: 200 });
    }

    return new Response(JSON.stringify({
      message: {
        role: 'assistant',
        content: '',
      },
    }), { status: 200 });
  };
  const originalLog = console.log;

  try {
    console.log = () => {};
    await runCliInProcess(['node', 'ollama-cli', 'localhost', 'stop'], {
      configPath,
      promptAdapter,
      fetch,
      locale: 'en',
    });
  } finally {
    console.log = originalLog;
  }

  assert.deepEqual(requests, [
    {
      method: 'GET',
      url: '/api/ps',
      body: undefined,
    },
    {
      method: 'POST',
      url: '/api/chat',
      body: {
        model: 'gemma4:e2b',
        messages: [],
        keep_alive: 0,
      },
    },
  ]);
});

test('service commands map to DESIGN.service.md REST endpoints', async () => {
  const cases = [
    {
      args: ['run', 'llama3.2', '--prompt', 'Hello', '--json'],
      expected: {
        method: 'POST',
        url: '/api/chat',
        body: {
          model: 'llama3.2',
          messages: [{ role: 'user', content: 'Hello' }],
          stream: false,
        },
      },
    },
    {
      args: ['generate', 'llama3.2', '--prompt', 'Hello', '--json'],
      expected: {
        method: 'POST',
        url: '/api/generate',
        body: {
          model: 'llama3.2',
          prompt: 'Hello',
          stream: false,
        },
      },
    },
    {
      args: ['pull', 'llama3.2'],
      expected: {
        method: 'POST',
        url: '/api/pull',
        body: {
          model: 'llama3.2',
          stream: true,
        },
      },
    },
    {
      args: ['push', 'my-model', '--json'],
      expected: {
        method: 'POST',
        url: '/api/push',
        body: {
          model: 'my-model',
          stream: false,
        },
      },
    },
    {
      args: ['show', 'llama3.2', '--json'],
      expected: {
        method: 'POST',
        url: '/api/show',
        body: {
          model: 'llama3.2',
        },
      },
    },
    {
      args: ['cp', 'llama3.2', 'llama3.2-copy', '--json'],
      expected: {
        method: 'POST',
        url: '/api/copy',
        body: {
          source: 'llama3.2',
          destination: 'llama3.2-copy',
        },
      },
    },
    {
      args: ['rm', 'llama3.2', '--force', '--json'],
      expected: {
        method: 'DELETE',
        url: '/api/delete',
        body: {
          model: 'llama3.2',
        },
      },
    },
    {
      args: ['stop', 'llama3.2', '--force', '--json'],
      expected: {
        method: 'POST',
        url: '/api/chat',
        body: {
          model: 'llama3.2',
          messages: [],
          keep_alive: 0,
        },
      },
    },
    {
      args: ['version'],
      expected: {
        method: 'GET',
        url: '/api/version',
      },
    },
    {
      args: ['embed', 'nomic-embed-text', '--input', 'Hello world', '--json'],
      expected: {
        method: 'POST',
        url: '/api/embed',
        body: {
          model: 'nomic-embed-text',
          input: 'Hello world',
        },
      },
    },
  ];

  for (const item of cases) {
    await withMockOllama(async (url, requests) => {
      const configPath = tmpConfigPath();
      writeConfig(configPath, {
        instances: {
          localhost: {
            url,
          },
        },
      });

      const result = await runCli(['localhost', ...item.args], { configPath });

      assert.equal(result.code, 0, `${item.args.join(' ')}\n${result.stderr}`);
      assert.deepEqual(requests[requests.length - 1], item.expected);
    });
  }
});

test('create reads Modelfile and maps supported instructions to create API', async () => {
  await withMockOllama(async (url, requests) => {
    const configPath = tmpConfigPath();
    const filePath = path.join(path.dirname(configPath), 'Modelfile');
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });
    fs.writeFileSync(filePath, [
      'FROM llama3.2',
      'PARAMETER temperature 0.7',
      'PARAMETER stop "<|end|>"',
      'SYSTEM """Helpful assistant"""',
      'MESSAGE user "Hello"',
      '',
    ].join('\n'));

    const result = await runCli(['localhost', 'create', 'custom-llama', '--file', filePath, '--quantize', 'q4_K_M', '--json'], { configPath });

    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(requests[0], {
      method: 'POST',
      url: '/api/create',
      body: {
        model: 'custom-llama',
        from: 'llama3.2',
        system: 'Helpful assistant',
        parameters: {
          temperature: 0.7,
          stop: '<|end|>',
        },
        messages: [
          {
            role: 'user',
            content: 'Hello',
          },
        ],
        stream: false,
        quantize: 'q4_K_M',
      },
    });
  });
});

test('root version prints ollama-cli package version and instance version calls server', async () => {
  const rootVersion = await runCli(['version']);
  assert.equal(rootVersion.code, 0, rootVersion.stderr);
  assert.equal(rootVersion.stdout.trim(), '1.0.0');

  const rootVersionJsonFlag = await runCli(['version', '--json']);
  assert.equal(rootVersionJsonFlag.code, 1);
  assert.match(rootVersionJsonFlag.stderr, /unknown option '--json'/);

  await withMockOllama(async (url) => {
    const configPath = tmpConfigPath();
    writeConfig(configPath, {
      instances: {
        localhost: {
          url,
        },
      },
    });

    const instanceVersion = await runCli(['localhost', 'version'], { configPath });
    assert.equal(instanceVersion.code, 0, instanceVersion.stderr);
    assert.equal(instanceVersion.stdout.trim(), '0.0.0-test');

    const instanceVersionJsonFlag = await runCli(['localhost', 'version', '--json'], { configPath });
    assert.equal(instanceVersionJsonFlag.code, 1);
    assert.match(instanceVersionJsonFlag.stderr, /unknown option '--json'/);
  });
});

test('instance help is equivalent to root help', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const rootHelp = await runCli(['--help'], { configPath });
  const instanceHelp = await runCli(['localhost', '--help'], { configPath });

  assert.equal(instanceHelp.code, 0, instanceHelp.stderr);
  assert.equal(instanceHelp.stdout, rootHelp.stdout);
});

test('unknown instance returns explicit error', async () => {
  const result = await runCli(['foo', 'ps']);

  assert.equal(result.code, 1);
  assert.match(result.stderr, /unknown instance: foo/);
});

test('unknown command after valid instance returns explicit error', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });

  const result = await runCli(['localhost', 'foo'], { configPath });

  assert.equal(result.code, 1);
  assert.match(result.stderr, /unknown command: foo/);
});

test('help supports Traditional Chinese and Japanese', async () => {
  const zh = await runCli(['--lang', 'zh-TW', '--help']);
  assert.equal(zh.code, 0);
  assert.match(zh.stdout, /多 Ollama instance CLI/);
  assert.match(zh.stdout, /顯示執行中的模型/);

  const ja = await runCli(['--lang', 'ja', '--help']);
  assert.equal(ja.code, 0);
  assert.match(ja.stdout, /複数 Ollama instance CLI/);
  assert.match(ja.stdout, /実行中のモデルを表示/);
});

test('--lang persists display language in config', async () => {
  const configPath = tmpConfigPath();

  const first = await runCli(['--lang', 'zh-TW', '--help'], { configPath });
  assert.equal(first.code, 0);

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(config.language, 'zh-TW');

  const second = await runCli(['--help'], { configPath });
  assert.equal(second.code, 0);
  assert.match(second.stdout, /多 Ollama instance CLI/);
});

test('config lang persists display language', async () => {
  const configPath = tmpConfigPath();

  const setLanguage = await runCli(['config', 'lang', 'ja'], { configPath });
  assert.equal(setLanguage.code, 0, setLanguage.stderr);
  assert.match(setLanguage.stdout, /Display language set to ja/);

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(config.language, 'ja');

  const help = await runCli(['--help'], { configPath });
  assert.equal(help.code, 0);
  assert.match(help.stdout, /複数 Ollama instance CLI/);
});

test('config add missing parameters uses interactive guidance and URL test prompt', async () => {
  await withMockOllama(async (url, requests) => {
    const configPath = tmpConfigPath();
    const promptAdapter = {
      async text({ message }) {
        if (message.includes('name') || message.includes('名稱') || message.includes('名')) {
          return 'localhost';
        }
        return url;
      },
      async confirm() {
        return true;
      },
      description() {},
    };

    await runCliInProcess(['node', 'ollama-cli', 'config', 'add'], {
      configPath,
      promptAdapter,
      locale: 'en',
    });

    assert.deepEqual(requests[0], { method: 'GET', url: '/api/version' });
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(config.instances.localhost.url, url);
  });
});

test('config add failed URL test can return to URL input', async () => {
  const configPath = tmpConfigPath();
  const descriptions = [];
  const textResponses = [
    'localhost',
    'http://bad.example.invalid',
    'http://good.example.test',
  ];
  let confirmCount = 0;
  const promptAdapter = {
    async text() {
      return textResponses.shift();
    },
    async confirm() {
      confirmCount += 1;
      return true;
    },
    description(message) {
      descriptions.push(message);
    },
  };
  const fetch = async (url) => {
    if (String(url).startsWith('http://bad.example.invalid')) {
      return new Response(JSON.stringify({ error: 'nope' }), { status: 500 });
    }

    return new Response(JSON.stringify({ version: 'ok' }), { status: 200 });
  };

  await runCliInProcess(['node', 'ollama-cli', 'config', 'add'], {
    configPath,
    promptAdapter,
    fetch,
    locale: 'en',
  });

  assert.equal(confirmCount, 3);
  assert.equal(descriptions.length, 2);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(config.instances.localhost.url, 'http://good.example.test');
});

test('config modify missing URL uses interactive guidance', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });
  let initialValue;
  const promptAdapter = {
    async text(options) {
      initialValue = options.initialValue;
      return 'http://127.0.0.1:11434';
    },
    async confirm() {
      throw new Error('confirm should not be called when --ignore-test is set');
    },
    description() {},
  };

  await runCliInProcess(['node', 'ollama-cli', 'config', 'modify', 'localhost', '--ignore-test'], {
    configPath,
    promptAdapter,
    locale: 'en',
  });

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(initialValue, 'http://localhost:11434');
  assert.equal(config.instances.localhost.url, 'http://127.0.0.1:11434');
});

test('config remove without force asks for confirmation', async () => {
  const configPath = tmpConfigPath();
  writeConfig(configPath, {
    instances: {
      localhost: {
        url: 'http://localhost:11434',
      },
    },
  });
  let confirmed = false;
  const promptAdapter = {
    async text() {
      return 'localhost';
    },
    async confirm() {
      confirmed = true;
      return true;
    },
    description() {},
  };

  await runCliInProcess(['node', 'ollama-cli', 'config', 'rm', 'localhost'], {
    configPath,
    promptAdapter,
    locale: 'en',
  });

  assert.equal(confirmed, true);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.equal(config.instances.localhost, undefined);
});
