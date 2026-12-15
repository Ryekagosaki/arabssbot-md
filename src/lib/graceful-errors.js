export function formatFriendlyError(err) {
  const raw = String(err?.message || err || "");
  if (/429|too many requests|rate limit/i.test(raw)) {
    return "Server tujuan sedang ramai (kena limit sementara), coba beberapa detik lagi ya!";
  }
  if (/403|forbidden/i.test(raw)) {
    return "Akses ditolak server tujuan (HTTP 403), coba link atau kata kunci lain.";
  }
  if (/timeout|etimedout|aborted/i.test(raw)) {
    return "Koneksi ke server tujuan timeout, coba ulangi sebentar lagi.";
  }
  if (/enotfound|eai_again|econnrefused|fetch failed/i.test(raw)) {
    return "Jaringan/DNS sedang bermasalah, pastikan koneksi internet lancar.";
  }
  if (/not-authorized|admin/i.test(raw)) {
    return "Bot tidak memiliki izin admin untuk melakukan aksi ini.";
  }
  return raw.slice(0, 180) || "Terjadi kendala teknis.";
}
