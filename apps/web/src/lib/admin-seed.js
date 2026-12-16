// Pure helpers for SUPERADMIN bootstrap. No DB or credential side effects.

export function normalizeAdminEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function validateAdminCredentials(email, password) {
  const cleanEmail = normalizeAdminEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return 'ADMIN_EMAIL harus berupa email yang valid';
  }
  if (String(password ?? '').length < 12) {
    return 'ADMIN_PASSWORD minimal 12 karakter';
  }
  return null;
}
