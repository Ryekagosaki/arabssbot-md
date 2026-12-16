// Diff-scoped floor guard for CONSTRAINTS.md. Base default: HEAD (uncommitted work).
// Usage: node scripts/check-floor.mjs [--base <ref>] [--scope <path-prefix> ...]
import { execFileSync } from 'node:child_process';

const argv = process.argv.slice(2);
const baseIndex = argv.indexOf('--base');
const base = baseIndex > -1 ? argv[baseIndex + 1] : 'HEAD';
const scopes = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--scope' && argv[i + 1]) scopes.push(argv[i + 1]);
}

const git = (args, { diffExit = false } = {}) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    if (diffExit && err.status === 1 && typeof err.stdout === 'string') return err.stdout;
    return null;
  }
};

const bail = (msg) => {
  console.error('check-floor: ' + msg);
  process.exit(2);
};

const top = git(['rev-parse', '--show-toplevel'])?.trim();
if (!top) bail('not inside a git work tree');
process.chdir(top);
if (!git(['rev-parse', '--verify', base])) bail('unknown base ' + base);

const pathspec = scopes.length ? ['--', ...scopes] : ['--'];
const tracked = git(['diff', '--unified=0', base, ...pathspec]);
if (tracked === null) bail('could not diff against ' + base);
const untrackedList = git(['ls-files', '--others', '--exclude-standard', ...pathspec]);
if (untrackedList === null) bail('could not list untracked files');

const inScope = (file) => scopes.length === 0 || scopes.some((s) => file === s || file.startsWith(s.replace(/\/$/, '') + '/'));
let untracked = '';
for (const file of untrackedList.split('\n').filter(Boolean)) {
  if (!inScope(file)) continue;
  const diff = git(['diff', '--no-index', '--unified=0', '/dev/null', file], { diffExit: true });
  if (diff === null) bail('could not diff untracked file ' + file);
  untracked += diff + '\n';
}

const added = [], removed = [], deleted = [];
let file = '', oldFile = '', inHeader = false, oldLine = 0, newLine = 0;
for (const line of (tracked + '\n' + untracked).split('\n')) {
  if (line.startsWith('diff ')) inHeader = true;
  else if (line.startsWith('@@')) {
    inHeader = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) { oldLine = Number(m[1]); newLine = Number(m[2]); }
  } else if (inHeader) {
    if (line.startsWith('--- ')) oldFile = line.slice(4).replace(/^a\//, '').replace(/\t$/, '');
    else if (line.startsWith('+++ ')) {
      const next = line.slice(4).replace(/^b\//, '').replace(/\t$/, '');
      file = next === '/dev/null' ? oldFile : next;
      if (next === '/dev/null') deleted.push(file);
    }
  } else if (line.startsWith('+')) added.push({ file, line: newLine++, text: line.slice(1) });
  else if (line.startsWith('-')) removed.push({ file, path: oldFile, line: oldLine++, text: line.slice(1) });
  else if (line.startsWith(' ')) { oldLine++; newLine++; }
}

const findings = [];
const flag = (rule, where) => findings.push({ rule, where });
const at = (l) => `${l.file}:${l.line}`;
const isTest = (f) => /\.(test|spec)\.|_test\.|test_/.test(f);
const isConstraints = (f) => /(^|\/)CONSTRAINTS\.md$/.test(f);

const SUPPRESSIONS = /@ts-ignore|@ts-nocheck|eslint-disable|biome-ignore|nosemgrep|gitleaks:allow|Stryker disable|istanbul ignore/;
const STUBS = /throw new (Error|NotImplemented).*not implemented|catch\s*\([^)]*\)\s*\{\s*\}|catch\s*\{\s*\}/i;
const SKIPS = /\.(skip|todo)\b|\bxit\(|\bxdescribe\(|@pytest\.mark\.skip/;

// Documentation and the guard itself describe these patterns; they do not use them.
const isRuleText = (file) => /\.(md|mdx)$/.test(file) || file.endsWith('check-floor.mjs');
for (const line of added) {
  if (!isRuleText(line.file) && SUPPRESSIONS.test(line.text)) flag('silenced-checker', at(line));
  if (!isRuleText(line.file) && STUBS.test(line.text)) flag('unfinished-work', at(line));
  if (!isRuleText(line.file) && SKIPS.test(line.text)) flag('test-made-easier', at(line));
  if (isConstraints(line.file) && /^\| *(W|E)\d+ *\|/.test(line.text)) flag('new-exception', at(line));
}
for (const f of deleted) if (isTest(f)) flag('test-deleted', f + ' (file deleted)');
for (const line of removed) {
  if (isTest(line.file) && !deleted.includes(line.file) && /\b(expect|assert|should)\b/.test(line.text)) {
    flag('assertion-removed', `${line.path}:${line.line} (removed)`);
  }
}

// Motion/transparency gates must stay present in web CSS after every increment.
const cssText = added.filter((l) => l.file.endsWith('.css')).map((l) => l.text).join('\n');
if (cssText) {
  const allWebText = git(['grep', '-n', '-E', 'prefers-reduced-motion|prefers-reduced-transparency|@supports', '--', 'apps/web']) || '';
  for (const token of ['prefers-reduced-motion', 'prefers-reduced-transparency', '@supports']) {
    if (!allWebText.includes(token)) flag('missing-' + token.replace(/[^a-z-]/g, '') + '-gate', 'apps/web CSS');
  }
}

if (findings.length === 0) {
  console.log('check-floor: clean (base ' + base + (scopes.length ? ', scope ' + scopes.join(',') : '') + ')');
  process.exit(0);
}
console.error(`check-floor: ${findings.length} violation(s):`);
for (const f of findings) console.error(`  [${f.rule}] ${f.where}`);
process.exit(1);
