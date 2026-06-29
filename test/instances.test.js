import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveInstance, validateInstanceName } from '../dist/config/instances.js';

test('accepts valid instance aliases', () => {
  assert.doesNotThrow(() => validateInstanceName('localhost'));
  assert.doesNotThrow(() => validateInstanceName('office-1'));
  assert.doesNotThrow(() => validateInstanceName('dev_01'));
  assert.doesNotThrow(() => validateInstanceName('prod.tw'));
});

test('rejects invalid instance aliases', () => {
  assert.throws(() => validateInstanceName('-cloud'), /invalid instance name: -cloud/);
  assert.throws(() => validateInstanceName('.localhost'), /invalid instance name: .localhost/);
  assert.throws(() => validateInstanceName('_config'), /invalid instance name: _config/);
});

test('rejects reserved instance aliases', () => {
  assert.throws(
    () => validateInstanceName('ps'),
    /'ps' is reserved and cannot be used as an instance name/,
  );
});

test('resolves configured instance', () => {
  assert.deepEqual(
    resolveInstance({ instances: { localhost: { url: 'http://localhost:11434' } } }, 'localhost'),
    { url: 'http://localhost:11434' },
  );
});

test('reports missing and unknown instance', () => {
  assert.throws(() => resolveInstance({ instances: {} }), /missing instance/);
  assert.throws(() => resolveInstance({ instances: {} }, 'foo'), /unknown instance: foo/);
});
