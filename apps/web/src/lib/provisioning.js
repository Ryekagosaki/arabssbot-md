// Pure helpers for the two WhatsApp bot modes.
// SEWA_BOT = shared worker using the owner's number; JADIBOT = user's own number.

// Sama dengan workerId yang sudah dipakai webhook Tripay saat membuat GroupRental.
// Menjaga satu identitas worker nomor owner di seluruh alur (bayar → rental → worker).
export const OWNER_WORKER_ID = 'default';

export function normalizePhone(raw) {
  return String(raw ?? '').replace(/[^0-9]/g, '');
}

export function validatePhone(raw) {
  const phone = normalizePhone(raw);
  if (phone.length < 9 || phone.length > 16) {
    return 'Nomor WhatsApp tidak valid (contoh: 6281234567890).';
  }
  return null;
}

export function normalizeGroupJid(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function validateGroupJid(raw) {
  if (!normalizeGroupJid(raw).endsWith('@g.us')) {
    return 'Group JID wajib berakhiran @g.us untuk paket Sewa Bot.';
  }
  return null;
}

export function resolveOwnerPhone(env = process.env) {
  const phone = normalizePhone(env.PAIRING_NUMBER || env.OWNER_NUMBER);
  return validatePhone(phone) ? null : phone;
}

export function parseMode(planType) {
  return planType === 'SEWA_BOT' ? 'SEWA_BOT' : 'JADIBOT';
}

export function isSewaMode(mode) {
  return mode === 'SEWA_BOT';
}

export function workerTenantId(mode, instanceId) {
  return isSewaMode(mode) ? OWNER_WORKER_ID : instanceId;
}
