const SUPERADMIN_ONLY = new Set([
  "eval", "exec", "setenv", "getenv", "backupconfig",
  "addowner", "delowner", "bc", "bcgc", "restart", "shutdown"
]);

export function checkTenantCommandPolicy(cmd) {
  const tenantId = process.env.TENANT_ID || "";
  if (!tenantId) return { allowed: true, isTenantMode: false };

  if (SUPERADMIN_ONLY.has(cmd)) {
    return { allowed: false, reason: "🔒 Perintah sistem ini dikunci khusus SuperAdmin." };
  }

  const exp = Number(process.env.SUB_EXPIRED_AT_MS || 0);
  if (exp > 0 && Date.now() > exp) {
    return { allowed: false, reason: "⏳ Masa aktif sewa/trial 24 jam sudah habis. Perpanjang di https://arabkoding.my.id" };
  }

  return { allowed: true, isTenantMode: true };
}
