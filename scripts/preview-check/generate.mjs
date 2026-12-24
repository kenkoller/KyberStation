// Writes styles.json (what to compare) and shard-*.inc (the same styles for the
// native harness).   node generate.mjs <out-dir> <shards> [filter]
import './packages.mjs';
import { COMPOSITION_CASES } from '../composition-cases.mjs';
import { effectLookCases } from '../effect-look-cases.mjs';
import { ignitionCases } from '../ignition-cases.mjs';
import { STYLE_SLIDER_CASES } from '../style-slider-cases.mjs';
import { mixedCases } from '../mixed-cases.mjs';
import { phaseCases } from '../phase-cases.mjs';
import { routeCases } from '../route-cases.mjs';
import { saberStyleCases } from '../saber-cases.mjs';
import { TUNING_CASES } from '../tuning-cases.mjs';
import { readTimelines } from './timelines.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const load = (path) => import(new URL(`../../packages/${path}`, import.meta.url));
const [codegen, { ALL_PRESETS, MODULATION_RECIPES }, styles, ignition] = await Promise.all(
  ['codegen/dist/index.js', 'presets/dist/index.js', 'engine/dist/styles/index.js', 'engine/dist/ignition/index.js'].map(load),
);
const [outDir, shards, filter] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const BASE = {
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 800,
  shimmer: 0.1,
  ledCount: 128,
};
const generate = (config) => codegen.generateStyleCode(config, { comments: false });

