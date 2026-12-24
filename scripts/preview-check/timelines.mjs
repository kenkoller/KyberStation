// The timelines of timeline.json, with their windows spelled out.
import { readFileSync } from 'node:fs';

export function readTimelines() {
  const { turning, ...main } = JSON.parse(readFileSync(new URL('./timeline.json', import.meta.url), 'utf8'));
  const { slices, sliceMs, ...rest } = turning;
  const windows = {};
  for (const [name, [from, to]] of Object.entries(slices)) {
    for (let t = from; t < to; t += sliceMs) windows[`${name} +${t - from}`] = [t, t + sliceMs];
  }
  return Object.fromEntries(Object.entries({ main, turning: { ...main, ...rest, windows, live: true } }).map(([name, t]) => {
    const list = Object.entries(t.windows);
    return [name, { ...t, runs: Number(process.env.RUNS ?? t.runs), windows: list, end: Math.max(...list.map(([, [, to]]) => to)) }];
  }));
}
