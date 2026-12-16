import { normalizeMessageContent } from "@rexxhayanasi/elaina-baileys";

/**
 * Unwrap nested message types: viewOnceMessageV2, viewOnceMessage, editedMessage, protocolMessage.editedMessage
 */
export function unwrapMessage(obj) {
  if (!obj) return null;
  if (obj.viewOnceMessageV2?.message) return unwrapMessage(obj.viewOnceMessageV2.message);
  if (obj.viewOnceMessage?.message) return unwrapMessage(obj.viewOnceMessage.message);
  if (obj.editedMessage?.message) return unwrapMessage(obj.editedMessage.message);
  if (obj.protocolMessage?.editedMessage?.message) return unwrapMessage(obj.protocolMessage.editedMessage.message);
  return obj;
}

/**
 * Check if document message is video or audio
 */
export function isVideoDocument(obj) {
  return (
    obj?.documentMessage?.mimetype?.startsWith("video/") ||
    obj?.documentMessage?.mimetype?.startsWith("audio/")
  );
}

/**
 * Check if document message is audio
 */
export function isAudioDocument(obj) {
  return obj?.documentMessage?.mimetype?.startsWith("audio/");
}

/**
 * Check media type from a message object
 */
export function checkMedia(obj, msg) {
  if (!obj) return null;
  if (obj.imageMessage) return { type: "image", target: { key: msg?.key, message: obj } };
  if (obj.videoMessage) return { type: "video", target: { key: msg?.key, message: obj } };
  if (isVideoDocument(obj)) {
    return {
      type: obj.documentMessage.mimetype.startsWith("audio/") ? "audio" : "video",
      target: { key: msg?.key, message: obj },
    };
  }
  if (obj.audioMessage) return { type: "audio", target: { key: msg?.key, message: obj } };
  if (obj.stickerMessage) return { type: "sticker", target: { key: msg?.key, message: obj } };
  return null;
}

/**
 * Wrap quoted message with context info
 */
export function wrapQuoted(qMsg, ctx, msg) {
  return {
    key: {
      remoteJid: msg?.key?.remoteJid || "",
      id: ctx?.stanzaId,
      participant: ctx?.participant,
    },
    message: qMsg,
  };
}

/**
 * Extract contextInfo from message (handles both normalized and raw)
 */
export function extractContextInfo(mUnwrapped, rawUnwrapped) {
  return (
    mUnwrapped?.extendedTextMessage?.contextInfo ||
    mUnwrapped?.imageMessage?.contextInfo ||
    mUnwrapped?.videoMessage?.contextInfo ||
    mUnwrapped?.documentMessage?.contextInfo ||
    rawUnwrapped?.extendedTextMessage?.contextInfo ||
    rawUnwrapped?.imageMessage?.contextInfo ||
    rawUnwrapped?.videoMessage?.contextInfo ||
    rawUnwrapped?.documentMessage?.contextInfo
  );
}

/**
 * Get quoted message from contextInfo
 */
export function getQuotedMessage(ctx) {
  return ctx?.quotedMessage ? normalizeMessageContent(ctx.quotedMessage) : null;
}