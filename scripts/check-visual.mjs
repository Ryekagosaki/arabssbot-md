// Real-browser checks via Chrome DevTools Protocol. Requires a headless Chrome on CDP_URL.
const CDP_URL = process.env.CDP_URL || 'http://127.0.0.1:9222';
const URL_UNDER_TEST = process.env.WEB_BASE_URL || 'http://127.0.0.1:3010';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const targets = await (await fetch(`${CDP_URL}/json/list`)).json();
const target = targets.find((item) => item.type === 'page');
if (!target) {
  console.error('check-visual: no page target on ' + CDP_URL);
  process.exit(2);
}

const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let sequence = 0;
const pending = new Map();
const errors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    errors.push('exception: ' + (message.params.exceptionDetails.exception?.description || 'unknown'));
  }
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    const entry = message.params.entry;
    const text = entry.text + ' ' + (entry.url || '');
    if (!text.includes('favicon')) errors.push('console: ' + text.trim());
  }
});

const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');

const problems = [];
for (const width of [1440, 1024, 768, 390, 320]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL_UNDER_TEST });
  await wait(1500);
  const metrics = JSON.parse(await evaluate(`JSON.stringify({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    h1: (document.querySelector('h1')?.innerText || '').replace(/\\n/g, ' ').slice(0, 55),
    steps: document.querySelectorAll('section[aria-label="Alur kerja ArabsBot"] article').length,
    layers: document.querySelectorAll('[data-plane]').length
  })`));
  const overflow = metrics.sw > metrics.cw;
  if (overflow) problems.push(`${width}px: horizontal overflow ${metrics.sw} > ${metrics.cw}`);
  if (metrics.steps !== 4 || metrics.layers !== 4) problems.push(`${width}px: expected 4 steps/planes, got ${metrics.steps}/${metrics.layers}`);
  console.log(`${overflow ? 'FAIL' : 'OK  '} ${width}px  scrollWidth=${metrics.sw} clientWidth=${metrics.cw} steps=${metrics.steps} planes=${metrics.layers}  h1="${metrics.h1}"`);
}

const journey = `document.querySelector('section[aria-label="Alur kerja ArabsBot"]')`;
const camera = `document.querySelector('[data-scene]')`;
const readScene = async (offset) => {
  await evaluate(`window.scrollTo(0, ${journey}.offsetTop + window.innerHeight * ${offset})`);
  await wait(700);
  return JSON.parse(await evaluate(`JSON.stringify({
    depth: ${journey}.style.getPropertyValue('--depth'),
    tilt: ${journey}.style.getPropertyValue('--tilt'),
    active: ${journey}.getAttribute('data-active'),
    transform: getComputedStyle(${camera}).transform
  })`));
};

await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL_UNDER_TEST });
await wait(1200);
const sceneA = await readScene(0.6);
const sceneB = await readScene(2.4);
const depthA = Number(sceneA.depth || 0);
const depthB = Number(sceneB.depth || 0);
const cameraMoves = sceneA.transform !== sceneB.transform && sceneA.transform !== 'none';
const depthMoves = depthB > depthA && depthB > 0;
if (!depthMoves || !cameraMoves || sceneB.active === null) problems.push('3D scroll did not advance continuously: ' + JSON.stringify({ sceneA, sceneB }));
console.log(`${depthMoves && cameraMoves && sceneB.active !== null ? 'OK  ' : 'FAIL'} scene depth ${sceneA.depth} -> ${sceneB.depth} active ${sceneA.active} -> ${sceneB.active} camera=${cameraMoves}`);

await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.navigate', { url: URL_UNDER_TEST });
await wait(1200);
const reduced = JSON.parse(await evaluate(`JSON.stringify({
  scene: document.querySelector('[data-scene]') ? getComputedStyle(document.querySelector('[data-scene]')).display : 'not-found',
  steps: document.querySelectorAll('section[aria-label="Alur kerja ArabsBot"] article').length,
  stage: document.querySelector('section[aria-label="Alur kerja ArabsBot"] [class*="stage"]') ? getComputedStyle(document.querySelector('section[aria-label="Alur kerja ArabsBot"] [class*="stage"]')).position : 'not-found'
})`));
if (reduced.scene !== 'none') problems.push('reduced-motion: 3D scene still visible');
console.log(`${reduced.scene === 'none' ? 'OK  ' : 'FAIL'} reduced-motion scene=${reduced.scene} stage=${reduced.stage} steps=${reduced.steps}`);

socket.close();
for (const error of errors) problems.push(error);
if (problems.length) {
  console.error('check-visual: ' + problems.length + ' problem(s):');
  for (const problem of problems) console.error('  - ' + problem);
  process.exit(1);
}
console.log('check-visual: all browser checks passed.');
