// Works out what each template costs from the sizes measure.mjs noted, writes
// packages/codegen/src/flashCostModel.ts, and prints how far off the model is
// on the builds it never used.
//
//   node scripts/flash-cost/fit.mjs [<work-dir> ...]
//
// Without a folder it reads scripts/flash-cost/sizes.json, the measurements
// the model in the repository was made from. With one it adds what is in there
// to that file, in place of older measurements of the same builds.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const { byId } = await import(join(root, 'packages/hardware-profiles/dist/index.js'));
const { codeTemplate, flashParts } = await import(join(root, 'packages/codegen/dist/index.js'));

// ─── Measurements: the styles are kept as counts of their templates ───
const store = join(here, 'sizes.json');
let builds = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : [];
const folders = process.argv.slice(2);
if (folders.length > 0) {
  const found = folders.flatMap((folder) => readFileSync(join(resolve(folder), 'sizes.jsonl'), 'utf8').trim().split('\n')).map((line) => {
    const { use, id, bytes, codes } = JSON.parse(line);
    const { styles, uses, pictures } = flashParts(use === 'base' ? [] : codes);
    return { use, id, bytes, styles, uses: Object.fromEntries(uses), ...(pictures && { pictures }) };
  });
  const again = new Set(found.map((b) => b.id));
  builds = [...builds.filter((b) => !again.has(b.id)), ...found];
  writeFileSync(store, `[\n${builds.map((b) => JSON.stringify(b)).join(',\n')}\n]\n`);
}
if (builds.length === 0) throw new Error('usage: fit.mjs <work-dir of measure.mjs>');
const sizeOf = (id) => builds.find((b) => b.id === id)?.bytes ?? 0;
// The prop file alone, and what each of its switches adds to that.
const props = Object.fromEntries(builds.filter((b) => /^prop /.test(b.id)).map((b) => {
  const id = b.id.slice(5);
  return [id, sizeOf(`plain ${id}`) || b.bytes];
}));
const PROP_OF = { FETT263: 'fett263', ENABLE: 'fett263', SA22C: 'sa22c', GESTURE: 'sa22c', VOLUME: 'sa22c', CAIWYN: 'caiwyn' };
const switches = {};
for (const b of builds) {
  const [, define, needed] = /^define (\S+)(?: after (\S+))?$/.exec(b.id) ?? [];
  if (!define || !b.bytes) continue;
  const prop = props[PROP_OF[define.split('_')[0]] ?? 'bc'];
  const before = needed ? sizeOf(`define ${needed}`) || prop : prop;
  if (b.bytes !== before) switches[define] = b.bytes - before;
}
const chassis = Object.fromEntries(
  builds.filter((b) => /^chassis /.test(b.id)).map((b) => {
    const id = b.id.slice(8);
    return [id, { bytes: b.bytes, prop: 'fett263', switches: (byId(id)?.propDefines ?? []).map((d) => d.split(/\s/)[0]) }];
  }),
);
const stock = sizeOf('prop fett263');
const v2 = sizeOf('board v2') - stock;

// ─── Fit ───
// Each template has two numbers: once per firmware, and for each different use.
// There are more of them than some builds can tell apart, so each is pulled
// toward the average of its kind, and none may be below zero.
// The dots of pictures in the air: what they take is known.
const dataOf = (r) => 4 * (r.pictures ?? 0);
const kindOf = (name) => codeTemplate(name)?.gives ?? 'color';
function fit(rows, pull) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r.uses)))].sort();
  const columns = [
    { key: 'first', group: null, of: () => 1 },
    { key: 'style', group: null, of: (r) => r.styles - 1 },
    ...names.flatMap((n) => [
      { key: `once ${n}`, group: `once ${kindOf(n)}`, of: (r) => (r.uses[n] ? 1 : 0) },
      { key: `each ${n}`, group: `each ${kindOf(n)}`, of: (r) => r.uses[n] ?? 0 },
    ]),
  ];
  const weight = rows.map((r) => 1 / r.styles);
  const X = columns.map((c) => rows.map(c.of));
  const w = columns.map(() => 0);
  const left = rows.map((r) => r.bytes - stock - dataOf(r));
  const mean = {};
  for (let round = 0; round < 1500; round++) {
    for (const [j, x] of X.entries()) {
      const { group } = columns[j];
      const ridge = group ? pull : 0;
      let top = ridge * (mean[group] ?? 0);
      let bottom = ridge;
      for (let i = 0; i < x.length; i++) {
        if (!x[i]) continue;
        top += weight[i] * x[i] * (left[i] + x[i] * w[j]);
        bottom += weight[i] * x[i] * x[i];
      }
      const next = bottom > 0 ? Math.max(0, top / bottom) : 0;
      const change = next - w[j];
      if (change === 0) continue;
      for (let i = 0; i < x.length; i++) if (x[i]) left[i] -= x[i] * change;
      w[j] = next;
    }
    const groups = {};
    columns.forEach(({ group }, j) => { if (group) (groups[group] ??= []).push(w[j]); });
    for (const [g, all] of Object.entries(groups)) mean[g] = all.reduce((a, b) => a + b, 0) / all.length;
  }
  const at = Object.fromEntries(columns.map((c, j) => [c.key, w[j]]));
  const model = {
    first: at.first, perStyle: at.style,
    templates: Object.fromEntries(names.map((n) => [n, [at[`once ${n}`], at[`each ${n}`]]])),
    unknown: ['once', 'each'].map((k) => (mean[`${k} color`] + mean[`${k} function`]) / 2),
  };
  return model;
}
const predict = (m, r) =>
  m.first + (r.styles - 1) * m.perStyle + dataOf(r) +
  Object.entries(r.uses).reduce((sum, [n, count]) => { const [once, each] = m.templates[n] ?? m.unknown; return sum + once + each * count; }, 0);

