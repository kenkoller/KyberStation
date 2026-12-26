#!/usr/bin/env node
/**
 * Takes the pictures in the guides (apps/web/public/guides) again, so they
 * can follow the app when its pages change.
 *
 *   pnpm dev                                      # in another window
 *   node scripts/guide-pictures.mjs               # all of them
 *   node scripts/guide-pictures.mjs pick output   # some of them
 *
 * URL=http://localhost:3000 and CHROME=<path to Chrome> can be set. All of them
 * one after the other take three minutes; to run several at once, give each
 * its own PORT and its own pictures.
 * It uses its own empty browser profile, so no saved designs, sabers or
 * names of yours can end up in a picture. Needs Node 22 or later. Look at
 * the results, and at the alt texts in apps/web/app/docs, before committing.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_BASE = process.env.URL ?? 'http://localhost:3000';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = resolve(fileURLToPath(import.meta.url), '../../apps/web/public/guides');
const PORT = Number(process.env.PORT ?? 9377);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Runs in the page before its own code: skips the welcome screens, and lets a picture stop the blade mid-move. */
const SETUP = `
  localStorage.setItem('kyberstation-onboarding-complete', 'true');
  localStorage.setItem('kyberstation-splash-seen', 'true');
  if (!localStorage.getItem('kyberstation-editor-level')) localStorage.setItem('kyberstation-editor-level', 'simple');
  const raf = window.requestAnimationFrame.bind(window);
  let held = null;
  window.requestAnimationFrame = (f) => (held ? held.push(f) : raf(f));
  window.freeze = () => { held = []; };
  window.field = (label) => [...document.querySelectorAll('select, input')].find((e) => e.getClientRects().length && ((e.getAttribute('aria-label') ?? '') + [...(e.labels ?? [])].map((l) => l.textContent).join(' ')).trim().startsWith(label));
  window.press = (text, within = document) => {
    const all = [...within.querySelectorAll('button, [role=option], [role=tab], a')].filter((e) => e.getClientRects().length);
    const said = (e) => (e.getAttribute('aria-label') ?? e.textContent).trim();
    const hit = all.find((e) => said(e) === text || e.textContent.trim() === text) ?? all.find((e) => e.textContent.trim().startsWith(text));
    if (!hit) throw new Error('Nothing to press called ' + text);
    hit.scrollIntoView({ block: hit.role === 'option' ? 'center' : 'nearest' });
    hit.click();
  };`;

/** Each picture: guide/name, the window, what to do, and which part to keep (CSS pixels, drawn at twice the size). */
const simple = (width, height) => ({ width, height });
const look = async (p, name) => { await p.press(name); await sleep(1500); };
/** Picks a look in Simple, then opens a section of Advanced with it. */
const inAdvanced = async (p, name, section) => {
  await look(p, name);
  await p.press('Advanced');
  await sleep(2500);
  await p.press(section);
  await sleep(1500);
};
/** A style someone might have at home, for the page about importing. */
const IMPORTED = 'StylePtr<Layers<AudioFlicker<Rgb<0,60,255>,Rgb<0,36,153>>,SimpleClashL<White>,InOutTrL<TrWipe<300>,TrWipeIn<500>>>>()';
/** The open page of Advanced, with its name at the top. */
const PAGE = 'main';
const WORK_AREA = '[aria-label="Section list"]';
const belowHeader = (height) => (p) => p.part('main', { height });

const scars = async (p) => { await look(p, 'Battle Scars'); for (let i = 0; i < 4; i++) { await p.press('Clash'); await sleep(700); } await sleep(500); };

