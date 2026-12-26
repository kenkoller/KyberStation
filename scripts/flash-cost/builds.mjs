// Which firmwares to build for the flash-space model, and which of them are
// kept out of the fit to check it on. Same list every time: the picks come
// from a seeded generator.
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\/\w+$/.test(specifier) && context.parentURL?.includes('/apps/web/')) return next(`${specifier}.ts`, context);
    const [, name] = /^@kyberstation\/([\w-]+)$/.exec(specifier) ?? [];
    return next(name ? pathToFileURL(join(root, 'packages', name, 'dist/index.js')).href : specifier, context);
  },
});
const dist = (path) => import(pathToFileURL(join(root, 'packages', path)).href);
const [codegen, presets, profiles, { STYLE_REGISTRY }, { IGNITION_REGISTRY, RETRACTION_REGISTRY }] = await Promise.all(
  ['codegen/dist/index.js', 'presets/dist/index.js', 'hardware-profiles/dist/index.js', 'engine/dist/styles/index.js', 'engine/dist/ignition/index.js'].map(dist),
);
const { AIR_CASES, testPicture } = await import('../air-cases.mjs');
const { COMPOSITION_CASES } = await import('../composition-cases.mjs');
const { TUNING_CASES } = await import('../tuning-cases.mjs');
const { STYLE_SLIDER_CASES } = await import('../style-slider-cases.mjs');
const { routeCases } = await import('../route-cases.mjs');
const { ignitionCases } = await import('../ignition-cases.mjs');
const { phaseCases } = await import('../phase-cases.mjs');
const { effectLookCases } = await import('../effect-look-cases.mjs');
const { mixedDesign } = await import('../mixed-cases.mjs');
const { defineName, formatDefine } = await import(pathToFileURL(join(root, 'apps/web/lib/propDefineCatalog.ts')).href);
const { PROP_FILES, resolveProp } = await import(pathToFileURL(join(root, 'apps/web/lib/propFiles.ts')).href);

export const BASE = {
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable', ignition: 'standard', retraction: 'standard',
  ignitionMs: 300, retractionMs: 800, shimmer: 0.1, ledCount: 144,
};

let state = 20261223;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const several = (list, count) => Array.from({ length: count }, () => pick(list));

const design = (name, extra = {}) => [name, { ...BASE, ...extra }];
const group = (prefix, cases) => Object.entries(cases).map(([name, extra]) => design(`${prefix} ${name}`, extra));

const styles = Object.keys(STYLE_REGISTRY).filter((s) => s !== 'stable').map((style) => design(`style ${style}`, { style }));
const swings = [
  ...Object.keys(IGNITION_REGISTRY).map((ignition) => design(`ignition ${ignition}`, { ignition })),
  ...Object.keys(RETRACTION_REGISTRY).map((retraction) => design(`retraction ${retraction}`, { retraction })),
];
const added = [...group('own', COMPOSITION_CASES), ...group('tuning', TUNING_CASES), ...group('slider', STYLE_SLIDER_CASES)];
const routes = group('route', routeCases(codegen, presets.MODULATION_RECIPES));
// Every other gallery preset is never seen by the fit.
const gallery = presets.ALL_PRESETS.map((p) => [`gallery ${p.id ?? p.name}`, { ...BASE, ...p.config }]);
const seen = gallery.filter((_, i) => i % 2 === 0);
const unseen = gallery.filter((_, i) => i % 2 === 1);

const code = ([name, config]) => ({ name, code: codegen.generateStyleCode(config, { comments: false }) });
const v3 = profiles.byId('stock-proffieboard-v3');

/** config.h as the app writes it for a chassis, with these style codes. */
function configFile(designs, { profile = v3, prop, board, switches } = {}) {
  const options = profiles.profileToConfigOptions(
    profile,
    designs.map(({ code: styleCode }, i) => ({ fontName: `font${i}`, presetName: `preset${i}`, styleCodes: [styleCode] })),
  );
  const { header, defines } = resolveProp(prop ? { propFileId: prop } : {}, profile);
  // Sabertrio's prop comes with the saber; a stock one stands in, as in compile-check.
  const propDefines = switches ?? defines;
  const propFile = header === 's3button_config.h' ? 'saber_fett263_buttons.h' : header;
  return codegen.buildConfigFile({ ...options, propFile, fett263Defines: propDefines.length > 0 ? propDefines : undefined, ...(board && { boardType: board }) });
}

