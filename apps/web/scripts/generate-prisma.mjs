import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceSchema = resolve(webRoot, '../../packages/db/prisma/schema.prisma');
const tempDir = resolve(webRoot, '.prisma-tmp');
const tempSchema = resolve(tempDir, 'schema.prisma');
const prismaBin = resolve(webRoot, 'node_modules/prisma/build/index.js');
const generatedClient = resolve(webRoot, 'node_modules/.prisma/client/index.js');

if (!existsSync(sourceSchema)) {
  console.error('generate-prisma: schema tidak ditemukan di ' + sourceSchema);
  process.exit(2);
}
if (!existsSync(prismaBin)) {
  console.error('generate-prisma: prisma CLI belum terpasang. Jalankan npm install dulu.');
  process.exit(2);
}

mkdirSync(tempDir, { recursive: true });
writeFileSync(tempSchema, readFileSync(sourceSchema));

let result;
try {
  result = spawnSync(process.execPath, [prismaBin, 'generate', '--schema', tempSchema], {
    cwd: webRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://local:local@127.0.0.1:5432/arabsbot',
      PRISMA_GENERATE_SKIP_AUTOINSTALL: '1'
    }
  });
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) {
  console.error('generate-prisma: ' + result.error.message);
  process.exit(2);
}
if (result.status !== 0) {
  console.error('generate-prisma: prisma generate gagal dengan kode ' + result.status);
  process.exit(result.status ?? 1);
}
if (!existsSync(generatedClient)) {
  console.error('generate-prisma: client tidak dihasilkan di ' + generatedClient);
  process.exit(1);
}
console.log('generate-prisma: Prisma Client siap.');
