import fs from "node:fs";
import os from "node:os";
import { execSync } from "node:child_process";

export function hasBin(cmd) {
  try {
    const checker = process.platform === "win32" ? `where ${cmd}` : `command -v ${cmd}`;
    execSync(checker, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

export function detectPlatformInfo() {
  const plat = process.platform;
  const isTermux = plat === "android" || Boolean(process.env.TERMUX_VERSION) || fs.existsSync("/data/data/com.termux");
  const isRoot = typeof process.getuid === "function" ? process.getuid() === 0 : false;
  const sudo = isRoot ? "" : (hasBin("sudo") ? "sudo " : "");

  if (isTermux) {
    return { id: "termux", osName: "Android (Termux)", pkgManager: "pkg", installPrefix: "pkg install -y", updateCmd: "pkg update -y", isTermux: true };
  }
  if (plat === "win32") {
    const pm = hasBin("winget") ? "winget" : (hasBin("choco") ? "choco" : "manual");
    return { id: "windows", osName: "Windows", pkgManager: pm, installPrefix: pm === "winget" ? "winget install -e --silent" : "choco install -y", updateCmd: "", isTermux: false };
  }
  if (plat === "darwin") {
    return { id: "macos", osName: "macOS", pkgManager: hasBin("brew") ? "brew" : "manual", installPrefix: "brew install", updateCmd: "brew update", isTermux: false };
  }
  if (hasBin("apt-get")) return { id: "debian", osName: "Linux (Debian/Ubuntu)", pkgManager: "apt-get", installPrefix: `${sudo}apt-get install -y`, updateCmd: `${sudo}apt-get update -y`, isTermux: false };
  if (hasBin("pacman")) return { id: "arch", osName: "Linux (Arch)", pkgManager: "pacman", installPrefix: `${sudo}pacman -S --noconfirm`, updateCmd: "", isTermux: false };
  if (hasBin("dnf")) return { id: "fedora", osName: "Linux (Fedora/RHEL)", pkgManager: "dnf", installPrefix: `${sudo}dnf install -y`, updateCmd: "", isTermux: false };
  if (hasBin("apk")) return { id: "alpine", osName: "Linux (Alpine)", pkgManager: "apk", installPrefix: `${sudo}apk add --no-cache`, updateCmd: "", isTermux: false };
  if (hasBin("emerge")) return { id: "gentoo", osName: "Linux (Gentoo)", pkgManager: "emerge", installPrefix: `${sudo}emerge`, updateCmd: "", isTermux: false };

  return { id: "unknown", osName: `Linux (${os.arch()})`, pkgManager: "unknown", installPrefix: "", updateCmd: "", isTermux: false };
}
