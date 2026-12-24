// Every setting a page can change has to end up somewhere. This test finds the
// settings by reading the pages, so a new control fails here until someone has
// traced it: give it a case below, or say honestly that no saber gets it
// (PREVIEW_ONLY_SETTINGS in lib/deliverability.ts) and label it on its page.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BladeConfig } from '@kyberstation/engine';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { STYLE_PARAMS } from '@/components/editor/blade-style/styleCatalog';
import { buildSettingsFile } from '@/lib/saberPaths';
import { customizedKnobs, getDeliverability, PREVIEW_ONLY_SETTINGS } from '@/lib/deliverability';
import { changesBlade } from '@/lib/simple/design';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const GREEN = { r: 9, g: 200, b: 77 };
const RED = { r: 200, g: 0, b: 0 };
const WAVES = { colorBrightnessWave: 50 };
const PICTURE = { style: 'imageScroll', imageWidth: 2, imageHeight: 1, imageData: [255, 0, 0, 0, 0, 255] };

/** A change to the setting, and the design it needs to be visible in. */
const CASES: Record<string, { value: unknown; on?: Record<string, unknown> }> = {
  baseColor: { value: GREEN },
  clashColor: { value: GREEN },
  blastColor: { value: GREEN },
  lockupColor: { value: GREEN },
  preonColor: { value: GREEN, on: { preonEnabled: true } },
  preonEnabled: { value: true },
  preonMs: { value: 900, on: { preonEnabled: true } },
  shimmer: { value: 0.6 },
  style: { value: 'fire' },
  ignition: { value: 'center' },
  retraction: { value: 'center' },
  ignitionMs: { value: 900 },
  retractionMs: { value: 1900 },
  dualModeIgnition: { value: true, on: { ignitionUp: 'center' } },
  ignitionUp: { value: 'center', on: { dualModeIgnition: true } },
  ignitionDown: { value: 'center', on: { dualModeIgnition: true } },
  retractionUp: { value: 'center', on: { dualModeIgnition: true } },
  retractionDown: { value: 'center', on: { dualModeIgnition: true } },
  ignitionAngleThreshold: { value: 0.7, on: { dualModeIgnition: true, ignitionUp: 'center' } },
  blastPosition: { value: 0.2 },
  blastRadius: { value: 0.1, on: { blastPosition: 0.2 } },
  lockupPosition: { value: 0.2 },
  lockupRadius: { value: 0.4, on: { lockupPosition: 0.2 } },
  unstableKylo: { value: true },
  gradientStops: { value: [{ position: 0, color: GREEN }, { position: 1, color: RED }], on: { style: 'gradient' } },
  colorPositions: { value: [{ position: 0, color: GREEN, width: 0.5 }], on: { style: 'painted' } },
  imageData: { value: [0, 255, 0, 0, 0, 255], on: PICTURE },
  imageWidth: { value: 1, on: PICTURE },
  imageHeight: { value: 2, on: { ...PICTURE, imageWidth: 1, imageHeight: 1 } },
  scrollSpeed: { value: 90, on: PICTURE },
  scrollDirection: { value: 'right-to-left', on: PICTURE },
  scrollRepeatMode: { value: 'once', on: PICTURE },
  spatialDirection: { value: 'tip-to-hilt', on: WAVES },
  importedRawCode: { value: 'StyleNormalPtr<RED,WHITE,300,800>()' },
  layers: { value: [{ id: 'a', kind: 'color', color: GREEN, strength: 100, from: 0, to: 50, softness: 10 }] },
  reactions: { value: [{ id: 'a', when: 'swing', amount: 50, do: 'color', color: GREEN }] },
  phases: { value: [{ id: 'a', look: {} }, { id: 'b', look: { baseColor: RED } }] },
  phaseSwitch: { value: { by: 'clash' }, on: { phases: [{ id: 'a', look: {} }, { id: 'b', look: { baseColor: RED } }] } },
  effectLooks: { value: { clash: 'bell' } },
  effectLookSettings: { value: { clash: { length: 5000 } }, on: { effectLooks: { clash: 'bell' } } },
  forceColor: { value: GREEN, on: { effectLooks: { force: 'pull' } } },
  swingLookColor: { value: GREEN, on: { effectLooks: { swing: 'afterimage' } } },
  matchSound: { value: { ignition: true } },
  litPart: { value: 0.5 },
  ignitionEasing: { value: { type: 'preset', name: 'bounce' } },
  retractionEasing: { value: { type: 'preset', name: 'bounce' } },
  ignitionCurve: { value: [0.1, 0.9, 0.2, 1], on: { ignition: 'custom-curve' } },
  retractionCurve: { value: [0.1, 0.9, 0.2, 1], on: { retraction: 'custom-curve' } },
  ignitionSteps: { value: [{ id: 'a', kind: 'fade', start: 0, length: 100 }], on: { ignition: 'built' } },
  retractionSteps: { value: [{ id: 'a', kind: 'fade', start: 0, length: 100 }], on: { retraction: 'built' } },
};

