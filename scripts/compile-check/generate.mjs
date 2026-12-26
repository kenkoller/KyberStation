// Writes config.h files that together cover everything KyberStation's codegen
// can emit, for run.sh to compile against real ProffieOS.
//
//   node scripts/compile-check/generate.mjs <out-dir>
//
// Needs built packages (pnpm build). Imports dist/
// by path because workspace packages aren't linked for plain Node.
import { AIR_CASES } from '../air-cases.mjs';
import { COMPOSITION_CASES } from '../composition-cases.mjs';
import { effectLookCases } from '../effect-look-cases.mjs';
import { ignitionCases } from '../ignition-cases.mjs';
import { STYLE_SLIDER_CASES } from '../style-slider-cases.mjs';
import { mixedCases } from '../mixed-cases.mjs';
import { phaseCases } from '../phase-cases.mjs';
import { routeCases } from '../route-cases.mjs';
import { saberConfigCases } from '../saber-cases.mjs';
import { TUNING_CASES } from '../tuning-cases.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (path) => import(pathToFileURL(join(root, 'packages', path)).href);

// The pieces taken from apps/web import packages by name and each other
// without an extension.
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\/\w+$/.test(specifier) && context.parentURL?.includes('/apps/web/')) return next(`${specifier}.ts`, context);
    const [, name] = /^@kyberstation\/([\w-]+)$/.exec(specifier) ?? [];
    return next(name ? pathToFileURL(join(root, 'packages', name, 'dist/index.js')).href : specifier, context);
  },
});

const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: generate.mjs <out-dir>');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const [codegen, presetsPkg, profilesPkg, engineStyles, engineIgnitions] = await Promise.all(
  [
    'codegen/dist/index.js',
    'presets/dist/index.js',
    'hardware-profiles/dist/index.js',
    'engine/dist/styles/index.js',
    'engine/dist/ignition/index.js',
  ].map(load),
);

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
  ledCount: 144,
};

const entry = (name, config, options = {}) => ({
  fontName: 'font1',
  presetName: name,
  styleCodes: [codegen.generateStyleCode(config, { comments: false, ...options })],
  design: codegen.designComment(config, ''),
  propDefines: codegen.requiredPropDefines(config),
});

const stockConfig = (presets, boardType = 'proffieboard_v3') =>
  codegen.buildConfigFile({
    boardType,
    propFile: 'saber_fett263_buttons.h',
    numBlades: 1,
    numButtons: 2,
    volume: 1500,
    clashThresholdG: 3.0,
    maxClashStrength: 200,
    fett263Defines: ['FETT263_EDIT_MODE_MENU'],
    presets,
    bladeConfig: [
      {
        type: 'ws281x',
        ledCount: 144,
        pin: 'bladePin',
        colorOrder: 'Color8::GRB',
        powerPins: ['bladePowerPin2', 'bladePowerPin3'],
      },
    ],
  });

const styles = Object.keys(engineStyles.STYLE_REGISTRY);
const ignitions = Object.keys(engineIgnitions.IGNITION_REGISTRY);
const retractions = Object.keys(engineIgnitions.RETRACTION_REGISTRY);

// Every style, ignition and retraction at least once, plus option combinations.
const matrix = [];
const rows = Math.max(styles.length, ignitions.length, retractions.length);
for (let i = 0; i < rows; i++) {
  const style = styles[i % styles.length];
  matrix.push(
    entry(`matrix ${style}`, {
      ...BASE,
      style,
      ignition: ignitions[i % ignitions.length],
      retraction: retractions[i % retractions.length],
    }),
  );
}
matrix.push(
  ...Object.entries(COMPOSITION_CASES).map(([name, extra]) => entry(`own ${name}`, { ...BASE, ...extra })),
  ...Object.entries(TUNING_CASES).map(([name, extra]) => entry(`tuning ${name}`, { ...BASE, ...extra })),
  ...Object.entries(STYLE_SLIDER_CASES).map(([name, extra]) => entry(`slider ${name}`, { ...BASE, ...extra })),
  entry('swing reactions', {
    ...BASE,
    motionSwingColorShift: { r: 255, g: 30, b: 130 },
    motionSwingBrighten: 45,
  }),
  entry('dual mode', {
    ...BASE,
    dualModeIgnition: true,
    ignitionUp: 'center',
    ignitionDown: 'standard',
    retractionUp: 'center',
    retractionDown: 'standard',
  }),
  entry('preon', { ...BASE, preonEnabled: true, preonColor: { r: 0, g: 88, b: 224 }, preonMs: 300 }),
  entry('edit mode', BASE, { editMode: true }),
  entry('gradient stops', {
    ...BASE,
    style: 'gradient',
    gradientStops: [
      { position: 0, color: { r: 255, g: 0, b: 0 } },
      { position: 0.2, color: { r: 0, g: 255, b: 0 } },
      { position: 1, color: { r: 0, g: 0, b: 255 } },
    ],
  }),
);

