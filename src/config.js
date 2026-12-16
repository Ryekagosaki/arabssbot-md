import "dotenv/config";

export function normalizePhone(raw) {
  let digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("08")) {
    digits = "62" + digits.slice(1);
  }
  return digits;
}

export const config = {
  botName: process.env.BOT_NAME || "ArabssBot MD",
  ownerName: process.env.OWNER_NAME || "Owner",
  ownerNumber: normalizePhone(process.env.OWNER_NUMBER || "6281234567890"),
  prefix: process.env.BOT_PREFIX || ".",
  pairingNumber: normalizePhone(process.env.PAIRING_PHONE || process.env.PAIRING_NUMBER || ""),
  stickerPack: process.env.STICKER_PACK || "ArabssBot Pack",
  stickerAuthor: process.env.STICKER_AUTHOR || "Arabss",
};
