#!/usr/bin/env node
/**
 * Draws hilts and parts on one sheet, the flat drawing above the 3D one, both
 * from the same side and in the same size. Look at it after changing a part,
 * `lib/hilts/draw.ts` or `HiltGeometry3D.ts`: the two should show the same.
 *
 *   node scripts/hilt-sheet.mjs out.webp hilts            # every hilt
 *   node scripts/hilt-sheet.mjs out.webp emitter grip     # every part of a type
 *   node scripts/hilt-sheet.mjs out.webp meridian t-tracks-grip   # these ones
 *
 * SCALE is pixels per unit (24 units are an inch), COLUMNS the number of
 * columns, TURN and TILT turn the 3D ones (degrees), ONLY=3d or 2d leaves the
 * other out, SIZES=150,45 adds the flat drawing that many pixels long.
 * CHROME=<path to Chrome> can be set. Needs Node 22 or later, and no server.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = resolve(fileURLToPath(import.meta.url), '../../apps/web');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.PORT ?? 9388);
const [out, ...wanted] = process.argv.slice(2);
if (!out) throw new Error('Say where the picture goes: node scripts/hilt-sheet.mjs out.webp hilts');
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const PAGE = `
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { HiltStage } from '@/components/editor/blade3d/HiltStage';
import { allAssemblies, allParts, getAssembly, getPart } from '@/lib/hilts';

const { wanted, scale, columns, turn, tilt, only, sizes } = JSON.parse(document.getElementById('options').textContent);
const crystal = { r: 60, g: 150, b: 255 };
const partHilt = (p) => ({ id: p.id, displayName: p.type + ': ' + p.displayName, parts: [{ partId: p.id }], finish: 'steel' });
const items = wanted.flatMap((w) => w === 'hilts' ? allAssemblies()
  : w === 'parts' ? allParts().map(partHilt)
  : getAssembly(w) ?? (getPart(w) ? partHilt(getPart(w)) : allParts().filter((p) => p.type === w).map(partHilt)));

const html = [];
const stage = new HiltStage(document.createElement('canvas'));
let [triangles, slowest] = [0, 0];
for (const hilt of items) {
  const flat = (px) => renderToStaticMarkup(createElement(HiltRenderer, { assembly: hilt, orientation: 'horizontal', longAxisSize: px, crystalLight: crystal }));
  const started = performance.now();
  stage.show(hilt);
  const took = performance.now() - started;
  const box = new DOMParser().parseFromString(flat(100), 'image/svg+xml').documentElement.getAttribute('viewBox').split(' ').map(Number);
  const [w, h] = [box[2] * scale, box[3] * scale];
  stage.light(crystal);
  stage.turn(turn, tilt);
  const solid = stage.picture(w, h, box[3]);
  triangles = Math.max(triangles, stage.triangles);
  slowest = Math.max(slowest, took);
  html.push('<figure><figcaption>' + hilt.displayName + ' <small>' + hilt.id + ', ' + stage.triangles + ' triangles</small></figcaption>'
    + (only === '3d' ? '' : flat(w)) + (only === '2d' ? '' : '<img width="' + w + '" src="' + solid + '">')
    + sizes.map((s) => flat(s)).join('') + '</figure>');
}
document.body.innerHTML = '<main style="columns:' + columns + '">' + html.join('') + '</main>';
await Promise.all([...document.images].map((i) => i.decode()));
window.done = items.length + ' drawn, at most ' + triangles + ' triangles, slowest ' + slowest.toFixed(1) + ' ms with materials';
`;

const esbuild = createRequire(join(WEB, 'package.json'))('esbuild');
const { outputFiles } = await esbuild.build({
  stdin: { contents: PAGE, resolveDir: WEB, loader: 'js' },
  bundle: true, write: false, format: 'esm', jsx: 'automatic', tsconfig: join(WEB, 'tsconfig.json'), define: { 'process.env.NODE_ENV': '"production"' },
});

const options = JSON.stringify({
  wanted: wanted.length ? wanted : ['hilts'], scale: Number(process.env.SCALE ?? 2), columns: Number(process.env.COLUMNS ?? 2),
  turn: Number(process.env.TURN ?? 0), tilt: Number(process.env.TILT ?? 0), only: process.env.ONLY ?? '', sizes: (process.env.SIZES ?? '').split(',').filter(Boolean).map(Number),
});
const style = `body{margin:0;background:#0d1016;color:#cfd6e0;font:12px system-ui}main{padding:12px;column-gap:12px;width:max-content}
  figure{margin:0 0 12px;break-inside:avoid;display:grid;gap:2px;justify-items:start}small{color:#7d8794}svg,img{display:block}`;
const folder = await mkdtemp(join(tmpdir(), 'hilt-sheet-'));
const page = join(folder, 'index.html');
await writeFile(page, `<!doctype html><meta charset="utf8"><style>${style}</style><script type="application/json" id="options">${options}</script><body><script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(folder, 'profile')}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 100 && !(await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false)); i++) await sleep(100);
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`file://${page}`)}`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done) => { socket.onopen = done; });
  let last = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') console.error(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type !== 'log') console.error(...message.params.args.map((a) => a.value ?? a.description));
    waiting.get(message.id)?.(message.result);
  };
  const send = (method, params = {}) => new Promise((done) => {
    waiting.set(++last, done);
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await send('Runtime.enable');
  let done;
  for (let i = 0; i < 300 && !(done = await js('window.done')); i++) await sleep(200);
  if (!done) throw new Error('The page never finished.');
  const size = await js('(() => { const r = document.querySelector("main").getBoundingClientRect(); return { width: Math.ceil(r.width), height: Math.ceil(r.height) }; })()');
  await send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false });
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 90, captureBeyondViewport: true, clip: { x: 0, y: 0, ...size, scale: 1 } });
  await writeFile(out, Buffer.from(data, 'base64'));
  console.log(`${done}. ${out}: ${size.width} x ${size.height}`);
} finally {
  chrome.kill();
  await sleep(300);
  await rm(folder, { recursive: true, force: true, maxRetries: 5 });
}