const rows = builds.filter((b) => b.use === 'fit' && b.bytes);
const rms = (list) => Math.sqrt(list.reduce((a, b) => a + b * b, 0) / list.length);
let best;
for (const pull of [0.05, 0.5, 1.5, 5, 15, 50]) {
  const errors = [];
  for (let fold = 0; fold < 5; fold++) {
    const model = fit(rows.filter((_, i) => i % 5 !== fold), pull);
    rows.forEach((r, i) => { if (i % 5 === fold) errors.push((predict(model, r) - (r.bytes - stock)) / Math.sqrt(r.styles)); });
  }
  console.log(`pull ${pull}: ${Math.round(rms(errors))} bytes off, cross checked`);
  if (!best || rms(errors) < best.error) best = { pull, error: rms(errors) };
}
const model = fit(rows, best.pull);

// ─── Check on builds the fit never saw ───
const baseOf = (id) => (id.startsWith('v2') ? sizeOf('board v2') : id.startsWith('gray') ? sizeOf('chassis 89sabers-v3.9-bt') : stock);
const checks = builds.filter((b) => b.use === 'check' && b.bytes).map((r) => {
  const real = r.bytes - baseOf(r.id);
  return { id: r.id, styles: r.styles, real, off: predict(model, r) - real };
});
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))] ?? 0;
const say = (label, list) => list.length && console.log(
  `${label}: ${list.length} builds, typically ${Math.round(quantile(list.map((c) => Math.abs(c.off)), 0.5))} bytes off, 9 of 10 within ${Math.round(quantile(list.map((c) => Math.abs(c.off)), 0.9))}, worst ${Math.round(Math.max(...list.map((c) => Math.abs(c.off))))}`,
);
console.log('\nHeld out:');
say('one design', checks.filter((c) => c.styles === 1));
say('several designs', checks.filter((c) => c.styles > 1));
for (const c of checks.filter((x) => x.styles > 1)) console.log(`  ${c.id}: ${c.styles} styles, ${c.real} bytes, off by ${Math.round(c.off)} (${((c.off / c.real) * 100).toFixed(1)}%)`);
const pairs = checks.filter((c) => c.id.endsWith(' with')).flatMap((c) => {
  const without = checks.find((o) => o.id === `${c.id}out`);
  return without ? [{ id: c.id, real: c.real - without.real, off: c.off - without.off, styles: 1 }] : [];
});
say('one part added', pairs);
for (const p of pairs) console.log(`  ${p.id}: really ${p.real}, estimate ${Math.round(p.real + p.off)}`);

const baseError = builds.filter((b) => b.use === 'switches' && b.bytes).map((b) => {
  const [prop, ...names] = b.id.split(' ');
  const estimate = props[prop] + names.reduce((sum, n) => sum + (switches[n] ?? 0), 0);
  console.log(`  ${b.id}: ${b.bytes}, estimate ${estimate}, off by ${estimate - b.bytes}`);
  return Math.abs(estimate - b.bytes);
});
if (baseError.length) console.log(`switches of a prop file: at most ${Math.max(...baseError)} bytes off`);

const margin = {
  least: Math.ceil(quantile(checks.map((c) => Math.abs(c.off)), 0.9) / 100) * 100,
  share: Math.ceil(quantile(checks.map((c) => Math.abs(c.off) / c.real), 0.9) * 100) / 100,
};
console.log('margin', margin);

const number = (v) => Math.round(v);
writeFileSync(
  join(root, 'packages/codegen/src/flashCostModel.ts'),
  `// Made by scripts/flash-cost/fit.mjs from ${rows.length} ARM builds of ProffieOS 7.12, and checked
// on ${checks.length} others. Do not edit. Bytes; for templates: once per firmware, then each use.

export interface FlashModel {
  first: number;
  perStyle: number;
  margin: { least: number; share: number };
  /** What a V2 board adds to the stock V3 build. */
  v2: number;
  chassis: Record<string, { bytes: number; prop: string; switches: readonly string[] } | undefined>;
  /** The chassis that stands in for one we have not measured. */
  stock: string;
  /** What a prop file's switches add. Not listed: nothing. */
  switches: Record<string, number | undefined>;
  /** ProffieOS with a prop file and none of its switches. */
  props: Record<string, number | undefined>;
  unknown: readonly [number, number];
  templates: Record<string, readonly [number, number] | undefined>;
}

export const FLASH_MODEL: FlashModel = {
  first: ${number(model.first)},
  perStyle: ${number(model.perStyle)},
  margin: { least: ${margin.least}, share: ${margin.share} },
  v2: ${v2},
  chassis: {
${Object.entries(chassis).map(([id, c]) => `    '${id}': { bytes: ${c.bytes}, prop: '${c.prop}', switches: [${c.switches.map((d) => `'${d}'`).join(', ')}] },`).join('\n')}
  },
  stock: 'stock-proffieboard-v3',
  switches: {
${Object.entries(switches).map(([d, b]) => `    ${d}: ${b},`).join('\n')}
  },
  props: { ${Object.entries(props).map(([id, b]) => `'${id}': ${b}`).join(', ')} },
  unknown: [${model.unknown.map(number).join(', ')}],
  templates: {
${Object.entries(model.templates).map(([n, v]) => `    ${n}: [${v.map(number).join(', ')}],`).join('\n')}
  },
};
`,
);
