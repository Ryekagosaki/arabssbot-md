#!/data/data/com.termux/files/usr/bin/bash
command -v termux-wake-lock >/dev/null 2>&1 && termux-wake-lock
node scripts/bootstrap.mjs
echo "⚡ Menjalankan ArabssBot MD (Auto-Restart Aktif)..."
while true; do
  node --expose-gc src/index.js
  CODE=$?
  if [ "$CODE" -eq 0 ]; then
    echo "🔄 Bot restart otomatis dalam 2 detik..."
    sleep 2
  else
    echo "🛑 Bot berhenti bersih (exit code: $CODE)."
    break
  fi
done
