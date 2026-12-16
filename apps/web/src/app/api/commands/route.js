import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Next.js runs with cwd = apps/web. Command sources live in the repo-root src/.
const COMMAND_DIRS = [
  path.resolve(process.cwd(), '../../src/commands'),
  path.resolve(process.cwd(), 'src/commands')
];

function resolveCommandsDir() {
  return COMMAND_DIRS.find((dir) => fs.existsSync(dir)) || COMMAND_DIRS[0];
}

export async function GET() {
  try {
    const commandsDir = resolveCommandsDir();
    const files = fs.existsSync(commandsDir)
      ? fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js') && f !== 'registry.js')
      : [];

    const seen = new Set();
    const categories = files.map((file) => {
      const content = fs.readFileSync(path.join(commandsDir, file), 'utf8');
      const found = new Set();
      for (const block of content.matchAll(/export const \w+_COMMANDS\s*=\s*\[([\s\S]*?)\];/g)) {
        for (const item of block[1].matchAll(/['"]([a-z0-9_-]+)['"]/g)) found.add(item[1]);
      }
      for (const item of content.matchAll(/cmd:\s*['"]([^'"]+)['"]/g)) {
        found.add(item[1].split(/\s/)[0].replace(/^\./, ''));
      }
      const commands = [...found].filter((command) => {
        if (seen.has(command)) return false;
        seen.add(command);
        return true;
      });
      return {
        category: file.replace('.js', '').replace('50', '').toUpperCase(),
        file,
        commands
      };
    });

    const total = seen.size;
    return NextResponse.json({ total, categories });
  } catch (err) {
    console.error('[commands GET]', err);
    return NextResponse.json({ total: 0, categories: [], error: 'Gagal memuat daftar command' });
  }
}
