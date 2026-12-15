#!/data/data/com.termux/files/usr/bin/bash
BOOT_DIR="$HOME/.termux/boot"
mkdir -p "$BOOT_DIR"
cat << 'BOOTEOF' > "$BOOT_DIR/arabssbot-boot.sh"
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
cd "$HOME/arabsBot" && nohup ./start.sh > data/logs/boot.log 2>&1 &
BOOTEOF
chmod +x "$BOOT_DIR/arabssbot-boot.sh"
echo "✅ Termux:Boot script terpasang di: $BOOT_DIR/arabssbot-boot.sh"