/** Settings that travel outside the blade style, and how. */
const ELSEWHERE: Record<string, string> = {
  name: 'the name of the preset',
  propFileId: 'config.h, see propFiles.test.ts',
  gestureDefines: 'config.h, see propFiles.test.ts',
  ledCount: 'config.h through the saber (Hardware page), see below',
  stripType: 'the glow in the preview and the power estimate; the Hardware page says so',
  bladeType: 'goes with stripType',
  otherBlades: 'the styles of the other blades, see saberSetup.test.tsx',
  crystal: 'the style of the crystal chamber, see saberSetup.test.tsx',
};

const root = join(__dirname, '..');
/** The table behind the sliders of ParameterBank. */
const SLIDERS = readFileSync(join(root, 'lib/quickSliders.ts'), 'utf8');
const sources = ['components', 'hooks']
  .flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).map((file) => join(root, dir, file)))
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => readFileSync(file, 'utf8'))
  .filter((code) => code.includes('updateConfig('))
  .concat(SLIDERS);

/** Names of the settings the pages write: `updateConfig({ name })`, and `key: 'name'` in the tables behind `updateConfig({ [key] })`. */
const written = new Set<string>();
for (const code of sources) {
  const tables = code === SLIDERS || code.includes('updateConfig({ [');
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText().endsWith('updateConfig') && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) {
      for (const property of node.arguments[0].properties) {
        if (property.name && ts.isIdentifier(property.name)) written.add(property.name.text);
      }
    }
    if (tables && ts.isPropertyAssignment(node) && /^(key|\w+Key)$/.test(node.name.getText()) && ts.isStringLiteral(node.initializer)) {
      written.add(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('page.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
}
const base = (on?: Record<string, unknown>) => ({ ...DEFAULT_CONFIG, ...on }) as BladeConfig;

describe('no dead controls', () => {
  it('finds the settings the pages change', () => {
    expect(written.size).toBeGreaterThan(50);
    for (const key of ['ignitionMs', 'ignitionEasing', 'matchSound', 'noiseScale', 'imageData']) expect(written).toContain(key);
  });

  it('every one is accounted for', () => {
    const styleSettings = new Set(Object.values(STYLE_PARAMS).flatMap((params) => params.map((p) => p.key)));
    // The Advanced sliders have their own check, tuning-cases.mjs and refinements.test.ts.
    const sliders = /const PARAM_GROUPS[\s\S]*?\n\];/.exec(SLIDERS)![0];
    const unknown = [...written].filter(
      (key) => !(key in CASES) && !(key in ELSEWHERE) && !(key in PREVIEW_ONLY_SETTINGS) && !styleSettings.has(key) && !sliders.includes(`'${key}'`),
    );
    expect(unknown).toEqual([]);
  });

  it.each(Object.entries(CASES))('%s changes the code for the saber', (key, { value, on }) => {
    expect(changesBlade(base(on), { [key]: value })).toBe(true);
  });

  it('every slider of a style changes the code for the saber', () => {
    const dead = Object.entries(STYLE_PARAMS).flatMap(([style, params]) =>
      params
        .filter((p) => !changesBlade(base({ style }), { [p.key]: p.max === p.defaultValue ? p.min : p.max }))
        .map((p) => `${style}.${p.key}`),
    );
    expect(dead).toEqual([]);
  });

  // None at the moment. A new one needs a value here that shows.
  const OTHER: Record<string, unknown> = {};
  it.each(Object.keys(PREVIEW_ONLY_SETTINGS))('%s still changes nothing, and the export says so', (key) => {
    const change = { [key]: OTHER[key] ?? 20 };
    // If this fails, the setting works now: take it off the list, and its label off the page.
    expect(changesBlade(base(), change)).toBe(false);
    const design = { ...base(), ...change } as BladeConfig;
    expect(customizedKnobs(design)).toContain('previewOnly');
    const said = getDeliverability(design, 'proffie').knobs.find((k) => k.knob === 'previewOnly')!;
    expect(said).toMatchObject({ capability: 'dropped-silently', reason: expect.stringContaining(PREVIEW_ONLY_SETTINGS[key].label) });
  });
});

describe('the number of LEDs', () => {
  it('reaches config.h once it is set for the saber', () => {
    const store = useSaberProfileStore.getState();
    const saber = store.assignChassis('89sabers-v3.9', 'Mine');
    const file = () => buildSettingsFile([{ presetName: 'A', fontName: 'a', config: DEFAULT_CONFIG }])!;
    expect(file()).toContain('WS281XBladePtr<128,');
    store.updateProfile(saber.id, { bladeLeds: 97 });
    expect(file()).toContain('WS281XBladePtr<97,');
    // The second blade of this saber is something else and keeps its own.
    expect(file()).toContain('WS281XBladePtr<30,');
    expect(file()).toMatch(/maxLedsPerStrip = 97;/);
    store.updateProfile(saber.id, { bladeLeds: undefined });
    expect(file()).toContain('WS281XBladePtr<128,');
  });
});