// Edit Mode wraps colors in every style; routes put sensors and events into it.
const live = styles.map((style) =>
  entry(`edit ${style}`, { ...BASE, style, gradientEnd: { r: 255, g: 0, b: 90 } }, { editMode: true }),
);
// Routes get a firmware of their own: with the matrix they no longer fit on a board.
const routes = Object.entries(routeCases(codegen, presetsPkg.MODULATION_RECIPES))
  .map(([name, extra]) => entry(`route ${name}`, { ...BASE, ...extra }));

const phased = Object.entries(phaseCases(codegen, BASE)).map(([name, extra]) => entry(`phase ${name}`, { ...BASE, ...extra }));
const turning = Object.entries(ignitionCases(codegen)).map(([name, extra]) => entry(`turning ${name}`, { ...BASE, ...extra }));

// The template tree's Argify and Expand buttons. Argify runs on what the app
// exports for each style.
const [{ argifyTemplate, expandTemplate }, { styleToString }, { parseTemplateString }] = await Promise.all(
  [
    'apps/web/lib/templateTransformations.ts',
    'apps/web/lib/templateSerializer.ts',
    'packages/template-eval/dist/index.js',
  ].map((path) => import(new URL(`../../${path}`, import.meta.url))),
);
const argify = (preset) => ({
  ...preset,
  presetName: `argify ${preset.presetName}`,
  styleCodes: [styleToString(argifyTemplate(parseTemplateString(preset.styleCodes[0])))],
});

for (const shorthand of [
  'StyleNormalPtr<Red,Yellow,300,500,Blue,Green>()',
  'StyleNormalPtrX<Red,Yellow,Int<300>,Int<500>>()',
  'StyleRainbowPtr<300,500>()',
  'StyleRainbowPtrX<Int<300>,Int<500>,Red>()',
  'StyleStrobePtr<White,Red,15,300,800>()',
  'StyleFirePtr<Red,Yellow>()',
  'StyleFirePtr<Red,Yellow,0,1,3,0,2000,2,2000,0,0,0,4000,8,0,0,5>()',
]) {
  const name = shorthand.slice(0, shorthand.indexOf('<'));
  const expanded = expandTemplate(parseTemplateString(shorthand));
  live.push(
    { ...matrix[0], presetName: `original ${name}`, styleCodes: [shorthand] },
    { ...matrix[0], presetName: `expand ${name}`, styleCodes: [styleToString(expanded)] },
    { ...matrix[0], presetName: `both ${name}`, styleCodes: [styleToString(argifyTemplate(expanded))] },
  );
}

// Looks too: every one at both ends of its sliders, and with colors that can be changed on the saber.
const looks = ['min', 'max', 'default'].flatMap((at) =>
  Object.entries(effectLookCases(at)).map(([name, extra]) =>
    entry(`${name} ${at}`, { ...BASE, ...extra }, { editMode: at === 'default' })));