const EMPTY = [{ name: 'empty', code: 'StylePtr<Black>()' }];
const builds = [];
const add = (use, id, designs, options) => builds.push({ use, id, designs, config: configFile(designs, options), options });

// What a firmware weighs before the first real style, per chassis and prop file.
for (const profile of profiles.ALL_PROFILES) add('base', `chassis ${profile.id}`, EMPTY, { profile });
for (const prop of PROP_FILES) add('base', `prop ${prop.id}`, EMPTY, { prop: prop.id });
add('base', 'board v2', EMPTY, { board: 'proffieboard_v2' });

// One change at a time, then mixes: what's shared between designs only shows there.
for (const d of [design('style stable'), ...styles, ...swings, ...added]) add('fit', d[0], [code(d)]);
for (const d of routes.filter((_, i) => i % 4 === 0)) add('fit', d[0], [code(d)]);
const pool = [...styles, ...swings, ...added, ...routes, ...seen, ...seen];
[2, 2, 3, 3, 4, 5, 6, 8, 10, 12].forEach((count, row) => {
  for (let i = 0; i < 6; i++) add('fit', `mix ${row}-${i}`, several(pool, count).map(code));
});

// Part of the blade, a crystal of its own and side blades that wait. After the mixes, so those stay the same.
const on = (use, [name, config], extra) => ({ name, code: codegen.bladeStyleCode({ ...config, ...extra }, use, 144, { comments: false }) });
const some = [design('stable'), design('fire', { style: 'fire' }), ...[0, 40, 80, 120].map((i) => seen[i])];
for (const [i, d] of some.entries()) {
  add('fit', `saber part ${i}`, [on('main', d, { litPart: 0.5 })]);
  add('fit', `saber waits ${i}`, [on('main', d), on('side', d, { otherBlades: { delayMs: 300 } })]);
}
add('fit', 'saber parts', some.map((d, i) => on('main', d, { litPart: 0.3 + i / 10 })));
for (const { id } of codegen.CRYSTAL_LOOKS.filter((l) => l.id !== 'blade')) {
  for (const always of [false, true]) add('fit', `saber crystal ${id}${always ? ' always' : ''}`, [code(some[0]), on('crystal', some[0], { crystal: { look: id, always } })]);
}

// Never used in the fit.
[1, 1, 2, 3, 5, 8, 12].forEach((count, row) => {
  for (let i = 0; i < 4; i++) add('check', `unseen ${row}-${i}`, several(unseen, count).map(code));
});
// One layer, reaction or route on top of a design from the gallery: what a badge next to it says.
const pieces = [...group('own', COMPOSITION_CASES), ...routes];
for (let i = 0; i < 20; i++) {
  const [name, config] = pick(unseen);
  const [piece, extra] = pick(pieces);
  const { layers, reactions, modulation } = extra;
  const parts = Object.fromEntries(Object.entries({ layers, reactions, modulation }).filter(([, v]) => v));
  add('check', `pair ${i} without`, [code([name, config])]);
  add('check', `pair ${i} with`, [code([`${name} + ${piece}`, { ...config, ...parts }])]);
}
add('check', 'v2 five', several(unseen, 5).map(code), { board: 'proffieboard_v2' });
add('check', 'gray board six', several(unseen, 6).map(code), { profile: profiles.byId('89sabers-v3.9-bt') });

// The switches of a prop file, one at a time on top of the prop alone.
for (const prop of PROP_FILES) {
  if (prop.defines.length === 0) continue;
  add('base', `plain ${prop.id}`, EMPTY, { prop: prop.id, switches: [] });
  for (const { define, requiresAny } of prop.defines) {
    const needs = requiresAny?.[0];
    add('base', `define ${define}${needs ? ` after ${needs}` : ''}`, EMPTY, { prop: prop.id, switches: [...(needs ? [needs] : []), define].map((d) => formatDefine(d)) });
  }
}
// Several at once, to see if they add up.
for (let i = 0; i < 8; i++) {
  const prop = PROP_FILES[[0, 0, 0, 0, 1, 1, 2, 2][i]];
  const { defines } = resolveProp({ propFileId: prop.id, gestureDefines: several(prop.defines, 7).map((d) => formatDefine(d.define)) }, { propFile: prop.header, propDefines: [] });
  add('switches', `${prop.id} ${defines.map(defineName).join(' ')}`, EMPTY, { prop: prop.id, switches: defines });
}

