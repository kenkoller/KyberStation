import { beforeEach, describe, expect, it } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { styleName } from '@/lib/designNames';
import { onScreen } from '@/lib/ledColor';
import { ALL_STYLES, changeALittle, IGNITIONS, keepParts, PARTS, randomDesign, randomDesigns, randomRouting, RETRACTIONS, ROUTING_RECIPES, slightlyDifferent, surpriseMe, THEMES, type Part, type ThemeId } from '@/lib/surprise';
import { IGNITION_STYLES } from '@/lib/transitionCatalogs';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const themes = Object.keys(THEMES) as ThemeId[];
const many = (theme: ThemeId = 'random', count = 60) => Array.from({ length: count }, () => randomDesign(theme));
const brightest = ({ r, g, b }: { r: number; g: number; b: number }) => Math.max(r, g, b);
const open: BladeConfig = {
  ...DEFAULT_CONFIG,
  baseColor: { r: 1, g: 2, b: 3 }, clashColor: { r: 4, g: 5, b: 6 }, lockupColor: { r: 7, g: 8, b: 9 }, blastColor: { r: 10, g: 11, b: 12 },
  style: 'stable', shimmer: 0.42, ignition: 'spark', retraction: 'center', ignitionMs: 321, retractionMs: 654, clashDecay: 222, ledCount: 117, stripType: 'quad-neo',
};

describe('what a random blade is made of', () => {
  it('has a name for every style, and every theme uses styles there are', () => {
    for (const id of ALL_STYLES) expect(styleName(id), id).not.toBe(id);
    for (const id of themes) for (const style of THEMES[id].styles) expect(ALL_STYLES).toContain(style);
  });

  it('only uses ignitions and retractions the saber plays as shown, and none the user has to make', () => {
    for (const { id, onSaber } of [...IGNITIONS, ...RETRACTIONS]) {
      expect(onSaber, id).toBeUndefined();
      expect(['custom-curve', 'built']).not.toContain(id);
    }
    expect(IGNITIONS.length).toBeGreaterThan(30);
    expect(IGNITION_STYLES.length).toBeGreaterThan(IGNITIONS.length);
  });

  it('only routes what follows one thing directly', () => {
    expect(ROUTING_RECIPES.length).toBeGreaterThan(5);
    for (let i = 0; i < 20; i++) {
      const bindings = randomRouting();
      expect(bindings.length).toBeGreaterThan(0);
      expect(bindings.every((b) => b.source !== null)).toBe(true);
      expect(new Set(bindings.map((b) => b.id)).size).toBe(bindings.length);
    }
  });
});

describe('a random blade', () => {
  it('is bright enough to see, in the colors of its theme', () => {
    for (const id of themes) for (const { baseColor } of many(id, 20)) expect(brightest(baseColor)).toBeGreaterThanOrEqual(128);
    // Sith blades look red or orange: red leads on screen, and blue never does.
    for (const { baseColor } of many('sith')) {
      const { r, g, b } = onScreen(baseColor);
      expect(r).toBeGreaterThan(g);
      expect(r).toBeGreaterThan(b);
    }
  });

  it('has a name of its own, and times its ignition can be seen in', () => {
    for (const id of themes) expect(new Set(randomDesigns(8, id).map((d) => d.name)).size).toBe(8);
    const made = many();
    for (const d of made) {
      const good = IGNITIONS.find((s) => s.id === d.ignition)?.goodMs;
      expect(d.ignitionMs).toBe(good ?? Math.min(800, Math.max(200, d.ignitionMs)));
    }
  });

  it('exports as code whatever comes up', () => {
    for (const d of many('random', 80)) {
      const code = generateStyleCode(d);
      expect(code.length).toBeGreaterThan(20);
      expect(code).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('keeping parts', () => {
  const FIELDS: Record<Part, (keyof BladeConfig)[]> = {
    colors: ['baseColor', 'clashColor', 'lockupColor', 'blastColor'],
    style: ['style', 'shimmer'],
    effects: ['clashColor', 'lockupColor', 'blastColor', 'clashDecay'],
    timing: ['ignition', 'retraction', 'ignitionMs', 'retractionMs'],
    modulation: [],
  };
  it.each(PARTS.map((p) => p.id))('%s stay as they are', (part) => {
    const next = keepParts(randomDesign('sith'), open, new Set([part]));
    for (const key of FIELDS[part]) expect(next[key]).toEqual(open[key]);
  });

  it('the number of LEDs and the strip always stay', () => {
    expect(keepParts(randomDesign(), open, new Set())).toMatchObject({ ledCount: 117, stripType: 'quad-neo' });
  });
});

describe('in the editor', () => {
  beforeEach(() => useBladeStore.setState({ config: open }));
  const config = () => useBladeStore.getState().config;

  it('Surprise Me puts a new blade there, on the same saber', () => {
    surpriseMe('jedi');
    expect(config().ledCount).toBe(117);
    expect(config().name).not.toBe(open.name);
    expect(THEMES.jedi.styles).toContain(config().style);
  });

  it('a small change keeps the name and most of the blade', () => {
    changeALittle();
    expect(config().name).toBe(open.name);
    const changed = Object.keys(config()).filter((k) => JSON.stringify(config()[k]) !== JSON.stringify(open[k]));
    expect(changed.length).toBeLessThanOrEqual(4);
    for (let i = 0; i < 30; i++) expect(slightlyDifferent(open).ignition).toBe('spark');
  });
});
