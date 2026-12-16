import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Muat fungsi murni dari src/lib/tenant-guard.js tanpa inisialisasi bot/Prisma.
const source = await readFile(new URL('../../../src/lib/tenant-guard.js', import.meta.url), 'utf8');
const { checkTenantCommandPolicy, categorizeCommand } = await import(
  `data:text/javascript,${encodeURIComponent(source)}`
);

const SUPERADMIN_ONLY = ['eval', 'evaljs', 'exec', 'setenv', 'getenv', 'backupconfig', 'addowner', 'delowner', 'bc', 'bcgc', 'restart', 'shutdown'];

function setTenantId(val) {
  process.env.TENANT_ID = val;
}

afterEach(() => {
  delete process.env.TENANT_ID;
});

test('checkTenantCommandPolicy: tanpa TENANT_ID -> allowed (bukan mode tenant)', () => {
  setTenantId('');
  const result = checkTenantCommandPolicy('ai');
  assert.equal(result.allowed, true);
  assert.equal(result.isTenantMode, false);
});

test('checkTenantCommandPolicy: command SUPERADMIN_ONLY diblokir saat TENANT_ID aktif', () => {
  setTenantId('default');
  for (const cmd of SUPERADMIN_ONLY) {
    const result = checkTenantCommandPolicy(cmd);
    assert.equal(result.allowed, false, `Command ${cmd} harus diblokir dalam mode tenant`);
    assert.ok(result.reason, `Command ${cmd} harus punya alasan penolakan`);
  }
});

test('checkTenantCommandPolicy: command reguler diizinkan saat TENANT_ID aktif', () => {
  setTenantId('default');
  const result = checkTenantCommandPolicy('ai');
  assert.equal(result.allowed, true);
  assert.equal(result.isTenantMode, true);
});

test('categorizeCommand: command AI -> ai', () => {
  assert.equal(categorizeCommand('ai'), 'ai');
  assert.equal(categorizeCommand('gpt'), 'ai');
  assert.equal(categorizeCommand('gemini'), 'ai');
  assert.equal(categorizeCommand('imgai'), 'ai');
  assert.equal(categorizeCommand('promptimg'), 'ai');
  assert.equal(categorizeCommand('kuisai'), 'ai');
});

test('categorizeCommand: command downloader/general -> general', () => {
  assert.equal(categorizeCommand('ttmp4'), 'general');
  assert.equal(categorizeCommand('ytmp3'), 'general');
  assert.equal(categorizeCommand('igfoto'), 'general');
  assert.equal(categorizeCommand('ping'), 'general');
  assert.equal(categorizeCommand('menu'), 'general');
});

test('categorizeCommand: huruf besar tetap dipetakan ke ai', () => {
  assert.equal(categorizeCommand('AI'), 'ai');
  assert.equal(categorizeCommand('GPT'), 'ai');
});