// Edit Mode wraps every color, so the saber can change it.
const edit = ([name, config]) => ({ name, code: codegen.generateStyleCode(config, { comments: false, editMode: true }) });
for (const d of [design('style stable'), ...several([...styles, ...swings, ...added], 7)]) add('fit', `edit ${d[0]}`, [edit(d)]);
[3, 5, 8].forEach((count) => add('fit', `edit mix ${count}`, several(pool, count).map(edit)));
[1, 1, 1, 4, 7].forEach((count, i) => add('check', `edit unseen ${i}`, several(unseen, count).map(edit)));
// Far bigger than anything in the fit.
[25, 45].forEach((count) => add('check', `unseen big ${count}`, several(unseen, count).map(code)));

// ─── Second round: ignitions, paces, effect looks, phases ───
// Several designs per build, so each new template is seen next to others.
// A screen in the hilt. It adds the same on every chassis.
add('base', 'define ENABLE_SSD1306', EMPTY, { prop: 'fett263', switches: ['ENABLE_SSD1306'] });
const newer = [...group('turning', ignitionCases(codegen)), ...group('look', effectLookCases('default')), ...group('phase', phaseCases(codegen, BASE))];
const STEP = 4;
for (let i = 0; i < Math.ceil(newer.length / STEP); i++) {
  add('fit', `newer ${i}`, newer.filter((_, at) => at % Math.ceil(newer.length / STEP) === i).map(code));
}
const mixed = (seed) => code([`mixed ${seed}`, mixedDesign(codegen, Object.keys(STYLE_REGISTRY), BASE, seed)]);
for (let seed = 1; seed <= 16; seed++) add('fit', `mixed ${seed}`, [mixed(seed)]);
for (let seed = 101; seed <= 112; seed++) add('check', `mixed unseen ${seed}`, [mixed(seed)]);
for (let i = 0; i < 4; i++) add('check', `mixed unseen together ${i}`, [0, 1, 2, 3, 4].map((n) => mixed(120 + 5 * i + n)));

// ─── Third round: ignitions and retractions made of parts, which take a pace ───
const [comes, goes] = [codegen.SIGNATURE_IGNITIONS, codegen.SIGNATURE_RETRACTIONS].map((all) => all.filter((s) => s.paced).map((s) => s.id));
const inParts = (i, extra) => code(design('', { ignition: comes[i % comes.length], retraction: goes[i % goes.length], ...extra }));
const at = (name) => ({ ignitionEasing: { type: 'preset', name }, retractionEasing: { type: 'preset', name } });
const sound = { matchSound: { ignition: true, retraction: true } };
const PACED = ['ease-in-quad', 'ease-out-quart', 'ease-in-out-cubic'];
for (let i = 0; i < comes.length; i++) add('fit', `parts ${comes[i]} ${goes[i]}`, [inParts(i)]);
PACED.forEach((name, row) => add('fit', `parts at ${name}`, [0, 1, 2, 3].map((n) => inParts(4 * row + n, at(name)))));
for (let i = 0; i < 4; i++) {
  add('check', `parts unseen ${i}`, [code(design('', { ignition: comes[3 * i], retraction: goes[3 * i + 1], ignitionMs: 900, ...(i % 2 ? at(PACED[i - 1]) : sound) }))]);
}

export { builds };

// ─── Fourth round: words and pictures in the air ───
// Their dots are counted by themselves, four bytes a number.
const inTheAir = Object.entries(AIR_CASES).map(([name, extra]) => design(name, extra));
for (const d of inTheAir) add('fit', d[0], [code(d)]);
add('fit', 'air several words', ['YES', 'NO', 'MAYBE'].map((text) => code(design('', { style: 'inTheAir', air: { show: 'words', text } }))));
add('fit', 'air among others', [inTheAir[0], inTheAir[5], ...several(pool, 3)].map(code));
const unseenPicture = { show: 'picture', picture: testPicture(128, 48, [{ r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 0 }, { r: 0, g: 0, b: 255 }]) };
add('check', 'air unseen word', [code(design('', { style: 'inTheAir', ignition: 'stutter', air: { show: 'words', text: 'OBI-WAN', fill: 'rainbow' } }))]);
add('check', 'air unseen picture', [code(design('', { style: 'inTheAir', air: unseenPicture }))]);
add('check', 'air unseen together', [
  ...['SABER', 'KYBER'].map((text) => code(design('', { style: 'inTheAir', air: { show: 'words', text } }))),
  code(design('', { style: 'inTheAir', air: unseenPicture })), ...several(unseen, 3).map(code),
]);
