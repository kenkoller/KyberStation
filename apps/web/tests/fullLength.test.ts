// Every design uses the whole blade, however long it is: from a shoto to a
// 40 inch blade, the light goes from the first LED to the last. The preview runs
// the code for the saber, so this holds for the saber too. New presets, styles,
// ignitions, retractions and effect looks are covered as soon as they exist.

import { afterAll, describe, expect, it } from 'vitest';
import { ALL_PRESETS } from '@kyberstation/presets';
import { EFFECT_LOOKS, generateStyleCode } from '@kyberstation/codegen';
import { BladeEngine, type BladeConfig, type EffectType } from '@kyberstation/engine';
import { IGNITION_REGISTRY, RETRACTION_REGISTRY } from '../../../packages/engine/src/ignition/index';
import { STYLE_REGISTRY } from '../../../packages/engine/src/styles/index';
import { installSeededRandom, singleBladeTopology } from './presetRenderHarness';
import { takePhoto, writesInTheAir } from '@/lib/air/photo';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const LENGTHS = [60, 70, 88, 115, 128, 144, 147];
const VISIBLE = 16;

const random = installSeededRandom();
afterAll(() => random.restore());

const design = (extra: Partial<BladeConfig>): BladeConfig => ({ ...DEFAULT_CONFIG, shimmer: 0, ...extra }) as BladeConfig;

/** Dark in places on purpose. Its light must still span the same part of every blade. */
const DARK_BY_DESIGN: Readonly<Record<string, string>> = {
  darksaber: 'only its ends are white',
  livingDarksaber: 'the same until it is swung',
  ghost: 'a few glints on a dark blade',
  lightPainter: 'draws where the blade has been',
  moire: 'dark where its two grids meet',
};
const DARK_PRESETS: Readonly<Record<string, string>> = {
  'coded-glow-stick': 'dark until it is cracked with a clash',
  'coded-pursuit': 'two lights with a gap between them',
  'coded-eclipse': 'a dark spot in the middle',
  'coded-snake': 'gaps between its body and its food',
  'original-spirit-level': 'marks on both sides of the bubble',
};

function light(config: BladeConfig, leds: number) {
  const engine = new BladeEngine(singleBladeTopology(leds));
  const of = { ...config, ledCount: leds };
  engine.setPreviewTemplate(generateStyleCode(of, { comments: false, preview: true }));
  random.rng.seed(7);
  engine.ignite(of);
  const step = (ms: number) => engine.update(ms, of);
  const seen = (into: Uint8Array) => {
    const px = engine.getPixels();
    for (let n = 0; n < leds; n++) if (Math.max(px[3 * n]!, px[3 * n + 1]!, px[3 * n + 2]!) >= VISIBLE) into[n] = 1;
    return into.includes(0);
  };
  return { engine, step, seen };
}

/** The LEDs that stay dark over a few seconds. Flames climb by one step a frame, so they get real frames. */
function darkLeds(config: BladeConfig, leds: number): number[] {
  const { engine, step, seen } = light(config, leds);
  for (let t = 0; engine.state !== 'on' && t < 12000; t += 40) step(40);
  const lit = new Uint8Array(leds);
  for (let i = 0; i < 10 && seen(lit); i++) step(160);
  for (let i = 0; i < 300 && seen(lit); i++) step(20);
  return [...lit].flatMap((on, i) => (on ? [] : [i]));
}

/** Dark while it is held still. A swing must light the same part of every blade. */
function wrongInTheAir(name: string, config: BladeConfig): string[] {
  const spans = LENGTHS.map((leds) => takePhoto({ ...config, ledCount: leds })?.lit);
  const apart = (of: 'low' | 'high') => Math.max(...spans.map((s) => s?.[of] ?? 9)) - Math.min(...spans.map((s) => s?.[of] ?? 0));
  return [
    ...LENGTHS.filter((leds) => darkLeds(config, leds).length < leds).map((leds) => `${name}, ${leds} LEDs: lit while it is held still`),
    ...(apart('low') > 0.05 || apart('high') > 0.05 ? [`${name}: ${spans.map((s) => `${s?.low.toFixed(2)}/${s?.high.toFixed(2)}`).join(' ')}`] : []),
  ];
}

