// Validasi kelengkapan .env sebelum docker compose -f docker-compose.prod.yml up -d
// Usage: node scripts/check-prod-env.mjs [.env-path]
import fs from 'node:fs';

const envPath = process.argv[2] || '.env';
const top = process.cwd();
const absPath = top + '/' + envPath;

if (!fs.existsSync(absPath)) {
  console.error(`check-prod-env: file ${envPath} tidak ditemukan. Salin dari .env.saas.example terlebih dahulu.`);
  process.exit(1);
}

const raw = fs.readFileSync(absPath, 'utf8');
const env = {};
for (const line of raw.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eq = trimmed.indexOf('=');
  if (eq === -1) continue;
  const key = trimmed.slice(0, eq).trim();
  let val = trimmed.slice(eq + 1).trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  env[key] = val;
}

const REQUIRED = [
  'DATABASE_URL',
  'NEXTAUTH_SECRET',
  'ORCHESTRATOR_SECRET',
  'ENCRYPTION_KEY',
  'PAIRING_NUMBER',
  'OWNER_NUMBER',
  'TRIPAY_MERCHANT_CODE',
  'TRIPAY_API_KEY',
  'TRIPAY_PRIVATE_KEY',
];

const MIN_LEN = {
  NEXTAUTH_SECRET: 32,
  ENCRYPTION_KEY: 32,
  ORCHESTRATOR_SECRET: 16,
};

const PLACEHOLDER_HINTS = [
  'ganti', 'contoh', 'your_', 'placeholder', 'masukkan', 'isi_disini',
  'random_64_char_hex', 'random_32_byte_hex', 'secret_internal_orchestrator',
];

const errors = [];
const warns = [];

for (const key of REQUIRED) {
  const val = env[key];
  if (!val) {
    errors.push(`${key} wajib diisi (kosong)`);
    continue;
  }
  // Cek placeholder
  const lower = val.toLowerCase();
  const isPlaceholder = PLACEHOLDER_HINTS.some((h) => lower.includes(h));
  if (isPlaceholder) {
    warns.push(`${key} masih tampak nilai placeholder/contoh, ganti dengan nilai produksi sebenarnya.`);
  }
  // Cek panjang minimal untuk secret
  const min = MIN_LEN[key];
  if (min && val.length < min) {
    errors.push(`${key} terlalu pendek (minimal ${min} karakter, saat ini ${val.length})`);
  }
}

// Cek format DATABASE_URL minimal
const dbUrl = env.DATABASE_URL || '';
if (dbUrl && !/^postgres(ql)?:\/\//.test(dbUrl)) {
  errors.push('DATABASE_URL harus diawali dengan postgresql:// atau postgres://');
}

// Cek nomor telepon PAIRING_NUMBER / OWNER_NUMBER (angka saja, 9-16 digit)
for (const key of ['PAIRING_NUMBER', 'OWNER_NUMBER']) {
  const val = env[key] || '';
  if (val && !/^\d{9,16}$/.test(val)) {
    warns.push(`${key} harus berupa angka 9-16 digit tanpa + atau spasi (saat ini: "${val}")`);
  }
}

if (warns.length) {
  console.warn(`check-prod-env: ${warns.length} peringatan:`);
  for (const w of warns) console.warn(`  [peringatan] ${w}`);
}

if (errors.length) {
  console.error(`check-prod-env: ${errors.length} error:`);
  for (const e of errors) console.error(`  [error] ${e}`);
  process.exit(1);
}

console.log(`check-prod-env: ${envPath} lengkap dan valid (${REQUIRED.length} variabel wajib terpenuhi).`);
process.exit(0);
