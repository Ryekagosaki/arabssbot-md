export function getRoleFlags(senderNum, botNum, isFromMe, cfg) {
  const isOwner = Boolean(isFromMe)
    || Boolean(botNum && senderNum === botNum)
    || (cfg.ownerNumbers || []).some((o) => String(o).replace(/[^0-9]/g, "") === senderNum);
  const isPremium = isOwner || (cfg.premiumUsers || []).includes(senderNum);
  const isBanned = !isOwner && (cfg.bannedUsers || []).includes(senderNum);
  return { isOwner, isPremium, isBanned };
}
