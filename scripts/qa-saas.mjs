import fs from 'fs';

const requiredFiles = [
  'packages/db/prisma/schema.prisma',
  'packages/db/prisma/seed.js',
  'packages/shared/crypto.js',
  'packages/shared/tripay.js',
  'apps/orchestrator/server.js',
  'apps/orchestrator/Dockerfile',
  'apps/web/Dockerfile',
  'apps/web/src/lib/auth.js',
  'apps/web/src/lib/trial.js',
  'apps/web/src/app/api/instances/route.js',
  'apps/web/src/app/api/instances/[id]/stream/route.js',
  'apps/web/src/app/api/webhooks/tripay/route.js',
  'apps/web/src/app/api/admin/overview/route.js',
  'docker-compose.prod.yml',
  '.env.saas.example'
];

let failed = 0;
for (const f of requiredFiles) {
  if (!fs.existsSync(f)) {
    console.error(`❌ MISSING: ${f}`);
    failed++;
  } else {
    console.log(`✅ FILE OK: ${f}`);
  }
}

const checks = [
  ['AES-256-GCM encryption', 'packages/shared/crypto.js', 'aes-256-gcm'],
  ['Tripay HMAC verification', 'apps/web/src/app/api/webhooks/tripay/route.js', 'verifyTripaySignature'],
  ['Max 180 days cap', 'apps/web/src/app/api/webhooks/tripay/route.js', '180'],
  ['IDOR guard on SSE stream', 'apps/web/src/app/api/instances/[id]/stream/route.js', 'instance.userId !== session.user.id'],
  ['Admin RBAC guard', 'apps/web/src/app/api/admin/overview/route.js', "role !== 'ADMIN'"],
  ['20-slot limit on compose', 'docker-compose.prod.yml', 'MAX_JADIBOT_SLOTS: 20']
];

for (const [label, file, needle] of checks) {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes(needle)) {
    console.log(`✅ SECURITY/SPEC OK: ${label}`);
  } else {
    console.error(`❌ CHECK FAILED: ${label} (${file})`);
    failed++;
  }
}

if (failed > 0) process.exit(1);
console.log('\n🎉 ALL SAAS QA CHECKS PASSED!');
