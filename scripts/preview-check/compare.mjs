// Plays the timeline through Hardware Preview's evaluator and reports where it
// differs from the native results.   node compare.mjs <work-dir>
import './packages.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { readTimelines } from './timelines.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const SEGMENTS = 16;
const timelines = readTimelines();

async function runPreview(styles) {
  const load = (p) => import(new URL(`../../packages/engine/dist/${p}`, import.meta.url));
  const [{ TemplateEvalBridge }, { LEDArray }] = await Promise.all(
    ['templateEval/TemplateEvalBridge.js', 'LEDArray.js'].map(load),
  );
  return styles.map(({ id, code, timeline }) => {
    const { leds: n, stepMs, events, runs, windows, end, live } = timelines[timeline ?? 'main'];
    const stats = windows.map(() => ({ sum: new Float64Array(SEGMENTS * 3), total: 0, sq: 0, rough: 0, frames: 0 }));
    for (let run = 0; run < runs; run++) {
      const bridge = new TemplateEvalBridge();
      if (!bridge.setTemplate(code)) return { id, error: bridge.error };
      if (live) bridge.liveTransitions = true;
      const leds = new LEDArray(n);
      const state = { on: false, swing: 0, angle: 0, twist: 0, battery: 1, variation: 0, lockup: 'none' };
      const frame = (dt) =>
        bridge.renderFrame(leds, dt, state.on, state.on ? 1 : 0, state.swing, state.angle, state.twist, 0.5, state.battery, state.variation);
      frame(stepMs);
      let next = 0;
      for (let t = 0; t < end; t += stepMs) {
        for (; next < events.length && events[next].at <= t; next++) {
          const e = events[next];
          if ('on' in e) [state.on, bridge.onOffSoundMs] = [e.on, e.soundMs];
          if ('swing' in e) state.swing = e.swing;
          if ('angle' in e) state.angle = e.angle;
          if ('twist' in e) state.twist = e.twist;
          if ('battery' in e) state.battery = e.battery;
          if ('variation' in e) state.variation = e.variation;
          const ability = /^user(\d)$/.exec(e.effect)?.[1];
          if (ability) bridge.triggerUserEffect(Number(ability));
          else if (e.effect) bridge.triggerEffect(e.effect, 0.6, undefined, e.soundMs);
          if (e.lockup) {
            const engineName = { normal: 'lockup' };
            if (e.lockup === 'none') bridge.releaseEffect(engineName[state.lockup] ?? state.lockup);
            else bridge.triggerEffect(engineName[e.lockup] ?? e.lockup, 0.6);
            state.lockup = e.lockup;
          }
        }
        if (!frame(stepMs)) return { id, error: bridge.error };
        const px = leds.buffer;
        windows.forEach(([, [from, to]], w) => {
          if (t < from || t >= to) return;
          const s = stats[w];
          let whole = 0, step = 0;
          for (let i = 0; i < n * 3; i++) {
            s.sum[Math.floor((Math.floor(i / 3) * SEGMENTS) / n) * 3 + (i % 3)] += (px[i] * SEGMENTS) / n;
            whole += px[i] / 3 / n;
            if (i >= 3) step += Math.abs(px[i] - px[i - 3]) / 3 / (n - 1);
          }
          s.total += whole; s.sq += whole * whole; s.rough += step; s.frames++;
        });
      }
    }
    return {
      id,
      windows: Object.fromEntries(stats.map((s, w) => [windows[w][0], {
        mean: Array.from({ length: SEGMENTS }, (_, k) => [0, 1, 2].map((c) => s.sum[k * 3 + c] / s.frames)),
        flicker: Math.sqrt(Math.max(0, s.sq / s.frames - (s.total / s.frames) ** 2)),
        rough: s.rough / s.frames,
      }])),
    };
  });
}