// What Live code inserts, put in the way the page does it and exported as someone's own code.
const HOST = 'Layers<Mix<Int<9000>,Blue,Red>,SimpleClashL<White>,InOutTrL<TrWipe<300>,TrWipeIn<600>>>';
const CURSOR = { layer: 'Layers', color: 'Blue', function: 'Int<', transition: 'TrWipe<', style: 'Layers' };
const liveCode = codegen.CODE_SNIPPETS.map((snippet) => {
  const { start, end, text } = codegen.placeSnippet(HOST, HOST.indexOf(CURSOR[snippet.kind]) + 1, snippet);
  const typed = codegen.formatCode(HOST.slice(0, start) + text + HOST.slice(end));
  const importedRawCode = codegen.finishedCode(typed, codegen.checkCode(typed).root);
  return entry(`live ${snippet.id}`, { ...BASE, importedRawCode, importedSource: 'Live code' }, { comments: true });
});

const files = {
  'effect-looks': stockConfig(looks),
  matrix: stockConfig(matrix),
  'live-code': stockConfig(liveCode),
  routes: stockConfig(routes),
  phases: stockConfig(phased),
  mixed: stockConfig(Object.entries(mixedCases(codegen, styles, BASE, 20)).map(([name, extra], i) => entry(name, { ...BASE, ...extra }, { editMode: i % 4 === 0 }))),
  ignitions: stockConfig(turning),
  // Two configs: together they no longer fit on a board.
  'edit-mode': stockConfig(live),
  'edit-mode-matrix': stockConfig(matrix.map(argify)),
  'edit-mode-routes': stockConfig(routes.map(argify)),
  'edit-mode-ignitions': stockConfig(Object.entries(ignitionCases(codegen))
    .map(([name, extra]) => entry(`edit ${name}`, { ...BASE, ...extra }, { editMode: true }))),
};

// The same routes on a V2, in parts small enough for the half as much flash it has.
const V2_ROUTE_PARTS = 3;
for (let part = 0; part < V2_ROUTE_PARTS; part++) {
  files[`routes-v2-${part + 1}`] = stockConfig(routes.filter((_, i) => i % V2_ROUTE_PARTS === part), 'proffieboard_v2');
}

// Gallery presets, deduplicated by generated code, split so each fits one build.
const unique = new Map();
for (const preset of presetsPkg.ALL_PRESETS) {
  const e = entry(preset.id ?? preset.name, { ...BASE, ...preset.config });
  if (!unique.has(e.styleCodes[0])) unique.set(e.styleCodes[0], e);
}
const gallery = [...unique.values()];
const PARTS = 4;
for (let part = 0; part < PARTS; part++) {
  files[`gallery-${part + 1}`] = stockConfig(gallery.filter((_, i) => i % PARTS === part));
}

// Chassis profiles: blade count, pins and defines differ per vendor.
// Sabertrio's prop file comes with the saber, not with ProffieOS, so a stock
// one stands in for it here.
const VENDOR_PROPS = new Set(['s3button_config.h']);
for (const profile of profilesPkg.ALL_PROFILES) {
  const options = profilesPkg.profileToConfigOptions(profile, [entry('one', BASE), entry('two', BASE)]);
  if (VENDOR_PROPS.has(options.propFile)) options.propFile = 'saber_fett263_buttons.h';
  files[`profile-${profile.id}`] = codegen.buildConfigFile(options);
}

// Words and pictures bring their own templates and data in front of the presets.
files.air = stockConfig(Object.entries(AIR_CASES).map(([name, extra]) => entry(name, { ...BASE, ...extra })));

// Two Spells swaps one of this chassis's own prop defines for the one it needs.
files['two-spells'] = codegen.buildConfigFile(
  profilesPkg.profileToConfigOptions(profilesPkg.byId('89sabers-v3.9-bt'), [entry('two spells', { ...BASE, style: 'twoSpells' })]),
);

// Phases switched by color change, which every prop has.
const byMenu = phaseCases(codegen, BASE)['by menu'];
for (const id of ['fett263', 'bc']) {
  files[`phases-${id}`] = codegen.buildConfigFile({
    ...profilesPkg.profileToConfigOptions(profilesPkg.byId('stock-proffieboard-v3'), [entry('phases', { ...BASE, ...byMenu })]),
    propFile: `saber_${id === 'bc' ? 'BC' : id}_buttons.h`,
    fett263Defines: undefined,
  });
}