function darkPlaces(name: string, config: BladeConfig, byDesign: string | undefined): string[] {
  if (writesInTheAir(config)) return wrongInTheAir(name, config);
  const dark = LENGTHS.map((leds) => darkLeds(config, leds));
  if (!byDesign) return dark.flatMap((d, i) => (d.length ? [`${name}, ${LENGTHS[i]} LEDs: ${d.length} dark, from ${d[0]} to ${d.at(-1)}`] : []));
  const spans = dark.map((d, i) => {
    const lit = Array.from({ length: LENGTHS[i]! }, (_, n) => n).filter((n) => !d.includes(n));
    // How much is dark, and where the light begins and ends. A ghost has as many glints
    // on every blade, so a long one stays a little darker in the same time.
    return [(d.length / LENGTHS[i]!) * 0.4, (lit[0] ?? 0) / LENGTHS[i]!, (lit.at(-1) ?? 0) / LENGTHS[i]!];
  });
  const apart = [0, 1, 2].some((k) => Math.max(...spans.map((s) => s[k]!)) - Math.min(...spans.map((s) => s[k]!)) > 0.1);
  return apart ? [`${name}: ${spans.map((s) => s.map((x) => x.toFixed(2)).join('/')).join(' ')}`] : [];
}

describe('the whole blade is used at every length', () => {
  it('by every style', () => {
    expect(Object.keys(STYLE_REGISTRY).flatMap((style) => darkPlaces(style, design({ style }), DARK_BY_DESIGN[style]))).toEqual([]);
  });

  it('by every preset', () => {
    expect(ALL_PRESETS.flatMap(({ id, config }) =>
      darkPlaces(id, config as BladeConfig, DARK_PRESETS[id] ?? (config.importedRawCode ? undefined : DARK_BY_DESIGN[config.style])))).toEqual([]);
  });

  it('by every ignition, at the end of its time, and every retraction leaves it dark', () => {
    const wrong: string[] = [];
    const turning: Array<Partial<BladeConfig>> = [
      ...Object.keys(IGNITION_REGISTRY).map((ignition) => ({ ignition })),
      ...Object.keys(RETRACTION_REGISTRY).map((retraction) => ({ retraction })),
      { ignition: 'wipe', wipeSoftness: 20 },
    ];
    for (const extra of turning) {
      for (const leds of LENGTHS) {
        const { engine, step, seen } = light(design({ ...extra, ignitionMs: 600, retractionMs: 600 }), leds);
        for (let t = 0; t < 700; t += 20) step(20);
        const lit = new Uint8Array(leds);
        if (seen(lit)) wrong.push(`${JSON.stringify(extra)}, ${leds} LEDs: ${lit.filter((on) => !on).length} dark after igniting`);
        engine.retract();
        for (let t = 0; t < 900; t += 20) step(20);
        seen(lit.fill(0));
        if (lit.includes(1)) wrong.push(`${JSON.stringify(extra)}, ${leds} LEDs: still lit after retracting`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('by every effect: it covers the same part of a short and a long blade', () => {
    const wrong: string[] = [];
    for (const [effect, looks] of Object.entries(EFFECT_LOOKS)) {
      for (const look of looks) {
        const covers = LENGTHS.map((leds) => {
          const config = design({ effectLooks: { [effect]: look.id }, forceColor: { r: 0, g: 255, b: 0 }, swingLookColor: { r: 255, g: 0, b: 0 } });
          const [plain, hit] = [light(config, leds), light(config, leds)];
          const both = (frame: number) => [plain, hit].forEach((x) => { random.rng.seed(frame); x.step(20); });
          for (let i = 0; i < 30; i++) both(i);
          if (effect === 'swing') hit.engine.motion.targetSwing = 1;
          else hit.engine.triggerEffect(effect as EffectType, { position: 0.5 });
          const changed = new Uint8Array(leds);
          for (let i = 30; i < 90; i++) {
            both(i);
            const [a, b] = [plain.engine.getPixels(), hit.engine.getPixels()];
            for (let n = 0; n < 3 * leds; n++) if (Math.abs(a[n]! - b[n]!) > VISIBLE) changed[Math.floor(n / 3)] = 1;
          }
          return changed.filter(Boolean).length / leds;
        });
        if (Math.max(...covers) - Math.min(...covers) > 0.1) wrong.push(`${effect} ${look.id}: ${covers.map((c) => c.toFixed(2)).join(' ')}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('a design that uses half of the blade', () => {
  const HALF = 0.5;
  /** Dark until a blast, and then it takes a swing. */
  const PAINTS = 'inTheAir';
  const everything: Array<[string, Partial<BladeConfig>, EffectType?]> = [
    ...Object.keys(STYLE_REGISTRY).map((style): [string, Partial<BladeConfig>, EffectType] => (style === PAINTS
      ? [`style ${style}`, { style, air: { show: 'words', text: 'HI', from: 0, to: 100 } }, 'blast']
      : [`style ${style}`, { style }, 'clash'])),
    ...Object.keys(IGNITION_REGISTRY).map((ignition): [string, Partial<BladeConfig>] => [`ignition ${ignition}`, { ignition }]),
    ...Object.keys(RETRACTION_REGISTRY).map((retraction): [string, Partial<BladeConfig>] => [`retraction ${retraction}`, { retraction }]),
    ...Object.entries(EFFECT_LOOKS).filter(([effect]) => effect !== 'swing').flatMap(([effect, looks]) =>
      looks.map((look): [string, Partial<BladeConfig>, EffectType] => [`${effect} ${look.id}`, { effectLooks: { [effect]: look.id } }, effect as EffectType])),
    ['a layer up to the tip', { layers: [{ id: 'a', kind: 'color', color: { r: 255, g: 0, b: 0 }, strength: 100, from: 50, to: 100, softness: 0 }] }],
    ['own code', { importedRawCode: 'StylePtr<Layers<Gradient<Red,Blue>,InOutTrL<TrWipe<300>,TrWipeIn<600>>>>()' }],
  ];

  for (const [how, coded] of [['the saber’s code', true], ['the drawn preview', false]] as const) {
    it(`stays inside it and fills it: ${how}`, () => {
      const wrong: string[] = [];
      for (const [name, extra, effect] of everything) {
        if (!coded && extra.importedRawCode) continue;
        for (const leds of [60, 144]) {
          const config = design({ ...extra, ledCount: leds, litPart: HALF, ignitionMs: 300, retractionMs: 300 });
          const engine = new BladeEngine(singleBladeTopology(leds));
          engine.setRenderMode(coded ? 'template-eval' : 'proffie');
          engine.setPreviewTemplate(coded ? generateStyleCode(config, { comments: false, preview: true }) : null);
          random.rng.seed(7);
          let [outside, furthest] = [0, 0];
          const play = (frames: number) => {
            for (let i = 0; i < frames; i++) {
              engine.update(20, config);
              const px = engine.getPixels();
              for (let n = 0; n < leds; n++) {
                if (px[3 * n]! + px[3 * n + 1]! + px[3 * n + 2]! === 0) continue;
                furthest = Math.max(furthest, n);
                if (n >= leds * HALF) outside++;
              }
            }
          };
          engine.ignite(config);
          play(30);
          if (effect) engine.triggerEffect(effect, { position: 0.9 });
          if (config.style === PAINTS) engine.motion.targetSwing = 1;
          play(config.style === PAINTS ? 60 : 15);
          engine.retract();
          play(20);
          if (outside > 0) wrong.push(`${name}, ${leds} LEDs: light up to LED ${furthest}`);
          else if (furthest < leds * HALF - 2) wrong.push(`${name}, ${leds} LEDs: ends at LED ${furthest}`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }
});