if (!isMainThread) {
  parentPort.postMessage(await runPreview(workerData));
} else {
  const dir = process.argv[2];
  const styles = JSON.parse(readFileSync(join(dir, 'styles.json'), 'utf8'));
  const native = new Map(
    readdirSync(dir).filter((f) => /^native-.*jsonl$/.test(f))
      .flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)))
      .map((r) => [r.id, r.windows]),
  );
  const jobs = Math.max(1, Math.min(4, availableParallelism() - 1));
  const preview = (await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: styles.filter((_, i) => i % jobs === j) });
    w.once('message', ok); w.once('error', fail);
  })))).flat();

  const order = Object.values(timelines).flatMap((t) => t.windows.map(([w]) => w));
  const rows = [];
  for (const { id, error, windows: mine } of preview) {
    const { name } = styles[id];
    const real = native.get(id);
    if (!real) { rows.push({ name, window: '-', diff: 999, note: 'no native result' }); continue; }
    if (error) { rows.push({ name, window: '-', diff: 999, note: `preview: ${error}` }); continue; }
    for (const [w, a] of Object.entries(real)) {
      const b = mine[w];
      let diff = 0, at = 0;
      a.mean.forEach((c, i) => {
        const d = Math.max(...c.map((v, k) => Math.abs(v - b.mean[i][k])));
        diff += d / SEGMENTS;
        if (d > Math.max(...a.mean[at].map((v, k) => Math.abs(v - b.mean[at][k])))) at = i;
      });
      const show = (c) => c.map(Math.round).join(',');
      const at3 = (m) => [1, 8, 14].map((i) => show(m[i])).join(' | ');
      rows.push({
        name, window: w, diff, saber: at3(a.mean), preview: at3(b.mean), flickers: `${a.flicker.toFixed(0)}/${b.flicker.toFixed(0)}`,
        flicker: b.flicker - a.flicker, rough: b.rough - a.rough,
        note: `at ${Math.round(((at + 0.5) / SEGMENTS) * 100)}%: saber ${show(a.mean[at])} preview ${show(b.mean[at])}; flicker ${a.flicker.toFixed(0)}/${b.flicker.toFixed(0)} rough ${a.rough.toFixed(0)}/${b.rough.toFixed(0)}`,
      });
    }
  }
  rows.sort((x, y) => y.diff - x.diff);
  writeFileSync(join(dir, 'report.json'), JSON.stringify(rows, null, 1));
  // Runtime verbs: the two sides are different styles on purpose, so show
  // every window (hilt | middle | tip) instead of only the misses.
  if (styles.some((s) => s.runtime)) {
    for (const s of styles) {
      console.log(`\n${s.name}\n  ${s.runtime}\n  ${s.note}`);
      for (const r of rows.filter((r) => r.name === s.name && r.diff < 900).sort((x, y) => timelines.main.windows.findIndex(([w]) => w === x.window) - timelines.main.windows.findIndex(([w]) => w === y.window))) {
        console.log(`  ${r.window.padEnd(11)} ${r.diff.toFixed(0).padStart(4)}  saber ${r.saber.padEnd(38)} preview ${r.preview.padEnd(38)} flicker ${r.flickers}`);
      }
    }
    process.exit(0);
  }
  const LIMIT = Number(process.env.LIMIT ?? 12);
  const names = [...new Set(rows.map((r) => r.window))].filter((w) => w !== '-');
  names.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const w of names) {
    const mine = rows.filter((r) => r.window === w && r.diff < 900);
    console.log(`${w.padEnd(15)} average ${(mine.reduce((s, r) => s + r.diff, 0) / mine.length).toFixed(1).padStart(5)}  over limit ${mine.filter((r) => r.diff > LIMIT).length}`);
  }
  // One line per style: its worst window, then the others over the limit.
  const byStyle = Map.groupBy(rows.filter((r) => r.diff > LIMIT), (r) => r.name);
  console.log(`\n${styles.length - byStyle.size} of ${styles.length} styles within ${LIMIT} of 255 everywhere`);
  for (const [name, [worst, ...rest]] of [...byStyle].slice(0, Number(process.env.SHOW ?? 40))) {
    console.log(`${worst.diff.toFixed(0).padStart(4)}  ${name} [${worst.window}] ${worst.note}${rest.length ? `; also ${rest.map((r) => `${r.window} ${r.diff.toFixed(0)}`).join(', ')}` : ''}`);
  }
}
