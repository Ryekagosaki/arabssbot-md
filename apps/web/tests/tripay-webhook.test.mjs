import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import crypto from 'node:crypto';

// Muat fungsi murni dari packages/shared/tripay.js tanpa inisialisasi Prisma/DB.
const source = await readFile(new URL('../../../packages/shared/tripay.js', import.meta.url), 'utf8');
const { verifyTripaySignature } = await import(
  `data:text/javascript,${encodeURIComponent(source)}`
);

const PRIVATE_KEY = 'rahasia-tripay-uji-1234567890';
const BODY = JSON.stringify({ merchant_ref: 'ORD-123', status: 'PAID', amount: 15000 });

function sign(body, key) {
  return crypto.createHmac('sha256', key).update(body).digest('hex');
}

test('verifyTripaySignature: signature valid diterima', () => {
  // Set env agar fungsi menemukan private key.
  const prev = process.env.TRIPAY_PRIVATE_KEY;
  process.env.TRIPAY_PRIVATE_KEY = PRIVATE_KEY;
  try {
    const sig = sign(BODY, PRIVATE_KEY);
    assert.equal(verifyTripaySignature(BODY, sig), true);
  } finally {
    process.env.TRIPAY_PRIVATE_KEY = prev;
  }
});

test('verifyTripaySignature: signature invalid ditolak', () => {
  const prev = process.env.TRIPAY_PRIVATE_KEY;
  process.env.TRIPAY_PRIVATE_KEY = PRIVATE_KEY;
  try {
    assert.equal(verifyTripaySignature(BODY, 'signature-salah'), false);
  } finally {
    process.env.TRIPAY_PRIVATE_KEY = prev;
  }
});

test('verifyTripaySignature: signature kosong / private key kosong ditolak', () => {
  const prevKey = process.env.TRIPAY_PRIVATE_KEY;
  const prevSig = null;
  process.env.TRIPAY_PRIVATE_KEY = '';
  try {
    assert.equal(verifyTripaySignature(BODY, sign(BODY, PRIVATE_KEY)), false);
  } finally {
    process.env.TRIPAY_PRIVATE_KEY = prevKey;
  }
  process.env.TRIPAY_PRIVATE_KEY = PRIVATE_KEY;
  try {
    assert.equal(verifyTripaySignature(BODY, ''), false);
  } finally {
    process.env.TRIPAY_PRIVATE_KEY = prevKey;
  }
});

test('idempotency: transaksi sudah PAID tidak diproses ulang (logic)', () => {
  // Simulasi logika idempotency di webhook Tripay: hanya PENDING yang diproses.
  const shouldProcess = (status) => status === 'PENDING';
  assert.equal(shouldProcess('PENDING'), true);
  assert.equal(shouldProcess('PAID'), false);
  assert.equal(shouldProcess('EXPIRED'), false);
  assert.equal(shouldProcess('FAILED'), false);
});
