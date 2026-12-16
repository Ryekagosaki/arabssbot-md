import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/admin-seed.js', import.meta.url), 'utf8');
const { normalizeAdminEmail, validateAdminCredentials } = await import(
  `data:text/javascript,${encodeURIComponent(source)}`
);

test('email dinormalisasi', () => {
  assert.equal(normalizeAdminEmail('  Admin@Example.COM '), 'admin@example.com');
  assert.equal(normalizeAdminEmail(undefined), '');
});

test('kredensial valid diterima', () => {
  assert.equal(validateAdminCredentials('admin@example.com', 'password-yang-panjang'), null);
});

test('email invalid ditolak', () => {
  assert.match(validateAdminCredentials('bukan-email', 'password-yang-panjang'), /ADMIN_EMAIL/);
  assert.match(validateAdminCredentials('', 'password-yang-panjang'), /ADMIN_EMAIL/);
});

test('password pendek ditolak', () => {
  assert.match(validateAdminCredentials('admin@example.com', 'short'), /minimal 12 karakter/);
  assert.match(validateAdminCredentials('admin@example.com', undefined), /minimal 12 karakter/);
});
