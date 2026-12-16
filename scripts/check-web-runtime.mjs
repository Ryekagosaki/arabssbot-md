const WEB_BASE_URL = process.env.WEB_BASE_URL || 'http://127.0.0.1:3010';

const checks = [
  ['/', [200]],
  ['/login', [200]],
  ['/commands', [200]],
  ['/dashboard', [307, 308, 401]],
  ['/admin', [307, 308, 401]],
  ['/api/commands', [200]]
];

let failed = 0;
for (const [path, allowed] of checks) {
  let status = 0;
  let error = '';
  try {
    const res = await fetch(new URL(path, WEB_BASE_URL), { redirect: 'manual' });
    status = res.status;
  } catch (err) {
    error = err.message;
  }
  const ok = allowed.includes(status);
  if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${path} -> ${status || error} (expected ${allowed.join(' or ')})`);
}

if (failed > 0) {
  console.error(`check-web-runtime: ${failed} route(s) failed. Start the server first: cd apps/web && npx next start -p 3010`);
  process.exit(1);
}
console.log('check-web-runtime: all routes OK.');
