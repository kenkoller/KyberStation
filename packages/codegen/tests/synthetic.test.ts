// ─── Synthetic corpus gate ───
//
// Runs every preset in `@kyberstation/presets` through the codegen pipeline.
// Per preset it checks that:
//
//   1. the emitted code parses back without errors
//   2. colour fields survive Config → AST → Code → AST → Config, or — for
//      styles whose output can't carry baseColor back — that the loss is
//      still the known, documented one (BASE_COLOR_NOT_RECOVERABLE)
//   3. ignition / retraction ms survive within ±MS_TOLERANCE
//   4. style / ignition / retraction IDs come back as themselves, or as the
//      documented canonical sibling when two IDs share one emission shape
//   5. the validator reports no errors and no warnings, for the AST and for
//      the generated code (generateStyleCode with and without comments)
//   6. generateStyleCode() output matches the committed golden fixture
//      byte for byte (see "Golden fixtures" below)
//
// Every style / ignition / retraction ID a preset uses must be classified in
// the tables below. An unclassified ID fails the test instead of being
// skipped, and a table entry no preset uses fails the "no stale entries"
// check, so the tables track the corpus.
//
// Also covered: lockup-position permutations, and buildConfigFile over a
// representative multi-preset set.
//
// ─── Golden fixtures ───
//
// tests/fixtures/synthetic/<preset-id>.cpp holds the exact
// generateStyleCode() output for each preset — the single-style code the
// editor shows, modulation comment block included. <preset-id>.json holds
// the preset config that produced it. Both are compared exactly, so any
// change to generated code, and any preset edit, fails here until the
// fixtures are regenerated:
//
//   KYBERSTATION_WRITE_FIXTURES=1 pnpm --filter @kyberstation/codegen test
//
// Write mode rewrites every pair and deletes fixtures whose preset is gone.
// Review the fixture diff before committing it: that diff IS the change to
// the ProffieOS code users get.

