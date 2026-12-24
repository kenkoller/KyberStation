import { saberBlades, sharesPower, type SaberSetup } from './layout.js';
import type { HardwareProfile } from './types.js';

/**
 * Local mirror of `ConfigOptions` from `@kyberstation/codegen`.
 *
 * Same constraint as `BoardId` in `types.ts`: the root `.npmrc` sets
 * `symlink=false`, so package src/ trees cannot import each other at
 * `tsc` time. The mirror lets `profileToConfigOptions()` return a
 * typed value; consumers (apps/web) get the real `ConfigOptions` via
 * their own path mapping and TypeScript structurally allows the
 * assignment.
 *
 * Keep this shape in sync with `packages/codegen/src/types.ts`
 * `ConfigOptions`. If a new field lands there, mirror it here (or
 * leave it absent if the adapter doesn't need to populate it).
 */
export interface CodegenConfigOptionsLike {
  boardType: 'proffieboard_v2' | 'proffieboard_v3';
  propFile?: string;
  numBlades: number;
  numButtons: 1 | 2 | 3;
  volume: number;
  clashThresholdG: number;
  maxClashStrength: number;
  maxLedsPerStrip?: number;
  fett263Defines?: string[];
  presets: CodegenPresetEntryLike[];
  bladeConfig: CodegenBladeHardwareConfigLike[];
  orientation?: 'USB_TOWARDS_BLADE' | 'USB_TOWARDS_POMMEL' | 'USB_PORT_TOWARDS_BLADE';
  motionTimeoutMs?: number;
  enableSerial?: boolean;
  sharedPowerPins?: boolean;
}

/** Local mirror of `PresetEntry` from `@kyberstation/codegen`. */
export interface CodegenPresetEntryLike {
  fontName: string;
  trackFile?: string;
  styleCodes: string[];
  presetName: string;
}

/** Local mirror of `BladeHardwareConfig` from `@kyberstation/codegen`. */
export interface CodegenBladeHardwareConfigLike {
  type: 'ws281x' | 'subblade';
  ledCount: number;
  pin: string;
  colorOrder?: string;
  powerPins?: string[];
  subBladeStart?: number;
  subBladeEnd?: number;
  reverse?: boolean;
}

/**
 * ProffieOS needs one style per blade in every preset, or config.h doesn't
 * compile. Editor presets carry a single style, so repeat it on the other
 * blades. Presets that already have enough styles are left alone.
 */
export function padPresetStyles<P extends { styleCodes: string[] }>(
  presets: P[],
  numBlades: number,
): P[] {
  if (presets.every((p) => p.styleCodes.length >= numBlades)) return presets;
  return presets.map((preset) => {
    const main = preset.styleCodes[0];
    const missing = numBlades - preset.styleCodes.length;
    if (main === undefined || missing <= 0) return preset;
    return {
      ...preset,
      styleCodes: [...preset.styleCodes, ...Array<string>(missing).fill(main)],
    };
  });
}

/**
 * Translate a `HardwareProfile` into the `ConfigOptions` shape consumed
 * by `buildConfigFile()` in `@kyberstation/codegen`. Pure function: no
 * I/O, no globals; tests pin the field-by-field mapping.
 *
 * The caller provides the user's preset list (`presets`) — that data
 * is editor state, not chassis topology. The adapter wires everything
 * that's chassis-driven (board, blades, defines, orientation,
 * timeouts, serial) from `profile`.
 *
 * `maxClashStrength` is fixed at 16. The HardwareProfile spec
 * (`docs/research/HARDWARE_COMPATIBILITY_STRATEGY.md` §4) does not
 * include it; 16 matches the current `zipExporter.ts` default and
 * keeps emit output stable when wiring this in.
 */
export function profileToConfigOptions(
  profile: HardwareProfile,
  presets: CodegenPresetEntryLike[],
  /** What the owner added to the maker's wiring. */
  setup: SaberSetup = {},
): CodegenConfigOptionsLike {
  const boardType: CodegenConfigOptionsLike['boardType'] =
    profile.boardId === 'proffieboard-v2' ? 'proffieboard_v2' : 'proffieboard_v3';

  const blades = saberBlades(profile, setup);
  const maxLedsPerStrip = Math.max(0, ...blades.map((blade) => blade.part?.of ?? blade.leds));

  const options: CodegenConfigOptionsLike = {
    boardType,
    propFile: profile.propFile,
    numBlades: blades.length,
    numButtons: profile.numButtons,
    volume: profile.defaultVolume,
    clashThresholdG: profile.clashThresholdG,
    maxClashStrength: 16,
    maxLedsPerStrip: maxLedsPerStrip > 0 ? maxLedsPerStrip : undefined,
    fett263Defines: profile.propDefines.length > 0 ? profile.propDefines : undefined,
    presets: padPresetStyles(presets, blades.length),
    bladeConfig: blades.map(({ leds, dataPin, colorOrder, powerPins, part }) => ({
      type: part ? 'subblade' : 'ws281x',
      ledCount: part?.of ?? leds,
      pin: dataPin,
      colorOrder: colorOrder ?? 'Color8::GRB',
      powerPins: [...powerPins],
      ...(part && { subBladeStart: part.first, subBladeEnd: part.last }),
      ...(part?.reverse && { reverse: true }),
    })),
    ...(sharesPower(blades) && { sharedPowerPins: true }),
    motionTimeoutMs: profile.motionTimeoutMs,
    enableSerial: profile.enableSerial,
  };

  if (profile.orientation !== undefined) {
    options.orientation = profile.orientation;
  }

  return options;
}