// The same clash when someone turns the switch on by hand.
const byHand = profilesPkg.profileToConfigOptions(profilesPkg.byId('stock-proffieboard-v3'), [entry('one', BASE)]);
byHand.fett263Defines = [...(byHand.fett263Defines ?? []), 'FETT263_SPECIAL_ABILITIES'];
files['special-abilities'] = codegen.buildConfigFile(byHand);

// Each prop file the app offers, with as many of its switches as go together.
// What had to stay out goes into a second and third config.
const [{ PROP_FILES, resolveProp }, { defineName, formatDefine }] = await Promise.all(
  ['propFiles', 'propDefineCatalog'].map((name) => import(new URL(`../../apps/web/lib/${name}.ts`, import.meta.url))),
);
const stock = profilesPkg.byId('stock-proffieboard-v3');
for (const prop of PROP_FILES) {
  let rest = prop.defines.map((d) => d.define);
  for (let part = 1; part === 1 || (rest.length > 0 && part <= 5); part++) {
    // The switches still to try come last, so they win.
    const wanted = [...prop.defines.map((d) => d.define).filter((d) => !rest.includes(d)), ...rest]
      // Codegen drops Save Choreography and Multi-Phase next to this one, so it waits for the second config.
      .filter((d) => part > 1 || d !== 'FETT263_SPECIAL_ABILITIES');
    const { header, defines, notes } = resolveProp({ propFileId: prop.id, gestureDefines: wanted.map((d) => formatDefine(d)) }, stock);
    files[`prop-${prop.id}${part > 1 ? `-${part}` : ''}`] = codegen.buildConfigFile({
      ...profilesPkg.profileToConfigOptions(stock, [entry('one', BASE)]),
      propFile: header,
      fett263Defines: defines,
      propNotes: notes,
    });
    const used = new Set(defines.map(defineName));
    const left = rest.filter((d) => !used.has(d));
    if (left.length === rest.length) break;
    rest = left;
  }
}

// What people set for their own saber: a screen in the hilt, the volume, the
// number of LEDs and the tap. Once for a chassis we know, once for a pasted file.
const { buildChassisConfigFile, configPreset } = await import(new URL('../../apps/web/lib/chassisConfig.ts', import.meta.url));
const choices = { screen: true, volume: 1200, bladeLeds: 97, tapThresholdG: 2.5 };
const saber = (source) => buildChassisConfigFile({ ...source, ...choices }, [entry('one', BASE)]);
files['own-saber'] = saber({ hardwareProfileId: '89sabers-v3.9' });
files['own-saber-pasted'] = saber({ hardwareProfileId: 'custom-paste', customPasteConfig: files['profile-stock-proffieboard-v3'] });

// Staffs, crossguards, flat blades and crystals: a style for every blade.
for (const [name, { saber: source, designs }] of Object.entries(saberConfigCases(codegen, styles))) {
  files[`saber-${name}`] = buildChassisConfigFile(source, Object.entries(designs)
    .map(([presetName, extra]) => configPreset({ ...BASE, ...extra }, { fontName: 'font1', presetName })));
}

// The gallery's designs for such sabers, on the saber they were made for.
for (const shape of ['staff', 'crossguard']) {
  files[`saber-${shape}-gallery`] = buildChassisConfigFile(
    { hardwareProfileId: 'stock-proffieboard-v3', layout: { shape, otherLeds: shape === 'staff' ? 132 : 20 } },
    presetsPkg.ALL_PRESETS.filter((p) => p.shape === shape).map((p) => configPreset({ ...BASE, ...p.config }, { fontName: 'font1', presetName: p.name })),
  );
}

// What the page builds for both boards: with the commands for files over the cable.
files['cable-v3'] = codegen.withCable(files['own-saber']);
files['cable-v2'] = codegen.withCable(stockConfig([entry('one', BASE)], 'proffieboard_v2'));

for (const [name, contents] of Object.entries(files)) {
  writeFileSync(join(outDir, `${name}.h`), contents);
}
console.log(
  `${Object.keys(files).length} configs: ${matrix.length} matrix entries, ` +
    `${gallery.length} distinct styles from ${presetsPkg.ALL_PRESETS.length} gallery presets`,
);
