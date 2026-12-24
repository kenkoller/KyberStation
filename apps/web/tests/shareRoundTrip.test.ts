// @vitest-environment jsdom
//
// Nothing of a design may get lost on its way to someone else, or to another
// visit. A field added to BladeConfig is checked here once it is in `EVERYTHING`.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as codegen from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { WORKING_DESIGN_KEY, readWorkingDesign } from '@/hooks/useDesignAutosave';
import { deserializeConfig, parseCollection, serializeCollection, serializeConfig } from '@/lib/bladeConfigIO';
import { shareLink, ShareLinkTooLongError } from '@/lib/shareLink';
import { decodeGlyphToConfig } from '@/lib/sharePack/kyberGlyph';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

type MakeDesign = (c: typeof codegen, styles: string[], base: BladeConfig, seed: number) => Partial<BladeConfig>;
let designs: BladeConfig[] = [];

const { name: _name, ledCount: _leds, ...LOOK } = DEFAULT_CONFIG;

/** Fields the random designs don't use. */
const EVERYTHING: Partial<BladeConfig> = {
  name: 'Everything ⚛',
  litPart: 0.6,
  crystal: { look: 'heartbeat', color: { r: 1, g: 2, b: 3 }, always: true },
  otherBlades: {
    color: { r: 9, g: 8, b: 7 },
    delayMs: 250,
    own: [{ look: { ...LOOK, style: 'fire', ignitionMs: 900, layers: [{ id: 'l', kind: 'color', color: { r: 1, g: 1, b: 255 }, from: 0, to: 30 }] as unknown[] }, start: { afterMain: true } }, null],
  },
  stripType: 'dual-neo',
  propFileId: 'sa22c',
  gestureDefines: ['FETT263_TWIST_ON'],
};

beforeAll(async () => {
  const script = pathToFileURL(resolve(__dirname, '../../../scripts/mixed-cases.mjs')).href;
  const { mixedDesign } = (await import(/* @vite-ignore */ script)) as { mixedDesign: MakeDesign };
  designs = Array.from({ length: 30 }, (_, seed) => {
    const random = mixedDesign(codegen, ['stable', 'fire', 'aurora', 'unstable'], DEFAULT_CONFIG, seed + 1);
    // The random numbers include -0, which no slider gives.
    return JSON.parse(JSON.stringify({ ...DEFAULT_CONFIG, ...random, ...EVERYTHING })) as BladeConfig;
  });
  designs.push({ ...DEFAULT_CONFIG, ...EVERYTHING, importedRawCode: 'StylePtr<Blue>()', importedSource: 'KyberStation', importedAt: 5 });
});

/** Same settings, and so the same blade. */
function same(design: BladeConfig, back: BladeConfig) {
  expect(back).toEqual(design);
  const code = (c: BladeConfig) => [0, 1, 2].map((blade) => codegen.bladeStyleCode(c, blade > 0 ? 'side' : 'main', 40, { comments: false }, blade));
  expect(code(back)).toEqual(code(design));
}

describe('a whole design comes back', () => {
  it('uses the parts that are easy to forget', () => {
    const uses = (key: keyof BladeConfig) => designs.some((d) => (Array.isArray(d[key]) ? (d[key] as unknown[]).length > 0 : d[key]));
    for (const key of ['layers', 'reactions', 'modulation', 'phases', 'ignitionSteps', 'effectLooks', 'matchSound', 'litPart', 'crystal', 'otherBlades'] as const) {
      expect(uses(key), key).toBe(true);
    }
  });

  it('from a link', async () => {
    for (const design of designs) {
      const link = new URL(await shareLink(design));
      expect(link.pathname).toBe('/editor');
      same(design, decodeGlyphToConfig(link.searchParams.get('s')!));
    }
  });

  it('from a file', () => {
    for (const design of designs) same(design, deserializeConfig(serializeConfig(design)));
  });

  it('from a file with all blades', () => {
    const presets = designs.map((config, i) => ({ id: `${i}`, name: `Blade ${i}`, tags: [], config, createdAt: 1, updatedAt: 1 }));
    const { presets: back, skipped } = parseCollection(serializeCollection(presets));
    expect(skipped).toBe(0);
    back.forEach((p, i) => same(designs[i], p.config));
  });

  it('on the next visit', () => {
    for (const design of designs) {
      localStorage.setItem(WORKING_DESIGN_KEY, JSON.stringify(design));
      same(design, readWorkingDesign()!);
    }
  });
});

it('a link too long for a web server is refused, not cut short', async () => {
  let seed = 1;
  const noise = Array.from({ length: 9000 }, () => String.fromCharCode(33 + ((seed = (seed * 48271) % 2147483647) % 90))).join('');
  await expect(shareLink({ ...DEFAULT_CONFIG, importedRawCode: noise })).rejects.toBeInstanceOf(ShareLinkTooLongError);
});