const units = readFileSync(new URL('./units.txt', import.meta.url), 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//'));

// `run.sh verb…`: what the saber draws from a runtime preset (the verb's own
// template in ProffieOS's styles/style_parser.h, with this design's arguments)
// next to what the editor shows for the same design.
const VERB_STYLES = ['stable', 'gradient', 'rotoscope', 'darksaber', 'unstable', 'fire', 'plasma', 'cinder',
  'ember', 'candle', 'pulse', 'aurora', 'nebula', 'prism', 'sithFlicker', 'tempoLock'];
function fillArgs(template, args) {
  let out = '';
  for (let i = 0; i < template.length;) {
    const m = /^(RgbArg|IntArg)<\s*(\d+)\s*,/.exec(template.slice(i));
    if (!m || /\w/.test(template[i - 1] ?? '')) { out += template[i++]; continue; }
    let depth = 1, j = i + m[1].length + 1;
    for (; depth; j++) depth += template[j] === '<' ? 1 : template[j] === '>' ? -1 : 0;
    const value = args[Number(m[2]) - 1];
    if (value === undefined) throw new Error(`no argument ${m[2]} for ${template.slice(i, j)}`);
    out += m[1] === 'RgbArg' ? `Rgb16<${value}>` : `Int<${value}>`;
    i = j;
  }
  return out;
}
function verbStyles() {
  const parser = readFileSync(join(process.env.PROFFIEOS_DIR, 'styles/style_parser.h'), 'utf8').replace(/\/\/.*$/gm, '');
  const native = (styleString) => {
    const [verb, ...args] = styleString.split(' ');
    const m = new RegExp(`\\{\\s*"${verb}",\\s*([\\s\\S]*?>\\(\\))`).exec(parser);
    if (!m) throw new Error(`no "${verb}" in style_parser.h`);
    return fillArgs(m[1].replace(/\s+/g, ' '), args);
  };
  const entry = (style, config, mapping) => ({
    name: `verb ${mapping.verb} (${style}, ${mapping.fidelity})`,
    code: generate(config), native: native(mapping.styleString), runtime: mapping.styleString, note: mapping.note,
  });
  return [
    ...VERB_STYLES.map((style) => {
      const config = { ...BASE, style };
      return entry(style, config, codegen.mapBladeConfigToRuntimeStyle(config));
    }),
    // No style maps to `standard`; it is the plain blade.
    entry('stable', BASE, {
      verb: 'standard', fidelity: 'unmapped', note: 'Not used by the mapper.',
      styleString: codegen.buildStandardStyleString({
        color: BASE.baseColor, clashColor: BASE.clashColor, extensionMs: BASE.ignitionMs, retractionMs: BASE.retractionMs,
      }),
    }),
  ];
}

const all = filter?.startsWith('verb') ? verbStyles() : [
  ...units.map((code) => ({ name: `unit ${code}`, code: `StylePtr<${code}>()` })),
  ...Object.keys(styles.STYLE_REGISTRY).map((style) => ({ name: `style ${style}`, code: generate({ ...BASE, style }) })),
  ...Object.entries(ignitionCases(codegen)).map(([name, extra]) => ({
    name: `turning ${name}`, timeline: 'turning', code: generate({ ...BASE, shimmer: 0, ignitionMs: 600, retractionMs: 600, ...extra }),
  })),
  ...Object.keys(ignition.IGNITION_REGISTRY).map((id) => ({ name: `ignition ${id}`, code: generate({ ...BASE, ignition: id }) })),
  ...Object.entries(TUNING_CASES).map(([name, extra]) => ({ name: `tuning ${name}`, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(COMPOSITION_CASES).map(([name, extra]) => ({ name: `own ${name}`, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(effectLookCases(process.env.LOOKS_AT)).map(([name, extra]) => ({ name, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(STYLE_SLIDER_CASES).map(([name, extra]) => ({ name: `slider ${name}`, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(routeCases(codegen, MODULATION_RECIPES)).map(([name, extra]) => ({ name: `route ${name}`, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(phaseCases(codegen, { ...BASE, shimmer: 0 })).map(([name, extra]) => ({ name: `phase ${name}`, code: generate({ ...BASE, shimmer: 0, ...extra }) })),
  ...Object.entries(saberStyleCases(codegen, Object.keys(styles.STYLE_REGISTRY))).map(([name, { extra, use, leds, blade, timeline }]) => ({
    name: `saber ${name}`, ...(timeline && { timeline }), code: codegen.bladeStyleCode({ ...BASE, shimmer: 0, ...extra }, use, leds, { comments: false }, blade),
  })),
  ...Object.entries(mixedCases(codegen, Object.keys(styles.STYLE_REGISTRY), BASE, Number(process.env.MIXED ?? 24)))
    .map(([name, extra]) => ({ name, code: generate({ ...BASE, ...extra }) })),
  ...Object.entries(process.env.CASES ? JSON.parse(readFileSync(process.env.CASES, 'utf8')) : {})
    .map(([name, extra]) => ({ name: `case ${name}`, code: generate({ ...BASE, ...extra }) })),
  ...ALL_PRESETS.map((p) => ({ name: `preset ${p.id}`, code: generate({ ...BASE, ...p.config }) })),
  ...ALL_PRESETS.filter((p) => p.shape).flatMap((p) => (p.shape === 'staff' ? [1] : [1, 2]).map((blade) => ({
    name: `preset ${p.id}, other blade ${blade}`,
    code: codegen.bladeStyleCode({ ...BASE, ...p.config }, p.shape === 'staff' ? 'second' : 'side', p.shape === 'staff' ? 128 : 20, { comments: false }, blade),
  }))),
];
/** `a|b` is either, `=a` is exactly that name. */
const wanted = (name) => (filter ?? '').split('|').some((f) => (f.startsWith('=') ? name === f.slice(1) : name.includes(f)));
const seen = new Set();
const list = all
  .filter(({ name, code, native = '' }) => wanted(name) && !seen.has(code + native) && seen.add(code + native))
  .map((s, id) => ({ id, ...s }));
writeFileSync(join(outDir, 'styles.json'), JSON.stringify(list));

const timelines = readTimelines();
const LOCKUP = { none: 'NONE', normal: 'NORMAL', drag: 'DRAG', melt: 'MELT', lightning: 'LIGHTNING_BLOCK' };
const eventsOf = ({ events, fullSwing }) => events.flatMap((e) => {
  const row = (kind, value) => `  { ${e.at}, Event::${kind}, (float)(${value}) },`;
  return [
    'soundMs' in e && row('SOUND', e.soundMs / 1000),
    'on' in e && row('ON', e.on ? 1 : 0),
    'effect' in e && row('EFFECT', `EFFECT_${e.effect.toUpperCase()}`),
    'lockup' in e && row('LOCKUP', `SaberBase::LOCKUP_${LOCKUP[e.lockup]}`),
    'swing' in e && row('SWING', e.swing * fullSwing),
    'angle' in e && row('ANGLE', e.angle),
    'twist' in e && row('TWIST', e.twist),
    'battery' in e && row('BATTERY', e.battery),
    'variation' in e && row('VARIATION', e.variation),
  ].filter(Boolean);
});
const common = Object.entries(timelines).flatMap(([name, timeline]) => {
  const events = eventsOf(timeline);
  const { windows, end, leds, stepMs, runs } = timeline;
  return [
    `static const Event kEvents_${name}[] = {`, ...events, '};',
    `static const Window kWindows_${name}[] = {`, ...windows.map(([n, [a, b]]) => `  { "${n}", ${a}, ${b} },`), '};',
    `#define RUN_${name}(ID, ...) RunTimeline(ID, __VA_ARGS__, kEvents_${name}, ${events.length}, kWindows_${name}, ${windows.length}, ${leds}, ${stepMs}, ${end}, ${runs})`,
  ];
});
common.push('int main() {');
for (let i = 0; i < Number(shards); i++) {
  const mine = list.filter((s) => s.id % shards === i);
  writeFileSync(join(outDir, `shard-${i}.inc`), [...common, ...mine.map((s) => `  RUN_${s.timeline ?? 'main'}(${s.id}, ${(s.native ?? s.code).trim().replace(/[;,]$/, '')});`), '}', ''].join('\n'));
}
console.log(`${list.length} styles in ${shards} parts`);