import { describe, it, expect } from 'vitest';
import { ALL_PRESETS } from '@kyberstation/presets';
import type { Preset } from '@kyberstation/presets';
import {
  buildConfigFile,
  describeRoutes,
  generateStyleCode,
  validateAST,
  validateStyleCode,
  withoutAirBlock,
  waitsInTheDark,
} from '../src/index.js';
import type { BladeConfig, ConfigOptions, PresetEntry } from '../src/index.js';
import { roundTrip } from './helpers/roundTrip.js';
import {
  writeFileSync,
  mkdirSync,
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const thisDir = dirname(fileURLToPath(import.meta.url));
const FIXTURE_DIR = join(thisDir, 'fixtures', 'synthetic');
const FIXTURE_README = 'README.md';

const SHOULD_WRITE = process.env.KYBERSTATION_WRITE_FIXTURES === '1';
const REGENERATE_HINT =
  'if the change is intentional, regenerate with `KYBERSTATION_WRITE_FIXTURES=1 pnpm --filter @kyberstation/codegen test` and review the fixture diff';

/** Fixture file stem for a preset (kept identical to the original writer). */
function fixtureName(presetId: string): string {
  return presetId.replace(/[^a-z0-9-]/gi, '_');
}

// ms fields need a ±5ms tolerance because stutter/glitch split ms into
// thirds/quarters and the simple inverse (first-part * 3) doesn't always
// recover the exact original. The glitch split specifically covers only
// 7/8 of the requested ms by design.
const MS_TOLERANCE = 5;

// ─── Colour fields ───

/** Required colours; they round-trip for every style. */
const EFFECT_COLOUR_FIELDS = ['blastColor', 'clashColor', 'lockupColor'] as const;

/**
 * Optional colours. Asserted only when the preset sets them — defaults don't
 * round-trip because the reconstructor can't tell "unset" from "set to the
 * default".
 */
const OPTIONAL_COLOUR_FIELDS = ['dragColor', 'lightningColor', 'meltColor'] as const;

/**
 * Styles whose emitted code doesn't let the reconstructor recover
 * `baseColor`, with the reason. Every other style must round-trip it.
 *
 * - "not emitted": baseColor never appears in the code (the style prints a
 *   fixed palette, or only derived shades of the colour).
 * - "not first": baseColor is in the code, but the first colour the
 *   reconstructor meets in the base layer is a derived one.
 *
 * Asserted as a ratchet: if one of these starts round-tripping, the test
 * fails and asks for the entry to be removed.
 */
const BASE_COLOR_NOT_RECOVERABLE: Readonly<Record<string, string>> = {
  aurora: 'not emitted: only blends of it with the aurora hues',
  prism: 'not emitted: fixed hue wheel',
  candle: 'not emitted: fixed flame palette',
  gravity: 'not first: base dimmed to 8% is read first',
  ember: "not emitted: only a darkened (~1/6) copy, as StyleFire's first colour",
  dataStream: 'not first: base dimmed to 15% is read first',
  tidal: 'not emitted: only mixed into the deep-water color',
  nebula: 'not emitted: only mixed into the gas colors',
  neutron: 'not first: base dimmed to 4% is read first',
  torrent: 'not first: the first Stripes colour is a darkened copy of base',
  hourglass: 'not first: the empty glass is read first',
  highStriker: 'not emitted: only darkened copies',
  kineticBattery: 'not first: base dimmed to 9% is read first',
  zen: 'not first: base dimmed to 12% is read first',
  comet: 'not first: the night sky is read first',
  livingDarksaber: 'not first: the black core is read first',
  dragonsBreath: 'not first: the embers, 10% of base, are read first',
  ghost: 'not first: base dimmed to 4.5% is read first',
  echo: 'not first: base dimmed to 60% is read first',
  storm: 'not emitted: only darkened copies, as clouds',
};

// ─── IDs ───

interface Reconstruction {
  /** ID the reconstructor returns; `undefined` = it returns none. */
  as: string | undefined;
  why: string;
}

/** Style IDs that come back unchanged. */
const STYLES_THAT_ROUND_TRIP: ReadonlySet<string> = new Set([
  'stable',
  'unstable',
  'fire',
  'ember',
  'plasma',
  'pulse',
  'gradient',
  'photon',
  'crystalShatter',
  'rotoscope',
  'cinder',
  'aurora',
  'prism',
  'darksaber',
  'vortex',
  'inTheAir',
]);

/**
 * Style IDs that come back as a sibling: their emitted core template matches
 * another style's detection heuristic (`detectStyle` in
 * parser/ConfigReconstructor.ts).
 */
const STYLE_RECONSTRUCTED_AS: Readonly<Record<string, Reconstruction>> = {
  shatter: { as: 'photon', why: 'Stripes core with non-photon timing; the Stripes fallback is photon' },
  dataStream: { as: 'stable', why: 'Layers<Rgb<…>, spots…> core' },
  cascade: { as: 'photon', why: 'Stripes core with non-photon timing; the Stripes fallback is photon' },
  helix: { as: 'photon', why: 'Stripes core with non-photon timing; the Stripes fallback is photon' },
  automata: { as: 'custom', why: 'Mix<RandomBlinkF<…>, …> core matches no heuristic' },
  nebula: { as: 'photon', why: 'Stripes core with non-photon timing; the Stripes fallback is photon' },
  candle: { as: 'custom', why: 'Mix<SlowNoise<…>, …> core matches no heuristic' },
  mirage: { as: 'stable', why: 'BrownNoiseFlicker core detects as stable' },
  tidal: { as: 'stable', why: 'Layers<Rgb<…>, spots…> core' },
  torrent: { as: 'rotoscope', why: 'Mix<SwingSpeed<400>, …> core, same as rotoscope' },
  gravity: { as: 'stable', why: 'Layers<Rgb<…>, spot> core' },
  moire: { as: 'photon', why: 'Stripes core with non-photon timing; the Stripes fallback is photon' },
  neutron: { as: 'stable', why: 'Layers<Rgb<…>, spots…> core' },
  duality: { as: 'custom', why: 'Mix<InvertF<BladeAngle…>, …> core' },
  battleScars: { as: 'stable', why: 'Layers<AudioFlicker<…>, …> core' },
  meltdown: { as: 'stable', why: 'Layers<AudioFlicker<…>, …> core' },
  hourglass: { as: 'stable', why: 'Layers<Rgb<…>, …> core' },
  kineticBattery: { as: 'stable', why: 'Layers<Rgb<…>, …> core' },
  comet: { as: 'stable', why: 'Layers<Rgb<…>, …> core' },
  livingDarksaber: { as: 'stable', why: 'Layers<Rgb<…>, …> core' },
  dragonsBreath: { as: 'stable', why: 'Layers<BrownNoiseFlicker<…>, …> core' },
  highStriker: { as: 'photon', why: 'Layers<Stripes<…>, …> core; the Stripes fallback is photon' },
  zen: { as: 'custom', why: 'Mix<ChangeSlowly<…>, …> core matches no heuristic' },
  ghost: { as: 'custom', why: 'Layers<Mix<…>, …> core matches no heuristic' },
  frequency: { as: 'custom', why: 'StripesX core matches no heuristic' },
  lightPainter: { as: 'custom', why: 'StripesX core matches no heuristic' },
  twoSpells: { as: 'stable', why: 'Layers<AudioFlicker<…>, …> core' },
  fuelGauge: { as: 'stable', why: 'Layers<AudioFlicker<…>, …> core' },
  echo: { as: 'stable', why: 'Layers<AudioFlicker<…>, …> core' },
  combo: { as: 'stable', why: 'AudioFlicker colors detect as stable' },
  storm: { as: 'photon', why: 'Layers<Stripes<…>, …> core; the Stripes fallback is photon' },
};

/** Ignition IDs that come back unchanged. */
const IGNITIONS_THAT_ROUND_TRIP: ReadonlySet<string> = new Set([
  'standard',
  'spark',
  'center',
  'stutter',
  'glitch',
  'flash-fill',
  'swing',
  'pulse-wave',
  'crackle',
  'hyperspace',
  'gravity',
  'fulcrum',
  'whip-crack',
  'spring',
  'sparks-first',
  'ping-pong',
  'collision',
  'fuse',
  'count-in',
  'misfire',
  'overpressure',
  'slingshot',
  'light-printer',
  'red-hot',
  'thunderclap',
]);

/**
 * Ignition IDs whose emission is shared with (or falls back to) another ID.
 * See the `preferForInverse: false` entries in transitionMap.ts.
 */
const IGNITION_RECONSTRUCTED_AS: Readonly<Record<string, Reconstruction>> = {
  scroll: { as: 'standard', why: 'both emit TrWipe<ms>; ScrollIgnition draws exactly like standard' },
  wipe: { as: 'standard', why: 'both emit TrWipe<ms>' },
  stab: { as: 'center', why: 'both emit TrCenterWipe<ms>' },
  fracture: { as: 'standard', why: 'low-confidence fallback emits TrWipe<ms>, the standard ignition shape' },
  summon: { as: 'standard', why: 'low-confidence fallback emits TrWipe<ms>, the standard ignition shape' },
  seismic: { as: 'standard', why: 'low-confidence fallback emits TrWipe<ms>, the standard ignition shape' },
  'drip-up': { as: undefined, why: 'low-confidence fallback emits TrFade<ms>; no ignition maps back from TrFade' },
};

/** Retraction IDs that come back unchanged. */
const RETRACTIONS_THAT_ROUND_TRIP: ReadonlySet<string> = new Set([
  'standard',
  'fadeout',
  'center',
  'flickerOut',
  'spaghettify',
  'drain',
  'last-gasp',
  'smoulder',
  'tape-measure',
  'tube-tv',
  'brownout',
  'flick-off',
  'sever',
  'squeeze',
  'afterglow',
  'slosh',
]);

/** Retraction IDs whose emission is shared with (or falls back to) another ID. */
const RETRACTION_RECONSTRUCTED_AS: Readonly<Record<string, Reconstruction>> = {
  scroll: { as: 'standard', why: 'both emit TrWipeIn<ms>; ScrollIgnition retracts exactly like standard' },
  implode: { as: 'center', why: 'both emit TrCenterWipeIn<ms>' },
  shatter: { as: 'fadeout', why: 'both emit TrFade<ms>' },
  dissolve: { as: 'fadeout', why: 'low-confidence fallback emits TrFade<ms>' },
  unravel: { as: 'fadeout', why: 'low-confidence fallback emits TrFade<ms>' },
  evaporate: { as: 'fadeout', why: 'low-confidence fallback emits TrFade<ms>' },
};

const ID_TABLES = {
  style: { roundTrips: STYLES_THAT_ROUND_TRIP, aliases: STYLE_RECONSTRUCTED_AS },
  ignition: { roundTrips: IGNITIONS_THAT_ROUND_TRIP, aliases: IGNITION_RECONSTRUCTED_AS },
  retraction: { roundTrips: RETRACTIONS_THAT_ROUND_TRIP, aliases: RETRACTION_RECONSTRUCTED_AS },
} as const;

type IdField = keyof typeof ID_TABLES;

function expectedReconstruction(field: IdField, id: string): Reconstruction {
  const { roundTrips, aliases } = ID_TABLES[field];
  if (roundTrips.has(id)) return { as: id, why: 'round-trips unchanged' };
  const alias = aliases[id];
  if (alias) return alias;
  throw new Error(
    `Unclassified ${field} "${id}": add it to the ${field} round-trip set or alias table in tests/synthetic.test.ts`,
  );
}

/**
 * An ignition or retraction made of steps has no name in the code, and comes
 * back as whatever its first transition looks like. The design comment
 * restores it.
 */
const BUILT = 'built';

/** The color a chosen effect look draws with. It isn't where the plain effect has it, so it doesn't come back. */
const LOOK_DRAWS: Readonly<Record<string, string>> = {
  blastColor: 'blast', clashColor: 'clash', lockupColor: 'lockup', dragColor: 'drag', lightningColor: 'lightning', meltColor: 'melt',
};
const drawnByLook = (config: BladeConfig, field: string) => Boolean(config.effectLooks?.[LOOK_DRAWS[field]!]);

/** The user's own gradient stops replace baseColor / gradientEnd in the code. */
function hasGradientStops(config: BladeConfig): boolean {
  return config.style === 'gradient' && Array.isArray(config.gradientStops);
}

/** Four stops that go there and back (a, b, c, b) look like the aurora's bands. */
function scrollsLikeAurora(config: BladeConfig): boolean {
  const stops = (config.gradientStops ?? []) as Array<{ color: unknown }>;
  return stops.length === 4 && JSON.stringify(stops[1]!.color) === JSON.stringify(stops[3]!.color);
}

/** Words in a rainbow or in another style's light, and pictures with colors of their own, don't use baseColor. */
function airWithItsOwnColors(config: BladeConfig): boolean {
  if (config.style !== 'inTheAir') return false;
  const { show, fill, picture } = config.air as { show: string; fill?: string; picture?: { colors: unknown[] } };
  return show === 'picture' ? picture!.colors.length > 0 : fill === 'rainbow' || fill === 'style';
}

/** …so baseColor only comes back where the first stop happens to equal it. */
function firstStopIsBase(config: BladeConfig): boolean {
  const [first] = config.gradientStops as Array<{ color: unknown }>;
  return JSON.stringify(first?.color) === JSON.stringify(config.baseColor);
}

/** Format a preset's config as a stable JSON string for fixture comparison. */
function stableJson(config: BladeConfig): string {
  // Sort keys recursively for deterministic output.
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') {
      return Object.fromEntries(
        Object.keys(v as Record<string, unknown>)
          .sort()
          .map((k) => [k, sort((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return JSON.stringify(sort(config), null, 2) + '\n';
}

const hasRoutedColor = (config: BladeConfig) =>
  describeRoutes(config).some((route) => route.live && /^(baseColor\.|colorHueShiftSpeed$)/.test(route.target));

describe('synthetic fixtures — full preset round-trip', () => {
  if (SHOULD_WRITE && !existsSync(FIXTURE_DIR)) {
    mkdirSync(FIXTURE_DIR, { recursive: true });
  }

  for (const preset of ALL_PRESETS) {
    describe(`${preset.id} (${preset.character})`, () => {
      const config = preset.config as BladeConfig;
      const result = roundTrip(config);
      const reconstructed = result.reconstructedConfig as unknown as Record<
        string,
        unknown
      > | null;

      it('parses without errors', () => {
        expect(result.parseErrors).toEqual([]);
      });

      it('round-trips colour fields (or loses baseColor in the documented way)', () => {
        expect(reconstructed, `${preset.id}: reconstruction failed`).not.toBeNull();

        const baseLoss = hasGradientStops(config)
          ? firstStopIsBase(config)
            ? undefined
            : 'not emitted: the gradient stops are'
          : airWithItsOwnColors(config)
            ? 'not emitted: it has colors of its own'
            : BASE_COLOR_NOT_RECOVERABLE[config.style];
        if (baseLoss) {
          expect(
            reconstructed!.baseColor,
            `${preset.id}: baseColor now round-trips for style "${config.style}" — remove it from BASE_COLOR_NOT_RECOVERABLE (was: ${baseLoss})`,
          ).not.toEqual(config.baseColor);
        } else {
          expect(reconstructed!.baseColor, `${preset.id}.baseColor`).toEqual(
            config.baseColor,
          );
        }

        for (const field of EFFECT_COLOUR_FIELDS) {
          if (waitsInTheDark(config) && field !== 'lockupColor') {
            // Light painting has no flashes, so their colors aren't in the code.
            expect(reconstructed![field], `${preset.id}.${field}`).toBeUndefined();
            continue;
          }
          if (drawnByLook(config, field)) {
            expect(reconstructed![field], `${preset.id}.${field} now round-trips: take it out of LOOK_DRAWS`).toBeUndefined();
            continue;
          }
          expect(reconstructed![field], `${preset.id}.${field}`).toEqual(config[field]);
        }

        for (const field of OPTIONAL_COLOUR_FIELDS) {
          const expected = (config as Record<string, unknown>)[field];
          if (expected === undefined || drawnByLook(config, field)) continue;
          expect(
            reconstructed![field],
            `${preset.id}.${field} was set in source but did not round-trip`,
          ).toEqual(expected);
        }
      });

      it('round-trips ms values within tolerance', () => {
        for (const field of ['ignitionMs', 'retractionMs'] as const) {
          const expected = config[field];
          if (expected === undefined || config[field === 'ignitionMs' ? 'ignition' : 'retraction'] === BUILT) continue;
          const actual = result.reconstructedConfig?.[field];
          expect(actual).toBeDefined();
          expect(
            Math.abs((actual ?? 0) - expected),
            `${preset.id}.${field}: expected ~${expected}, got ${actual}`,
          ).toBeLessThanOrEqual(MS_TOLERANCE);
        }
      });

      it('round-trips style / ignition / retraction IDs (or the documented sibling)', () => {
        expect(reconstructed, `${preset.id}: reconstruction failed`).not.toBeNull();
        for (const field of Object.keys(ID_TABLES) as IdField[]) {
          const id = String(config[field]);
          if (field !== 'style' && id === BUILT) {
            expect(reconstructed![field], `${preset.id}.${field}: built ones now round-trip, so check them`).not.toBe(BUILT);
            continue;
          }
          const expected =
            field === 'style' && (hasRoutedColor(config) || config.blendSecondaryStyle !== undefined)
              ? { as: 'custom', why: 'a routed color or a second style wraps the whole style; the design comment restores it' }
              : field === 'style' && config.style === 'gradient' && config.gradientSpeed
                ? { as: scrollsLikeAurora(config) ? 'aurora' : 'photon', why: 'a gradient that moves is Stripes; the design comment restores it' }
              : field === 'style' && hasGradientStops(config)
                ? { as: 'painted', why: '3+ stop Gradients detect as painted' }
                : expectedReconstruction(field, id);
          expect(
            reconstructed![field],
            `${preset.id}.${field}: "${id}" should reconstruct as ${JSON.stringify(expected.as)} (${expected.why})`,
          ).toBe(expected.as);
        }
      });

      it('passes the validator (AST and generated code)', () => {
        const astResult = validateAST(result.forwardAST);
        expect(astResult.errors, `${preset.id}: validateAST errors`).toEqual([]);
        expect(astResult.warnings, `${preset.id}: validateAST warnings`).toEqual([]);

        const variants: Array<[string, string]> = [
          ['generateStyleCode', generateStyleCode(config)],
          // The config.h preset-array path.
          ['generateStyleCode comments:false', generateStyleCode(config, { comments: false })],
        ];
        for (const [label, code] of variants) {
          const codeResult = validateStyleCode(code);
          expect(codeResult.errors, `${preset.id}: ${label} errors`).toEqual([]);
          expect(codeResult.warnings, `${preset.id}: ${label} warnings`).toEqual([]);
        }
      });

      it('matches its golden fixture byte for byte', () => {
        const name = fixtureName(preset.id);
        const cppPath = join(FIXTURE_DIR, `${name}.cpp`);
        const jsonPath = join(FIXTURE_DIR, `${name}.json`);
        const cpp = generateStyleCode(config) + '\n';
        const json = stableJson(config);

        if (SHOULD_WRITE) {
          writeFileSync(cppPath, cpp, 'utf-8');
          writeFileSync(jsonPath, json, 'utf-8');
        }

        if (!existsSync(cppPath) || !existsSync(jsonPath)) {
          expect.fail(
            `${preset.id}: missing golden fixture tests/fixtures/synthetic/${name}.cpp/.json — ${REGENERATE_HINT}`,
          );
        }
        expect(
          readFileSync(cppPath, 'utf-8'),
          `${preset.id}: generated code differs from tests/fixtures/synthetic/${name}.cpp — ${REGENERATE_HINT}`,
        ).toBe(cpp);
        expect(
          readFileSync(jsonPath, 'utf-8'),
          `${preset.id}: preset config differs from tests/fixtures/synthetic/${name}.json — ${REGENERATE_HINT}`,
        ).toBe(json);
      });
    });
  }
});

describe('synthetic fixtures — golden fixture directory', () => {
  it('maps every preset to a distinct fixture name', () => {
    const names = ALL_PRESETS.map((p) => fixtureName(p.id));
    const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
    expect(duplicates, 'preset IDs that collide after sanitising').toEqual([]);
  });

  it('holds no fixtures for presets that no longer exist', () => {
    const expected = new Set(
      ALL_PRESETS.flatMap((p) => [`${fixtureName(p.id)}.cpp`, `${fixtureName(p.id)}.json`]),
    );
    const orphans = readdirSync(FIXTURE_DIR).filter(
      (file) => file !== FIXTURE_README && !expected.has(file),
    );
    if (SHOULD_WRITE) {
      for (const file of orphans) unlinkSync(join(FIXTURE_DIR, file));
      return;
    }
    expect(orphans, `orphaned fixtures — ${REGENERATE_HINT}`).toEqual([]);
  });
});

describe('synthetic fixtures — classification tables', () => {
  it('have no stale entries (every entry is used by at least one preset)', () => {
    const used: Record<IdField, Set<string>> = {
      style: new Set(),
      ignition: new Set(),
      retraction: new Set(),
    };
    for (const preset of ALL_PRESETS) {
      for (const field of Object.keys(used) as IdField[]) {
        used[field].add(String((preset.config as BladeConfig)[field]));
      }
    }
    const stale: string[] = [];
    for (const field of Object.keys(ID_TABLES) as IdField[]) {
      const { roundTrips, aliases } = ID_TABLES[field];
      for (const id of [...roundTrips, ...Object.keys(aliases)]) {
        if (!used[field].has(id)) stale.push(`${field}:${id}`);
      }
    }
    for (const style of Object.keys(BASE_COLOR_NOT_RECOVERABLE)) {
      if (!used.style.has(style)) stale.push(`baseColor:${style}`);
    }
    expect(stale, 'remove these entries from the tables in tests/synthetic.test.ts').toEqual([]);
  });

  it('classify each style / ignition / retraction ID exactly once', () => {
    for (const field of Object.keys(ID_TABLES) as IdField[]) {
      const { roundTrips, aliases } = ID_TABLES[field];
      const both = Object.keys(aliases).filter((id) => roundTrips.has(id));
      expect(both, `${field} IDs in both the round-trip set and the alias table`).toEqual([]);
    }
  });
});

describe('synthetic fixtures — lockup position permutations', () => {
  // For a small sample of presets, cover lockupPosition values so the
  // Phase 3 ResponsiveLockupL emission path gets hit across several styles.
  const SAMPLE_PRESETS = ALL_PRESETS.slice(0, 4);
  const LOCKUP_POSITIONS = [0.25, 0.5, 0.8] as const;
  const TOLERANCE = 2 / 32768;

  for (const preset of SAMPLE_PRESETS) {
    for (const pos of LOCKUP_POSITIONS) {
      it(`${preset.id} round-trips lockupPosition=${pos}`, () => {
        const config: BladeConfig = {
          ...(preset.config as BladeConfig),
          lockupPosition: pos,
        };
        const result = roundTrip(config);
        expect(result.parseErrors).toEqual([]);
        expect(result.emittedCode).toContain('ResponsiveLockupL');
        const recovered = result.reconstructedConfig?.lockupPosition;
        expect(recovered).toBeDefined();
        expect(Math.abs((recovered ?? 0) - pos)).toBeLessThanOrEqual(
          TOLERANCE,
        );
      });
    }
  }
});

// ─── config.h assembly ───

/**
 * Delimiter problems in a C++ source file: `{}` / `()` / `<>` must balance
 * and nest. Comments and string literals are skipped.
 */
function delimiterProblems(source: string): string[] {
  const pairs: Record<string, string> = { '}': '{', ')': '(', '>': '<' };
  const stack: Array<{ ch: string; at: number }> = [];
  const problems: string[] = [];
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 1;
      continue;
    }
    if (ch === '"') {
      for (i++; i < source.length && source[i] !== '"'; i++) {
        if (source[i] === '\\') i++;
      }
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '<') {
      stack.push({ ch, at: i });
    } else if (ch in pairs) {
      const top = stack.pop();
      if (!top) problems.push(`unmatched '${ch}' at offset ${i}`);
      else if (top.ch !== pairs[ch]) {
        problems.push(`'${ch}' at offset ${i} closes '${top.ch}' from offset ${top.at}`);
      }
    }
  }
  for (const open of stack) problems.push(`unclosed '${open.ch}' at offset ${open.at}`);
  return problems;
}

describe('synthetic fixtures — config.h assembly', () => {
  // One preset per style (first occurrence) plus every preset carrying
  // modulation bindings: every base-layer emission shape in the corpus, and
  // the live-binding composer path.
  const representatives: Preset[] = [];
  const seenStyles = new Set<string>();
  for (const preset of ALL_PRESETS) {
    const config = preset.config as BladeConfig & { modulation?: unknown };
    if (!seenStyles.has(config.style) || config.modulation) {
      seenStyles.add(config.style);
      representatives.push(preset);
    }
  }

  // Mirrors the minimal config.h that apps/web/lib/zipExporter.ts builds
  // when the user hasn't picked a board profile.
  const entries: PresetEntry[] = representatives.map((preset, i) => ({
    fontName: `font${i + 1}`,
    styleCodes: [generateStyleCode(preset.config as BladeConfig, { comments: false })],
    presetName: preset.name,
  }));
  const options: ConfigOptions = {
    boardType: 'proffieboard_v3',
    propFile: 'saber_fett263_buttons.h',
    numBlades: 1,
    numButtons: 2,
    volume: 2000,
    clashThresholdG: 3.0,
    maxClashStrength: 16,
    fett263Defines: ['FETT263_EDIT_MODE_MENU', 'FETT263_MULTI_PHASE'],
    presets: entries,
    bladeConfig: [
      {
        type: 'ws281x',
        ledCount: 144,
        pin: 'bladePin',
        colorOrder: 'Color8::GRB',
        powerPins: ['bladePowerPin2', 'bladePowerPin3'],
      },
    ],
  };
  const configH = buildConfigFile(options);

  it('covers every style in the corpus and the modulation composer path', () => {
    const corpusStyles = new Set(ALL_PRESETS.map((p) => (p.config as BladeConfig).style));
    expect(seenStyles).toEqual(corpusStyles);
    expect(
      representatives.some((p) => (p.config as { modulation?: unknown }).modulation),
    ).toBe(true);
  });

  it('balances braces, parentheses and angle brackets', () => {
    // Without the C++ for words in the air: it compares and shifts with < and >, and compile-check builds it.
    expect(delimiterProblems(withoutAirBlock(configH))).toEqual([]);
  });

  it('has each section guard exactly once, each closed by #endif', () => {
    for (const guard of ['CONFIG_TOP', 'CONFIG_PROP', 'CONFIG_PRESETS', 'CONFIG_BUTTONS']) {
      expect(configH.split(`#ifdef ${guard}\n`).length - 1, guard).toBe(1);
    }
    expect(configH.match(/^#endif$/gm)).toHaveLength(4);
  });

  it('declares one Preset entry per preset, with its style code verbatim', () => {
    expect(configH).toContain('Preset presets[] = {');
    expect(configH.match(/^ {2}\{ "font\d+", "tracks\/track\.wav",$/gm)).toHaveLength(
      entries.length,
    );
    const oneLine = (code: string) => code.replace(/\s+/g, '');
    for (const entry of entries) {
      // The dots of a word in the air have a name in config.h, and are declared once above.
      if (entry.styleCodes[0]!.includes('AirPicture<')) {
        expect(oneLine(withoutAirBlock(configH))).toContain(oneLine(entry.styleCodes[0]!));
        continue;
      }
      expect(configH).toContain(`    ${entry.styleCodes[0]},\n`);
      // The comments:false contract: no per-preset comment banners.
      expect(entry.styleCodes[0]).not.toContain('//');
    }
  });

  it('declares the blade array against the preset array', () => {
    expect(configH).toContain('BladeConfig blades[] = {');
    expect(configH).toContain(
      'WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2, bladePowerPin3>>()',
    );
    expect(configH).toContain('CONFIGARRAY(presets) }');
    expect(configH).toContain('#define NUM_BLADES 1\n');
  });
});
