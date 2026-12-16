import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Muat fungsi murni dari src/lib/provisioning.js tanpa inisialisasi bot/Prisma.
const source = await readFile(new URL('../src/lib/provisioning.js', import.meta.url), 'utf8');
const { normalizeGroupJid, validateGroupJid } = await import(
  `data:text/javascript,${encodeURIComponent(source)}`
);

// --- normalizeGroupJid ---
test('normalizeGroupJid: spasi dihilangkan dan huruf kecil', () => {
  assert.equal(normalizeGroupJid(' 120363@G.US '), '120363@g.us');
  assert.equal(normalizeGroupJid(''), '');
  assert.equal(normalizeGroupJid(undefined), '');
});

// --- validateGroupJid ---
test('validateGroupJid: @g.us diterima', () => {
  assert.equal(validateGroupJid('120363@g.us'), null);
  assert.equal(validateGroupJid(' 120363@G.US '), null);
});

test('validateGroupJid: non-@g.us ditolak', () => {
  assert.match(validateGroupJid('120363@s.whatsapp.net'), /@g.us/);
  assert.match(validateGroupJid(''), /@g.us/);
  assert.match(validateGroupJid('123456'), /@g.us/);
});

// --- Logika trial 1x per user (simulasi, tanpa DB) ---
function hasTrialClaimed(subscriptions) {
  return subscriptions.some((s) => s.planPriceIdr === 0);
}

test('trial 1x per user: sudah ada plan gratis -> ditolak (409)', () => {
  assert.equal(hasTrialClaimed([{ planPriceIdr: 0 }]), true);
});

test('trial 1x per user: hanya plan berbayar -> boleh klaim trial', () => {
  assert.equal(hasTrialClaimed([{ planPriceIdr: 15000 }]), false);
});

test('trial 1x per user: belum ada subscription -> boleh klaim trial', () => {
  assert.equal(hasTrialClaimed([]), false);
});

// --- Logika validasi GroupRental JID (simulasi, tanpa DB) ---
function validateRentalJid(groupJid) {
  const gid = String(groupJid || '').trim().toLowerCase();
  if (!gid.endsWith('@g.us')) return 'Group JID wajib berakhiran @g.us.';
  return null;
}

test('rental JID: @g.us diterima', () => {
  assert.equal(validateRentalJid('120363@g.us'), null);
});

test('rental JID: non-@g.us ditolak', () => {
  assert.match(validateRentalJid('120363@s.whatsapp.net'), /@g.us/);
  assert.match(validateRentalJid(''), /@g.us/);
});
