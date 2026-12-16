import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/provisioning.js', import.meta.url), 'utf8');
const {
  OWNER_WORKER_ID,
  normalizePhone,
  validatePhone,
  normalizeGroupJid,
  validateGroupJid,
  resolveOwnerPhone,
  parseMode,
  workerTenantId
} = await import(`data:text/javascript,${encodeURIComponent(source)}`);

test('nomor dinormalisasi dan divalidasi', () => {
  assert.equal(normalizePhone('+62 812-3456-7890'), '6281234567890');
  assert.equal(validatePhone('6281234567890'), null);
  assert.match(validatePhone('123'), /Nomor WhatsApp/);
  assert.match(validatePhone('62812345678901234567890'), /Nomor WhatsApp/);
});

test('group JID hanya @g.us', () => {
  assert.equal(normalizeGroupJid(' 120363@G.US '), '120363@g.us');
  assert.equal(validateGroupJid('120363@g.us'), null);
  assert.match(validateGroupJid('120363@s.whatsapp.net'), /@g.us/);
  assert.match(validateGroupJid(''), /@g.us/);
});

test('nomor owner diambil dari env', () => {
  assert.equal(resolveOwnerPhone({ PAIRING_NUMBER: ' +62 812-3456-7890 ' }), '6281234567890');
  assert.equal(resolveOwnerPhone({ OWNER_NUMBER: '6281234567890' }), '6281234567890');
  assert.equal(resolveOwnerPhone({}), null);
  assert.equal(resolveOwnerPhone({ OWNER_NUMBER: '123' }), null);
});

test('mode menentukan tenant worker', () => {
  assert.equal(parseMode('SEWA_BOT'), 'SEWA_BOT');
  assert.equal(parseMode('JADIBOT'), 'JADIBOT');
  assert.equal(workerTenantId('SEWA_BOT', 'abc'), OWNER_WORKER_ID);
  assert.equal(workerTenantId('JADIBOT', 'abc'), 'abc');
});
