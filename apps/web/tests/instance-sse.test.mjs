import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The app package is CommonJS for Node, so load the ESM module source directly.
const source = await readFile(new URL('../src/lib/instance-sse.js', import.meta.url), 'utf8');
const { parseInstanceEvent } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

test('status snapshot carries initial pairing code', () => {
  assert.deepEqual(
    parseInstanceEvent('status', JSON.stringify({ status: 'PAIRING', pairingCode: 'A8K2-9P4M' })),
    [{ type: 'pairing', code: 'A8K2-9P4M' }]
  );
});

test('pairing event sets the 8-digit code', () => {
  assert.deepEqual(
    parseInstanceEvent('pairing', JSON.stringify({ pairingCode: '1234-5678' })),
    [{ type: 'pairing', code: '1234-5678' }]
  );
});

test('log event updates live log', () => {
  assert.deepEqual(
    parseInstanceEvent('log', JSON.stringify({ line: '[stdout] bot ready' })),
    [{ type: 'log', line: '[stdout] bot ready' }]
  );
});

test('terminal status closes stream and refreshes dashboard', () => {
  for (const status of ['CONNECTED', 'STOPPED', 'EXPIRED']) {
    assert.deepEqual(parseInstanceEvent('status', JSON.stringify({ status })), [
      { type: 'terminal', status }
    ]);
  }
});

test('non-terminal status produces no action', () => {
  assert.deepEqual(parseInstanceEvent('status', JSON.stringify({ status: 'PAIRING' })), []);
});

test('malformed payload falls back to raw log line', () => {
  assert.deepEqual(parseInstanceEvent('log', 'plain text'), [{ type: 'log', line: 'plain text' }]);
});

test('legacy unnamed messages still work', () => {
  assert.deepEqual(
    parseInstanceEvent('message', JSON.stringify({ type: 'pairing_code', code: 'LEGACY1' })),
    [{ type: 'pairing', code: 'LEGACY1' }]
  );
  assert.deepEqual(
    parseInstanceEvent('message', JSON.stringify({ type: 'connected' })),
    [{ type: 'terminal', status: 'CONNECTED' }]
  );
});

test('unknown events and empty payloads are ignored', () => {
  assert.deepEqual(parseInstanceEvent('ping', JSON.stringify({})), []);
  assert.deepEqual(parseInstanceEvent('pairing', JSON.stringify({})), []);
});