const PICTURES = {
  // The home page. Phones get the picture of the app on a phone.
  'landing/app': { ...simple(1200, 700), run: scars },
  'landing/app-phone': { ...simple(390, 700), run: scars },
  'first-blade/pick': { ...simple(888, 720), run: (p) => look(p, 'Mace Windu'), keep: () => ({ x: 0, y: 0, width: 888, height: 690 }) },
  'first-blade/ignite': {
    ...simple(888, 720),
    run: async (p) => {
      await look(p, 'Mace Windu');
      await p.press('Turn off');
      await sleep(1800);
      await p.pressAndFreeze('Turn on', 9);
    },
    keep: belowHeader(360),
  },
  'first-blade/clash': {
    ...simple(888, 720),
    run: async (p) => { await look(p, 'Mace Windu'); await p.pressAndFreeze('Clash', 3); },
    keep: belowHeader(360),
  },
  'first-blade/color': {
    ...simple(888, 720),
    run: async (p) => { await look(p, 'Mace Windu'); await p.press('Color'); await look(p, 'Teal'); },
    keep: belowHeader(520),
  },
  'first-blade/yours': {
    ...simple(888, 720),
    run: async (p) => {
      await look(p, 'Mace Windu');
      await p.press('Color');
      await look(p, 'Teal');
      await p.press('Save');
      await sleep(500);
      await p.type('[role=dialog] input', 'My first blade');
      await p.js(`press('Save', document.querySelector('[role=dialog]'))`);
      await sleep(1000);
      await p.open('/gallery');
      await sleep(1500);
    },
    keep: (p) => p.part('[data-testid="gallery-yours"]', { height: 390 }),
  },
  'on-your-saber/color': {
    ...simple(780, 720),
    run: async (p) => { await p.press('Color'); await look(p, 'Teal'); },
    keep: belowHeader(628),
  },
  'on-your-saber/reacts': {
    ...simple(780, 760),
    run: async (p) => {
      await look(p, 'Battle Scars');
      for (let i = 0; i < 4; i++) { await p.press('Clash'); await sleep(700); }
      await sleep(500);
    },
    keep: belowHeader(400),
  },
  'on-your-saber/choose-saber': {
    ...simple(900, 1300),
    run: async (p) => { await look(p, 'Battle Scars'); await p.press('Put it on my saber'); await sleep(400); await look(p, '89sabers V3.9-BT'); },
    keep: async (p) => ({ ...(await p.part('[role=tablist]', { width: 900, height: 330 })), x: 0 }),
  },
  'on-your-saber/sd-card': {
    ...simple(900, 690),
    run: async (p) => { await p.press('Put it on my saber'); await sleep(400); await look(p, '89sabers V3.9-BT'); await look(p, 'Open the SD card'); },
    keep: (p) => p.part('[role=dialog]', { height: 387 }),
  },
  'how-to/phases': {
    ...simple(1159, 1100),
    run: async (p) => {
      await inAdvanced(p, 'Mace Windu', 'Phases');
      await look(p, 'Add a second phase');
      await p.choose('Next phase when', 'it has been hit a few times');
      await p.set('Every', 5);
    },
    keep: (p) => p.part(PAGE, { height: 375 }),
  },
  'how-to/reaction': {
    ...simple(1159, 1200),
    run: async (p) => { await inAdvanced(p, 'Mace Windu', 'Reactions'); await look(p, 'Add: Third strike'); },
    keep: (p) => p.part(PAGE, { height: 500 }),
  },
  'how-to/in-the-air': {
    ...simple(1159, 1200),
    run: async (p) => {
      await inAdvanced(p, 'Hello There', 'Style');
      await p.type('[data-help=air-text]', 'YODA');
      await p.js(`(() => { const e = document.querySelector('main input[type=color]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '#40ff50'); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await sleep(1000);
    },
    keep: (p) => p.part('[aria-label="Section detail"]', { height: 536 }),
  },
  'how-to/ignition': {
    ...simple(1159, 1200),
    run: async (p) => { await inAdvanced(p, 'Mace Windu', 'Ignition'); await look(p, 'Build Your Own'); },
    keep: (p) => p.part(PAGE, { height: 500 }),
  },
  'advanced/editor': {
    ...simple(1280, 1000),
    run: async (p) => { await inAdvanced(p, 'Duality', 'Style'); await look(p, 'Duality'); },
  },
  'advanced/routing': {
    ...simple(1160, 1000),
    run: async (p) => { await inAdvanced(p, 'Duality', 'Live sliders'); await look(p, 'Add: Shimmers when you swing'); },
    keep: (p) => p.part(WORK_AREA, { width: 952, height: 465 }),
  },
  'advanced/fury': {
    ...simple(1096, 1000),
    run: async (p) => {
      await inAdvanced(p, 'Duality', 'Style');
      await look(p, 'Fury');
      await p.press('Bigger');
      await p.slide('try-motion-swing', 15);
      await sleep(2500);
    },
    keep: (p) => p.part('canvas', { width: 888, height: 240 }),
  },
  'advanced/imported': {
    ...simple(1186, 1000),
    run: async (p) => {
      await inAdvanced(p, 'Duality', 'Put it on my saber');
      await look(p, 'config.h');
      await p.press('Paste code');
      await sleep(500);
      await p.type('textarea', IMPORTED);
      await sleep(300);
      await p.press('Read the code');
      await sleep(800);
      await look(p, 'Apply to Editor');
      await p.js(`document.querySelector('[aria-label^="Import status"], [data-testid^="import-status"]')?.scrollIntoView({ block: 'center' })`);
    },
    keep: (p) => p.part('[aria-label="Section detail"]', { width: 700, height: 460 }),
  },
  'advanced/output': {
    ...simple(1198, 1060),
    run: async (p) => { await inAdvanced(p, 'Duality', 'Put it on my saber'); await look(p, '89sabers V3.9'); },
    keep: (p) => p.part(WORK_AREA, { width: 990, height: 510 }),
  },
};

async function openPage(picture) {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done) => { socket.onopen = done; });
  let last = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    if (!id) return;
    const [ok, fail] = waiting.get(id);
    waiting.delete(id);
    if (error) fail(new Error(error.message)); else ok(result);
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    waiting.set(++last, [ok, fail]);
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: picture.width, height: picture.height, deviceScaleFactor: 2, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: SETUP });

  const page = {
    js,
    press: (text) => js(`press(${JSON.stringify(text)})`),
    /** Presses, then holds the blade still after this many drawn frames. */
    pressAndFreeze: (text, frames) => js(`press(${JSON.stringify(text)}); new Promise((done) => { let n = ${frames}; const next = () => (n-- ? requestAnimationFrame(next) : (freeze(), done())); next(); })`),
    slide: (id, value) => js(`(() => { const e = document.getElementById('${id}'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${value}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`),
    /** An option of a list, by the words next to the list and in it. */
    choose: (label, option) => js(`(() => { const e = field(${JSON.stringify(label)}); e.value = [...e.options].find((o) => o.text === ${JSON.stringify(option)}).value; e.dispatchEvent(new Event('change', { bubbles: true })); })()`),
    set: (label, value) => js(`(() => { const e = field(${JSON.stringify(label)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${value}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`),
    type: async (selector, text) => {
      await js(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.select?.(); })()`);
      await send('Input.insertText', { text });
    },
    open: async (path) => {
      await send('Page.navigate', { url: URL_BASE + path });
      for (let i = 0; i < 300 && !(await js(`!!document.querySelector('canvas') && document.body.innerText.length > 200`).catch(() => false)); i++) await sleep(200);
      await sleep(2000);
    },
    /** The box of an element, with a fixed size where one is given. */
    part: async (selector, { width, height, scale = 1 }) => {
      const box = await js(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
      return { ...box, ...(width && { width }), ...(height && { height }), scale };
    },
    save: async (file, clip) => {
      const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 86, ...(clip && { clip: { scale: 1, ...clip } }) });
      await writeFile(file, Buffer.from(data, 'base64'));
    },
  };
  await page.open('/editor');
  return { page, close: () => send('Page.close').catch(() => {}) };
}

const wanted = process.argv.slice(2);
const names = Object.keys(PICTURES).filter((name) => !wanted.length || wanted.some((w) => name === w || name.endsWith(`/${w}`)));
const profile = await mkdtemp(join(tmpdir(), 'guide-pictures-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 100 && !(await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false)); i++) await sleep(100);
  for (const name of names) {
    const picture = PICTURES[name];
    const { page, close } = await openPage(picture);
    // Every picture starts from an empty browser.
    await page.js(`(async () => { localStorage.clear(); for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name); })()`);
    await page.open('/editor');
    try {
      await picture.run(page);
      const clip = await picture.keep?.(page);
      await page.save(join(process.env.OUT ?? OUT, `${name}.webp`), clip);
      console.log(name, clip ? `${Math.round(clip.width * 2 * (clip.scale ?? 1))} x ${Math.round(clip.height * 2 * (clip.scale ?? 1))}` : `${picture.width * 2} x ${picture.height * 2}`);
    } catch (error) {
      console.error(`${name}: ${error.message.split('\n')[0]}`);
      process.exitCode = 1;
    }
    await close();
  }
} finally {
  chrome.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
