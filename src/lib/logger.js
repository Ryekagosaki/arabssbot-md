const C = {
  reset: "\x1b[0m", bold: "\x1b[1m",
  cyan: "\x1b[36m", green: "\x1b[32m", yellow: "\x1b[33m",
  red: "\x1b[31m", magenta: "\x1b[35m", gray: "\x1b[90m", white: "\x1b[97m",
};

const stripAnsi = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, "");
const isWide = (cp) => cp >= 0x1F000 || cp === 0x26A1 || cp === 0x23F1;

const visualWidth = (s) => {
  let w = 0;
  for (const ch of stripAnsi(s).replace(/\uFE0F/g, "")) w += isWide(ch.codePointAt(0)) ? 2 : 1;
  return w;
};

const padEndVis = (s, width) => {
  const str = String(s ?? "");
  const vw = visualWidth(str);
  if (vw > width) {
    let out = "", cur = 0;
    for (const ch of stripAnsi(str).replace(/\uFE0F/g, "")) {
      const cw = isWide(ch.codePointAt(0)) ? 2 : 1;
      if (cur + cw > width - 1) break;
      out += ch; cur += cw;
    }
    return out + "…" + " ".repeat(Math.max(0, width - cur - 1));
  }
  return str + " ".repeat(Math.max(0, width - vw));
};

const padCenterVis = (s, width) => {
  const str = String(s ?? "");
  const total = Math.max(0, width - visualWidth(str));
  const left = Math.floor(total / 2);
  return " ".repeat(left) + str + " ".repeat(total - left);
};

const isCompact = () => (process.stdout.columns || 54) < 86;
let tableOpened = false;

export function printTableHeader() {
  tableOpened = true;
  if (isCompact()) {
    console.log(C.gray + "╭────────┬───────┬────────────┬───────────┬────────╮" + C.reset);
    console.log(C.gray + "│" + C.bold + C.white + " WAKTU  " + C.gray + "│" + C.bold + C.white + " LEVEL " + C.gray + "│" + C.bold + C.white + "  COMMAND   " + C.gray + "│" + C.bold + C.white + " PENGGUNA  " + C.gray + "│" + C.bold + C.white + "  LAT   " + C.gray + "│" + C.reset);
    console.log(C.gray + "├────────┼───────┼────────────┼───────────┼────────┤" + C.reset);
  } else {
    console.log(C.gray + "╭──────────┬─────────┬───────────────┬────────────┬────────────────────┬────────────╮" + C.reset);
    console.log(C.gray + "│" + C.bold + C.white + "  WAKTU   " + C.gray + "│" + C.bold + C.white + "  LEVEL  " + C.gray + "│" + C.bold + C.white + "    COMMAND    " + C.gray + "│" + C.bold + C.white + "  KONTEKS   " + C.gray + "│" + C.bold + C.white + "      PENGGUNA      " + C.gray + "│" + C.bold + C.white + "  LATENCY   " + C.gray + "│" + C.reset);
    console.log(C.gray + "├──────────┼─────────┼───────────────┼────────────┼────────────────────┼────────────┤" + C.reset);
  }
}

export function printBanner(totalCmds = 70) {
  const ram = (process.memoryUsage().rss / 1024 / 1024).toFixed(0);
  console.clear();
  if (isCompact()) {
    console.log(C.cyan + C.bold + [
      "  _   ___   _   ___ ___ ___  ___ _____   __  __ ___ ",
      " /_\\ | _ \\ /_\\ | _ ) __/ __|/ _ )_   _| |  \\/  |   \\",
      "/ _ \\|   // _ \\| _ \\__ \\__ \\ (_) || |   | |\\/| | |) |",
      "/_/ \\_\\_/_/ \\_\\___/___/___/\\___/ |_|   |_|  |_|___/ ",
    ].join("\n") + C.reset);
    const bar = ` ⚡ ${C.bold}ARABSSBOT${C.reset} │ 🟢 ${C.green}ON${C.reset} │ 💾${C.cyan}${ram}MB${C.reset} │ 🧩${C.yellow}${totalCmds} CMD${C.reset}`;
    console.log(C.gray + "╭──────────────────────────────────────────────────╮" + C.reset);
    console.log(C.gray + "│" + C.reset + padEndVis(bar, 50) + C.gray + "│" + C.reset);
    console.log(C.gray + "╰──────────────────────────────────────────────────╯" + C.reset);
  } else {
    console.log(C.cyan + C.bold + [
      "    ___                 __         ____        __     __  _______ ",
      "   /   |  _________ _/ /_  _____/ __ )____  / /_   /  |/  / __ \\",
      "  / /| | / ___/ __ `/ __ \\/ ___/ __  / __ \\/ __/  / /|_/ / / / /",
      " / ___ |/ /  / /_/ / /_/ (__  ) /_/ / /_/ / /_   / /  / / /_/ / ",
      "/_/  |_/_/   \\__,_/_.___/____/_____/\\____/\\__/  /_/  /_/_____/  ",
    ].join("\n") + C.reset);
    console.log("");
    const bar = `  ⚡ ${C.bold}ARABSSBOT MD${C.reset} • v2.0.0   │   🟢 ${C.green}ONLINE${C.reset}   │   💾 RAM: ${C.cyan}${ram} MB${C.reset}   │   🧩 ${C.yellow}${totalCmds} CMD${C.reset}  `;
    console.log(C.gray + "╭───────────────────────────────────────────────────────────────────────────────────╮" + C.reset);
    console.log(C.gray + "│" + C.reset + padEndVis(bar, 83) + C.gray + "│" + C.reset);
    console.log(C.gray + "╰───────────────────────────────────────────────────────────────────────────────────╯" + C.reset);
    console.log("");
  }
  printTableHeader();
}

export function logRow(level, command, context, user, latencyMs = 0) {
  if (!tableOpened) printTableHeader();
  const fullTime = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).format(new Date()).replace(/\./g, ":");

  const lvlColor = level === "READY" ? C.green : level === "CMD" ? C.cyan : level === "WARN" ? C.yellow : level === "ERR" ? C.red : C.magenta;
  const latStr = latencyMs >= 1000 ? `🔥${latencyMs}ms` : latencyMs >= 200 ? `⏱️${latencyMs}ms` : `⚡${latencyMs}ms`;
  const latColor = latencyMs >= 1000 ? C.red : latencyMs >= 200 ? C.yellow : C.green;

  if (isCompact()) {
    const shortTime = fullTime.slice(0, 5);
    console.log(
      C.gray + "│" + C.reset + " " + padEndVis(shortTime, 6) + " " +
      C.gray + "│" + C.reset + " " + lvlColor + C.bold + padCenterVis(level, 5) + C.reset + " " +
      C.gray + "│" + C.reset + " " + C.white + padEndVis(command, 10) + C.reset + " " +
      C.gray + "│" + C.reset + " " + padEndVis(user, 9) + " " +
      C.gray + "│" + C.reset + " " + latColor + padEndVis(latStr, 6) + C.reset + " " +
      C.gray + "│" + C.reset
    );
  } else {
    console.log(
      C.gray + "│" + C.reset + " " + padEndVis(fullTime, 8) + " " +
      C.gray + "│" + C.reset + " " + lvlColor + C.bold + padCenterVis(level, 7) + C.reset + " " +
      C.gray + "│" + C.reset + " " + C.white + padEndVis(command, 13) + C.reset + " " +
      C.gray + "│" + C.reset + " " + padEndVis(context, 10) + " " +
      C.gray + "│" + C.reset + " " + padEndVis(user, 18) + " " +
      C.gray + "│" + C.reset + " " + latColor + padEndVis(latStr, 10) + C.reset + " " +
      C.gray + "│" + C.reset
    );
  }
}
