// ─── Deliverability — what actually transfers from editor to saber ───
//
// KyberStation's editor can model far more than any single export path
// actually carries to hardware. The deliverability function reports, per
// export target × design choice, whether the choice "transfers" to the
// saber, is "dropped silently," is "partial / lossy," or is purely
// "design-reference" (visualizer documentation only).
//
// This module is the single source of truth that the editor + CardWriter
// + export-confirmation UI all read from. Honest-by-default: if a user
// designs a magenta blade and picks an export target that won't carry
// custom colors, the UI says so before they hit Export.
//
// Phase 1 scope (this module):
//   - Implements deliverability for `proffie_runtime` (the immediate hole
//     opened by Runtime Presets Phase A), `cfx`, and `golden_harvest`
//     (design-reference only).
//   - Stubs `proffie` and `xenopixel` with their best-known status so
//     callers always get a structured response. Future PRs flesh those
//     out fully.

import { chosenLook, describeRoutes, hasFineTuning, litPartOf, LOOK_EFFECTS, paceOf, wholeDesign, type BladeConfig as ExportConfig } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import {
  mapBladeConfigToRuntimeStyle,
  readSoundMatch,
  RUNTIME_VERB_SLOTS,
  type RuntimeStyleMapping,
  type RuntimeVerb,
} from '@kyberstation/codegen';
import type { PropChoice } from './propFiles';
import type { BoardId } from './zipExporter';

// ─── Public types ───

/**
 * The status of a single design knob's transferability for a given export
 * target. The summary view aggregates these to a one-line status.
 */
export type DeliverabilityCapability =
  /** Knob transfers fully to the saber. */
  | 'deliverable'
  /** Knob is silently dropped — user's design choice does not reach saber. */
  | 'dropped-silently'
  /** Knob is partially / lossily mapped. User should review. */
  | 'partial'
  /** Target is documentation-only (CFX/GH) — nothing is actually flashable. */
  | 'design-reference'
  /** Chassis isn't validated; cannot confirm whether knob would transfer. */
  | 'unknown';

/** Stable knob identifiers used across the editor + reports. */
export type DesignKnob =
  | 'presetName'
  | 'fontName'
  | 'trackFile'
  | 'presetOrder'
  | 'variation'
  | 'baseColor'
  | 'clashColor'
  | 'lockupColor'
  | 'blastColor'
  | 'style'
  | 'ignition'
  | 'ignitionMs'
  | 'retraction'
  | 'retractionMs'
  | 'shimmer'
  | 'swingReaction'
  | 'effectLooks'
  | 'fineTuning'
  | 'layers'
  | 'reactions'
  | 'phases'
  | 'matchSound'
  | 'pace'
  | 'preon'
  | 'dualMode'
  | 'effectPlacement'
  | 'litPart'
  | 'otherBlades'
  | 'crystal'
  | 'propFile'
  | 'previewOnly'
  | 'modulation';

/** Per-knob delivery status with a user-facing rationale. */
export interface KnobDeliverability {
  knob: DesignKnob;
  capability: DeliverabilityCapability;
  /** Plain-English explanation shown to the user when expanded. */
  reason: string;
}

/** Aggregated delivery report for one preset, one export target. */
export interface DeliverabilityReport {
  target: BoardId;
  /**
   * Overall posture for headline UI:
   *   - 'full'       — every customized knob transfers
   *   - 'partial'    — some knobs transfer, others drop or are partial
   *   - 'design-only' — visualizer-doc target (CFX/GH); nothing flashes
   *   - 'unknown'     — chassis not validated for compile+flash
   */
  overall: 'full' | 'partial' | 'design-only' | 'unknown';
  knobs: KnobDeliverability[];
  /** Compact human-readable summary for headline + tooltip. */
  summary: string;
}

// ─── Default / "untouched" detection ───
//
// A knob counts as "customized" when its value differs from the
// editor's default for a fresh new preset. The Runtime Presets Phase
// A path silently drops every customized knob except name/font/track/
// order/variation — so detecting "is this knob customized" lets us
// surface "your custom X won't transfer" only when it actually matters.

interface DefaultBaseline {
  baseColor: { r: number; g: number; b: number };
  clashColor: { r: number; g: number; b: number };
  lockupColor: { r: number; g: number; b: number };
  blastColor: { r: number; g: number; b: number };
  style: string;
  ignition: string;
  retraction: string;
  ignitionMs: number;
  retractionMs: number;
  shimmer: number;
}

/**
 * The factory-untouched baseline for a fresh preset. Knobs equal to this
 * baseline are considered "not customized" and don't trigger
 * deliverability warnings even on lossy export paths.
 */
const DEFAULT_BASELINE: DefaultBaseline = {
  baseColor: { r: 0, g: 140, b: 255 },     // standard cyan-blue
  clashColor: { r: 255, g: 255, b: 255 },  // white
  lockupColor: { r: 255, g: 220, b: 80 },  // amber
  blastColor: { r: 255, g: 255, b: 255 },  // white
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 800,
  shimmer: 0,
};

function colorEquals(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b;
}

/**
 * Settings that no export writes, with the value that counts as "not set".
 * They are only seen in the editor, if at all.
 *
 * `tests/deadControls.test.ts` keeps this list true in both directions: a
 * control that changes no code has to be here, and one that does must not be.
 */
export const PREVIEW_ONLY_SETTINGS: Readonly<Record<string, { label: string; unset?: unknown }>> = {};

/** Names of the settings in this design that stay behind on every saber. */
export function previewOnlySettings(config: BladeConfig): string[] {
  return Object.entries(PREVIEW_ONLY_SETTINGS)
    .filter(([key, { unset }]) => config[key] !== undefined && JSON.stringify(config[key]) !== JSON.stringify(unset))
    .map(([, { label }]) => label);
}

/** Whether an ignition or retraction that can play has a pace that isn't even. */
function hasPace(config: ExportConfig): boolean {
  const ids = (own: string, up?: string, down?: string) => (config.dualModeIgnition ? [up ?? own, down ?? own] : [own]);
  return ids(config.ignition, config.ignitionUp, config.ignitionDown).some((id) => paceOf(config, 'ignition', id) !== null)
    || ids(config.retraction, config.retractionUp, config.retractionDown).some((id) => paceOf(config, 'retraction', id) !== null);
}

const PLACED_EFFECTS = ['lockupPosition', 'blastPosition', 'dragPosition', 'meltPosition', 'stabPosition'] as const;

/**
 * Returns the set of customized knobs for a given BladeConfig — knobs
 * the user has changed from the default baseline. Exposed so callers
 * (and tests) can ask "is this preset substantively customized at all?"
 */
export function customizedKnobs(design: BladeConfig): Set<DesignKnob> {
  const config = wholeDesign(design);
  const customized = new Set<DesignKnob>();
  if (!colorEquals(config.baseColor, DEFAULT_BASELINE.baseColor)) {
    customized.add('baseColor');
  }
  if (!colorEquals(config.clashColor, DEFAULT_BASELINE.clashColor)) {
    customized.add('clashColor');
  }
  if (!colorEquals(config.lockupColor, DEFAULT_BASELINE.lockupColor)) {
    customized.add('lockupColor');
  }
  if (!colorEquals(config.blastColor, DEFAULT_BASELINE.blastColor)) {
    customized.add('blastColor');
  }
  if (config.style !== DEFAULT_BASELINE.style || config.importedRawCode) customized.add('style');
  if (config.ignition !== DEFAULT_BASELINE.ignition) customized.add('ignition');
  if (config.retraction !== DEFAULT_BASELINE.retraction) customized.add('retraction');
  if (config.ignitionMs !== DEFAULT_BASELINE.ignitionMs) customized.add('ignitionMs');
  if (config.retractionMs !== DEFAULT_BASELINE.retractionMs) customized.add('retractionMs');
  if (config.shimmer !== DEFAULT_BASELINE.shimmer) customized.add('shimmer');
  if (config.motionSwingColorShift || (config.motionSwingBrighten ?? 0) > 0) {
    customized.add('swingReaction');
  }
  if (LOOK_EFFECTS.some((effect) => chosenLook(config as Parameters<typeof chosenLook>[0], effect))) customized.add('effectLooks');
  if (hasFineTuning(config as Parameters<typeof hasFineTuning>[0])) customized.add('fineTuning');
  if (config.layers?.some((l) => !l.hidden)) customized.add('layers');
  if (config.reactions?.some((r) => !r.off)) customized.add('reactions');
  if ((config.phases?.length ?? 0) > 1) customized.add('phases');
  if (Object.values(readSoundMatch(config as unknown as ExportConfig)).some(Boolean)) customized.add('matchSound');
  if (hasPace(config as unknown as ExportConfig)) customized.add('pace');
  if (config.preonEnabled) customized.add('preon');
  if (config.dualModeIgnition) customized.add('dualMode');
  if (PLACED_EFFECTS.some((key) => config[key] !== undefined)) customized.add('effectPlacement');
  const { propFileId, gestureDefines } = config as PropChoice;
  if (propFileId || gestureDefines?.length) customized.add('propFile');
  if (litPartOf(config) < 1) customized.add('litPart');
  const { color, delayMs, afterMain, own } = config.otherBlades ?? {};
  if (color || delayMs || afterMain || own) customized.add('otherBlades');
  if (config.crystal && config.crystal.look !== 'blade') customized.add('crystal');
  if (previewOnlySettings(config).length > 0) customized.add('previewOnly');
  // Modulation: any non-empty bindings array counts as customized.
  const modulation = (config as BladeConfig & { modulation?: { bindings?: unknown[] } }).modulation;
  if (modulation?.bindings && modulation.bindings.length > 0) {
    customized.add('modulation');
  }
  return customized;
}

// ─── Per-target deliverability tables ───
//
// Each board has its own knob → capability mapping. Keeping each table
// declarative + close to the data makes it easy to audit at a glance and
// keeps the report builder a thin formatter.

interface KnobTable {
  [knob: string]: { capability: DeliverabilityCapability; reason: string };
}

const NOT_USED = { capability: 'deliverable', reason: 'This design uses none.' } as const;

/** What an SD card preset can't hold, in either mode. */
const RUNTIME_NEEDS_SOFTWARE: KnobTable = {
  preon: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for a preon. It needs new software on the saber.',
  },
  dualMode: {
    capability: 'dropped-silently',
    reason: 'SD card presets have one ignition. A second one for a tilted saber needs new software on it.',
  },
  effectPlacement: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for where on the blade an effect lands. It needs new software on the saber.',
  },
  litPart: {
    capability: 'dropped-silently',
    reason: 'SD card presets always light the whole blade. A shorter one needs new software on the saber.',
  },
  otherBlades: {
    capability: 'dropped-silently',
    reason: 'An SD card preset describes one blade. The looks of a second blade or side blades need new software on the saber.',
  },
  crystal: {
    capability: 'dropped-silently',
    reason: 'An SD card preset has no setting for the crystal chamber. It needs new software on the saber.',
  },
  propFile: {
    capability: 'dropped-silently',
    reason: 'Buttons and gestures are part of the software on the saber, so they stay as they are.',
  },
  previewOnly: NOT_USED,
};

/**
 * ProffieOS Runtime Presets, factory-style mode (historically "Phase A") —
 * emits `style=builtin N M` only.
 * EVERY BladeConfig design choice beyond name/font/track/variation/order
 * is silently dropped.
 */
const PROFFIE_RUNTIME_PHASE_A_TABLE: KnobTable = {
  presetName: { capability: 'deliverable', reason: 'The name shows on the saber.' },
  fontName: { capability: 'deliverable', reason: 'The preset plays this sound folder.' },
  trackFile: { capability: 'deliverable', reason: 'The preset plays this music track.' },
  presetOrder: { capability: 'deliverable', reason: 'The presets keep their order.' },
  variation: { capability: 'deliverable', reason: 'The saved color shift comes along.' },
  baseColor: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode gives each preset the factory blade style at the same list position; your custom colors do not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  clashColor: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; your custom clash colors do not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  lockupColor: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; your custom lockup colors do not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  blastColor: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; your custom blast colors do not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  style: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position: whatever your saber has there, not the style you designed.',
  },
  ignition: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; the ignition animation is the one your saber came with.',
  },
  ignitionMs: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; your ignition timing does not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  retraction: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; the retraction animation is the one your saber came with.',
  },
  retractionMs: {
    capability: 'dropped-silently',
    reason: 'Factory-style mode uses the factory blade style at the same list position; your retraction timing does not transfer. Switch to "Use my colors and blade style" to change that.',
  },
  shimmer: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for shimmer.',
  },
  swingReaction: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for a swing reaction. It needs new software on the saber.',
  },
  effectLooks: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for effect and swing looks. They need new software on the saber.',
  },
  fineTuning: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for noise, waves, blending, tip color and the other fine tuning. It needs new software on the saber.',
  },
  layers: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for your own layers. They need new software on the saber.',
  },
  reactions: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for your own reactions. They need new software on the saber.',
  },
  phases: {
    capability: 'dropped-silently',
    reason: 'An SD card preset has one look, so only the phase you are editing reaches the saber. The others need new software on it.',
  },
  matchSound: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for lasting as long as the sound. It needs new software on the saber.',
  },
  pace: {
    capability: 'dropped-silently',
    reason: 'SD card presets have no setting for how an ignition or retraction gets going. It needs new software on the saber.',
  },
  ...RUNTIME_NEEDS_SOFTWARE,
  modulation: {
    capability: 'dropped-silently',
    reason: "SD card presets can't carry live sliders. It needs new software on the saber.",
  },
};

/**
 * What each runtime verb does with the effects it has NO slot for — the
 * fixed behavior baked into its ProffieOS 7.12 `named_styles[]` template.
 * Only read for knobs where `RUNTIME_VERB_SLOTS[verb]` is false.
 */
const RUNTIME_VERB_FIXED: Record<
  RuntimeVerb,
  { clash: string; blast: string; lockup: string; timing: string }
> = {
  builtin: {
    clash: 'the factory style decides the clash',
    blast: 'the factory style decides the blast',
    lockup: 'the factory style decides the lockup',
    timing: 'the factory style decides the timing',
  },
  standard: {
    clash: '',
    blast: 'blasts flash white',
    lockup: 'lockup flickers toward white',
    timing: '',
  },
  advanced: { clash: '', blast: '', lockup: '', timing: '' },
  fire: {
    clash: 'a clash stokes the flames instead of flashing a color',
    blast: 'there is no blast effect',
    lockup: 'lockup stokes the flames instead of showing a color',
    timing: 'the flame heats up on its own, so there is no timing to set',
  },
  unstable: {
    clash: 'clashes flash white',
    blast: 'blasts flash white',
    lockup: 'lockup flickers between yellow and your color',
    timing: '',
  },
  strobe: {
    clash: 'clashes flash a rainbow',
    blast: 'blasts flash white',
    lockup: 'lockup flickers toward white',
    timing: '',
  },
  cycle: {
    clash: 'clashes flash white',
    blast: '',
    lockup: '',
    timing: 'the blade spins up over a fixed ~1 s, so there is no timing to set',
  },
  rainbow: {
    clash: 'clashes flash white',
    blast: 'there is no blast effect',
    lockup: 'lockup flickers toward white',
    timing: '',
  },
};

const REQUIRES_PARSER_STYLES =
  'Some shops turn these styles off in their software.';

/**
 * ProffieOS Runtime Presets, custom-styles mode ("Phase C"). Each preset is
 * emitted as its closest ProffieOS 7.12 runtime verb
 * (`mapBladeConfigToRuntimeStyle` in @kyberstation/codegen), so the table is
 * per preset: which knobs transfer depends on the verb its style maps to.
 * Colors are 16-bit scaled (×257) to match ProffieOS's Color16 `RgbArg`
 * parser — bench-verified at factory brightness on the 89sabers V3.9-BT.
 *
 * Opt-in and experimental: depends on the user's firmware NOT having
 * `DISABLE_BASIC_PARSER_STYLES` defined.
 */
function buildProffieRuntimeCustomTable(config: BladeConfig): KnobTable {
  const mapping = mapBladeConfigToRuntimeStyle(config);
  const verb = mapping.verb;
  const slots = RUNTIME_VERB_SLOTS[verb];
  const fixed = RUNTIME_VERB_FIXED[verb];
  const via = `saber's ${verb} style`;
  const slot = (
    has: boolean,
    carried: string,
    dropped: string,
  ): { capability: DeliverabilityCapability; reason: string } =>
    has
      ? { capability: 'deliverable', reason: carried }
      : { capability: 'dropped-silently', reason: dropped };

  return {
    presetName: { capability: 'deliverable', reason: 'The name shows on the saber.' },
    fontName: { capability: 'deliverable', reason: 'The preset plays this sound folder.' },
    trackFile: { capability: 'deliverable', reason: 'The preset plays this music track.' },
    presetOrder: { capability: 'deliverable', reason: 'The presets keep their order.' },
    variation: { capability: 'deliverable', reason: 'The saved color shift comes along.' },
    baseColor:
      verb === 'rainbow'
        ? {
            capability: 'partial',
            reason: "The saber's rainbow style runs through every color, as Prism does here.",
          }
        : slot(
            slots.baseColor,
            `The ${via} uses your color. ${REQUIRES_PARSER_STYLES}`,
            `The ${via} has no setting for the blade color.`,
          ),
    clashColor: slot(
      slots.clashColor,
      `The ${via} uses your clash color. ${REQUIRES_PARSER_STYLES}`,
      `The ${via} has no clash color: ${fixed.clash}.`,
    ),
    lockupColor: slot(
      slots.lockupColor,
      `The ${via} uses your lockup color. ${REQUIRES_PARSER_STYLES}`,
      `The ${via} has no lockup color: ${fixed.lockup}.`,
    ),
    blastColor: slot(
      slots.blastColor,
      `The ${via} uses your blast color. ${REQUIRES_PARSER_STYLES}`,
      `The ${via} has no blast color: ${fixed.blast}.`,
    ),
    style: {
      capability:
        mapping.fidelity === 'faithful'
          ? 'deliverable'
          : mapping.fidelity === 'approximate'
            ? 'partial'
            : 'dropped-silently',
      reason: mapping.note,
    },
    ignition: {
      capability: 'dropped-silently',
      reason: `The ${via} has its own ignition, so your animation is left out.`,
    },
    ignitionMs: slot(
      slots.ignitionMs,
      `The ${via} uses your timing.`,
      `Left out: ${fixed.timing}.`,
    ),
    retraction: {
      capability: 'dropped-silently',
      reason: `The ${via} has its own retraction, so your animation is left out.`,
    },
    retractionMs: slot(
      slots.retractionMs,
      `The ${via} uses your timing.`,
      `Left out: ${fixed.timing}.`,
    ),
    shimmer: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for shimmer.',
    },
    swingReaction: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for a swing reaction. It needs new software on the saber.',
    },
    effectLooks: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for effect and swing looks. They need new software on the saber.',
    },
    fineTuning: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for noise, waves, blending, tip color and the other fine tuning. It needs new software on the saber.',
    },
    layers: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for your own layers. They need new software on the saber.',
    },
    reactions: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for your own reactions. They need new software on the saber.',
    },
    phases: {
      capability: 'dropped-silently',
      reason: 'An SD card preset has one look, so only the phase you are editing reaches the saber. The others need new software on it.',
    },
    matchSound: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for lasting as long as the sound. It needs new software on the saber.',
    },
    pace: {
      capability: 'dropped-silently',
      reason: 'SD card presets have no setting for how an ignition or retraction gets going. It needs new software on the saber.',
    },
    ...RUNTIME_NEEDS_SOFTWARE,
    modulation: {
      capability: 'dropped-silently',
      reason: "SD card presets can't carry live sliders. It needs new software on the saber.",
    },
  };
}

/**
 * CFX / Golden Harvest are design-reference paths today: the ZIP carries
 * structured notes, NOT a flashable bundle. Every knob is "documented"
 * but nothing actually flashes from KyberStation. The READMEs already
 * disclose this; this table makes it programmatic.
 */
const DESIGN_REFERENCE_TABLE: KnobTable = Object.fromEntries(
  (Object.keys(PROFFIE_RUNTIME_PHASE_A_TABLE) as DesignKnob[]).map((k) => [
    k,
    {
      capability: 'design-reference' as DeliverabilityCapability,
      reason: 'These are notes, not files your saber can read. Enter the values in the app that came with your saber.',
    },
  ]),
);

/**
 * Proffie compile+flash. Most knobs
 * deliver; engine-only styles fall back; modulation bindings are
 * partially mapped via the v1.1 composer.
 */
const PROFFIE_COMPILE_FLASH_TABLE: KnobTable = {
  presetName: { capability: 'deliverable', reason: 'Built into the software.' },
  fontName: { capability: 'deliverable', reason: 'Built into the software.' },
  trackFile: { capability: 'deliverable', reason: 'Built into the software.' },
  presetOrder: { capability: 'deliverable', reason: 'The presets keep their order.' },
  variation: { capability: 'deliverable', reason: 'The saved color shift comes along.' },
  baseColor: { capability: 'deliverable', reason: 'Your exact color is used.' },
  clashColor: { capability: 'deliverable', reason: 'Your exact color is used.' },
  lockupColor: { capability: 'deliverable', reason: 'Your exact color is used.' },
  blastColor: { capability: 'deliverable', reason: 'Your exact color is used.' },
  style: {
    capability: 'partial',
    reason: 'Every style exports as ProffieOS code. Some are close rather than exact: Automata, for example, blinks random cells instead of following Rule 30.',
  },
  ignition: { capability: 'deliverable', reason: 'Your animation is used.' },
  ignitionMs: { capability: 'deliverable', reason: 'Your timing is used.' },
  retraction: { capability: 'deliverable', reason: 'Your animation is used.' },
  retractionMs: { capability: 'deliverable', reason: 'Your timing is used.' },
  shimmer: {
    capability: 'partial',
    reason: 'Exported as a noise layer for Stable, Unstable, Gradient, Painted, Prism and Rotoscope. The other styles have their own fixed flicker and ignore the shimmer value, in the editor and on the saber.',
  },
  swingReaction: { capability: 'deliverable', reason: 'The blade reacts to swings.' },
  effectLooks: { capability: 'deliverable', reason: 'Your effect and swing looks are built into the style.' },
  fineTuning: { capability: 'deliverable', reason: 'Noise, waves, blending, tip color and the other fine tuning are built into the style.' },
  layers: { capability: 'deliverable', reason: 'Your layers are built into the style.' },
  reactions: { capability: 'deliverable', reason: 'Your reactions are built into the style.' },
  phases: { capability: 'deliverable', reason: 'All phases are built into the style.' },
  matchSound: { capability: 'deliverable', reason: 'The saber reads the length of its own sounds.' },
  pace: { capability: 'deliverable', reason: 'How the blade gets going is built into the style.' },
  preon: { capability: 'deliverable', reason: 'Your preon is built into the style.' },
  dualMode: { capability: 'deliverable', reason: 'The saber picks the animation by how you hold it.' },
  effectPlacement: { capability: 'deliverable', reason: 'The effects land where you put them.' },
  litPart: { capability: 'deliverable', reason: 'The design stays inside the part of the blade you picked.' },
  otherBlades: { capability: 'deliverable', reason: 'Each of the other blades gets its own look, on a saber that is wired for it.' },
  crystal: { capability: 'deliverable', reason: 'The crystal chamber gets a style of its own, on a saber that has one.' },
  propFile: { capability: 'deliverable', reason: 'Your prop file and its switches go into config.h.' },
  previewOnly: NOT_USED,
  modulation: {
    capability: 'deliverable',
    reason: 'Your live sliders work on the saber.',
  },
};

/**
 * Xenopixel V3 SD card export — real flashable format, but the firmware
 * only supports a small set of effects so the editor's design space is
 * larger than what survives the trip.
 */
const XENOPIXEL_TABLE: KnobTable = {
  presetName: { capability: 'deliverable', reason: 'Follows the number of its folder on the SD card.' },
  fontName: { capability: 'deliverable', reason: 'Each preset has its own sound folder.' },
  trackFile: { capability: 'partial', reason: 'Xenopixel uses fixed track file names per folder.' },
  presetOrder: { capability: 'deliverable', reason: 'The numbered folders keep the order.' },
  variation: { capability: 'dropped-silently', reason: 'Xenopixel has no color shift per preset.' },
  baseColor: { capability: 'deliverable', reason: 'Your exact color is used.' },
  clashColor: { capability: 'dropped-silently', reason: 'Xenopixel V3 has no clash color per preset.' },
  lockupColor: { capability: 'dropped-silently', reason: 'Xenopixel V3 has no lockup color per preset.' },
  blastColor: { capability: 'dropped-silently', reason: 'Xenopixel V3 has no blast color per preset.' },
  style: { capability: 'partial', reason: 'Only the 8 Xeno blade effects (Fire, Steady, Unstable, Rainbow, Candy, Crack, Pulse, Flashing) are supported. KyberStation styles outside this set fall back to Steady.' },
  ignition: { capability: 'partial', reason: 'Mapped to one of Xeno’s 12 ignition styles; KyberStation ignitions outside this set fall back to Standard.' },
  ignitionMs: { capability: 'deliverable', reason: 'Your timing is used.' },
  retraction: { capability: 'dropped-silently', reason: 'Xenopixel V3 has no separate retraction style.' },
  retractionMs: { capability: 'deliverable', reason: 'Your timing is used.' },
  shimmer: { capability: 'dropped-silently', reason: 'Xenopixel has no setting for shimmer.' },
  swingReaction: { capability: 'dropped-silently', reason: 'Xenopixel has no color or brightness reaction to swings.' },
  effectLooks: { capability: 'dropped-silently', reason: 'Xenopixel has its own fixed looks for clash, blast and lockup.' },
  fineTuning: { capability: 'dropped-silently', reason: 'Xenopixel has no settings for noise, waves, blending or tip color.' },
  layers: { capability: 'dropped-silently', reason: 'Xenopixel shows one built-in effect at a time.' },
  reactions: { capability: 'dropped-silently', reason: 'Xenopixel has its own fixed reactions.' },
  phases: { capability: 'dropped-silently', reason: 'Xenopixel shows one look per preset, so only the phase you are editing counts.' },
  matchSound: { capability: 'dropped-silently', reason: 'Xenopixel uses the times you set.' },
  pace: { capability: 'dropped-silently', reason: 'Xenopixel animations have their own pace.' },
  preon: { capability: 'dropped-silently', reason: 'Xenopixel has no preon you can set.' },
  dualMode: { capability: 'dropped-silently', reason: 'Xenopixel has one ignition per preset.' },
  effectPlacement: { capability: 'dropped-silently', reason: 'Xenopixel decides where on the blade an effect lands.' },
  litPart: { capability: 'dropped-silently', reason: 'Xenopixel always lights the whole blade.' },
  otherBlades: { capability: 'dropped-silently', reason: 'Xenopixel presets describe one blade, so the look of the others stays behind.' },
  crystal: { capability: 'dropped-silently', reason: 'Xenopixel presets have no setting for a crystal chamber.' },
  propFile: { capability: 'dropped-silently', reason: 'Xenopixel has its own buttons. Its gestures are on the Buttons & Gestures page.' },
  previewOnly: NOT_USED,
  modulation: { capability: 'dropped-silently', reason: 'Xenopixel has nothing like live sliders.' },
};

/**
 * Optional context that affects deliverability for some targets. Right
 * now only `proffie_runtime` honors it (Phase A vs Phase C). Future:
 * `proffie` could read `validatedBoot: boolean` here so unverified
 * chassis flip to `unknown` capability.
 */
export interface DeliverabilityContext {
  /**
   * proffie_runtime "Use my colors and blade style" toggle (custom-styles
   * mode, historically "Phase C"). Default false = factory blade styles.
   */
  runtimeUseAdvancedVerb?: boolean;
}

/** Firmware runs the routes itself. Old designs can hold one it can't run. */
function routing(config: BladeConfig): KnobTable['modulation'] {
  const stopped = describeRoutes(config as unknown as ExportConfig).filter((route) => !route.live);
  if (stopped.length === 0) return PROFFIE_COMPILE_FLASH_TABLE.modulation;
  return {
    capability: 'partial',
    reason: 'Some of your live sliders can’t run on the saber and are left out. The page Live sliders says which, and why.',
  };
}

/** These stay behind whichever way the design travels. */
function leftInEditor(config: BladeConfig): KnobTable['previewOnly'] {
  const names = previewOnlySettings(config);
  if (names.length === 0) return NOT_USED;
  return { capability: 'dropped-silently', reason: `No saber gets these yet: ${names.join(', ')}.` };
}

function getKnobTable(
  target: BoardId,
  config: BladeConfig,
  ctx?: DeliverabilityContext,
): KnobTable {
  switch (target) {
    case 'proffie_runtime':
      return ctx?.runtimeUseAdvancedVerb
        ? buildProffieRuntimeCustomTable(config)
        : PROFFIE_RUNTIME_PHASE_A_TABLE;
    case 'cfx':
    case 'golden_harvest': return DESIGN_REFERENCE_TABLE;
    case 'proffie': return { ...PROFFIE_COMPILE_FLASH_TABLE, modulation: routing(config) };
    case 'xenopixel': return XENOPIXEL_TABLE;
  }
}

// ─── Public API ───

const ALL_KNOBS: DesignKnob[] = [
  'presetName',
  'fontName',
  'trackFile',
  'presetOrder',
  'variation',
  'baseColor',
  'clashColor',
  'lockupColor',
  'blastColor',
  'style',
  'ignition',
  'ignitionMs',
  'retraction',
  'retractionMs',
  'shimmer',
  'swingReaction',
  'effectLooks',
  'fineTuning',
  'layers',
  'reactions',
  'phases',
  'matchSound',
  'pace',
  'preon',
  'dualMode',
  'effectPlacement',
  'litPart',
  'otherBlades',
  'crystal',
  'propFile',
  'previewOnly',
  'modulation',
];

/**
 * Build a deliverability report for one BladeConfig × export target.
 *
 * The caller can choose to filter `knobs` to only customized ones via
 * `customizedKnobs(config)` for a more focused warning UI. This function
 * always returns the full table so the caller has the option to render
 * either view.
 */
export function getDeliverability(
  config: BladeConfig,
  target: BoardId,
  ctx?: DeliverabilityContext,
): DeliverabilityReport {
  const report = everyKnob(config, target, ctx);
  return { ...report, knobs: withoutUnused(report.knobs) };
}

/** Things a design can do without. Not worth a word when it has none. */
const EXTRAS: ReadonlySet<DesignKnob> = new Set<DesignKnob>([
  'swingReaction', 'effectLooks', 'fineTuning', 'layers', 'reactions', 'phases', 'matchSound', 'pace', 'preon',
  'dualMode', 'effectPlacement', 'litPart', 'otherBlades', 'crystal', 'propFile', 'modulation',
]);

/** The part of a report that is about what these designs really use. */
export function knobsInUse(report: DeliverabilityReport, configs: readonly BladeConfig[]): KnobDeliverability[] {
  const used = new Set(configs.flatMap((c) => [...customizedKnobs(c)]));
  return report.knobs.filter(({ knob }) => !EXTRAS.has(knob) || used.has(knob));
}

/** Preview-only settings are bad news or no news: never list them as carried over. */
const withoutUnused = (knobs: KnobDeliverability[]) =>
  knobs.filter((k) => k.knob !== 'previewOnly' || k.capability !== 'deliverable');

function everyKnob(design: BladeConfig, target: BoardId, ctx?: DeliverabilityContext): DeliverabilityReport {
  const config = wholeDesign(design);
  const table: KnobTable = { ...getKnobTable(target, config, ctx) };
  if (target !== 'cfx' && target !== 'golden_harvest') table.previewOnly = leftInEditor(config);
  // A blade written in code is that code: only firmware can carry it.
  if (config.importedRawCode && (target === 'proffie_runtime' || target === 'xenopixel')) {
    table.style = { capability: 'dropped-silently', reason: 'This blade is written in ProffieOS code, which only runs after flashing firmware. The saber gets a plain blade in its colors.' };
  }
  if (config.importedRawCode && target === 'proffie') table.style = { capability: 'deliverable', reason: 'The code is exported exactly as it is written.' };
  const knobs: KnobDeliverability[] = ALL_KNOBS.map((knob) => ({
    knob,
    capability: table[knob].capability,
    reason: table[knob].reason,
  }));

  const overall = computeOverall(target, knobs);
  const summary = formatSummary(target, overall, knobs, customizedKnobs(config));

  return { target, overall, knobs, summary };
}

function computeOverall(
  target: BoardId,
  knobs: KnobDeliverability[],
): DeliverabilityReport['overall'] {
  if (target === 'cfx' || target === 'golden_harvest') return 'design-only';

  const hasDropped = knobs.some((k) => k.capability === 'dropped-silently');
  const hasPartial = knobs.some((k) => k.capability === 'partial');
  const hasUnknown = knobs.some((k) => k.capability === 'unknown');

  if (hasUnknown) return 'unknown';
  if (hasDropped || hasPartial) return 'partial';
  return 'full';
}

function formatSummary(
  _target: BoardId,
  overall: DeliverabilityReport['overall'],
  knobs: KnobDeliverability[],
  customized: Set<DesignKnob>,
): string {
  if (overall === 'design-only') {
    return 'These are notes, not files your saber can read. Enter the values in the app that came with your saber.';
  }
  if (overall === 'unknown') {
    return 'KyberStation software has not been tried on this saber. Keep a full backup before you install it.';
  }

  const droppedCustomized = knobs.filter(
    (k) =>
      k.capability === 'dropped-silently' && customized.has(k.knob),
  );

  if (overall === 'full') {
    return 'Your whole design reaches this saber.';
  }
  // partial
  if (droppedCustomized.length === 0) {
    return 'Nothing you changed is left out.';
  }
  const labels = droppedCustomized.map((k) => humanizeKnob(k.knob)).join(', ');
  return `Your ${labels} will not reach the saber this way.`;
}

const KNOB_LABELS: Record<DesignKnob, string> = {
  presetName: 'preset name',
  fontName: 'font',
  trackFile: 'track file',
  presetOrder: 'preset order',
  variation: 'variation',
  baseColor: 'base color',
  clashColor: 'clash color',
  lockupColor: 'lockup color',
  blastColor: 'blast color',
  style: 'blade style',
  ignition: 'ignition animation',
  ignitionMs: 'ignition timing',
  retraction: 'retraction animation',
  retractionMs: 'retraction timing',
  shimmer: 'shimmer',
  swingReaction: 'swing reaction',
  effectLooks: 'effect looks',
  fineTuning: 'fine tuning',
  layers: 'layers',
  reactions: 'reactions',
  phases: 'phases',
  matchSound: 'sound matching',
  pace: 'pace',
  preon: 'preon',
  dualMode: 'second ignition',
  effectPlacement: 'effect positions',
  litPart: 'shorter blade',
  otherBlades: 'look of the other blades',
  crystal: 'crystal chamber',
  propFile: 'buttons and gestures',
  previewOnly: 'preview-only settings',
  modulation: 'live sliders',
};

export function humanizeKnob(knob: DesignKnob): string {
  return KNOB_LABELS[knob];
}

// ─── Multi-preset bundles ───

/** Higher = worse for the user. `design-reference` is its own overall mode. */
const CAPABILITY_SEVERITY: Record<DeliverabilityCapability, number> = {
  deliverable: 0,
  unknown: 1,
  partial: 2,
  'design-reference': 3,
  'dropped-silently': 4,
};

const BUNDLE_FALLBACK_CONFIG: BladeConfig = {
  baseColor: { ...DEFAULT_BASELINE.baseColor },
  clashColor: { ...DEFAULT_BASELINE.clashColor },
  lockupColor: { ...DEFAULT_BASELINE.lockupColor },
  blastColor: { ...DEFAULT_BASELINE.blastColor },
  style: DEFAULT_BASELINE.style,
  ignition: DEFAULT_BASELINE.ignition,
  retraction: DEFAULT_BASELINE.retraction,
  ignitionMs: DEFAULT_BASELINE.ignitionMs,
  retractionMs: DEFAULT_BASELINE.retractionMs,
  shimmer: DEFAULT_BASELINE.shimmer,
  ledCount: 144,
};

/**
 * Deliverability for a whole export bundle. In custom-styles mode the
 * runtime table differs per preset (it follows each preset's runtime verb),
 * so every knob reports its WORST capability across the bundle — the panel
 * never claims "transfers" for a knob that some preset drops. When presets
 * disagree, the reason is prefixed with how many presets it applies to.
 */
export function getBundleDeliverability(
  configs: BladeConfig[],
  target: BoardId,
  ctx?: DeliverabilityContext,
): DeliverabilityReport {
  if (configs.length <= 1) {
    return getDeliverability(configs[0] ?? BUNDLE_FALLBACK_CONFIG, target, ctx);
  }
  const reports = configs.map((c) => everyKnob(c, target, ctx));
  const knobs: KnobDeliverability[] = ALL_KNOBS.map((knob, i) => {
    const entries = reports.map((r) => r.knobs[i]!);
    const worst = entries.reduce((a, b) =>
      CAPABILITY_SEVERITY[b.capability] > CAPABILITY_SEVERITY[a.capability] ? b : a,
    );
    const matching = entries.filter((e) => e.capability === worst.capability).length;
    const reason =
      matching === entries.length
        ? worst.reason
        : `${matching} of ${entries.length} presets: ${worst.reason}`;
    return { knob, capability: worst.capability, reason };
  });

  const customized = new Set<DesignKnob>();
  for (const c of configs) {
    for (const k of customizedKnobs(c)) customized.add(k);
  }
  const overall = computeOverall(target, knobs);
  return { target, overall, knobs: withoutUnused(knobs), summary: formatSummary(target, overall, knobs, customized) };
}

// ─── Runtime-preset fidelity badge (CardWriter, custom-styles mode) ───

export interface RuntimeFidelityBadge {
  /** Compact chip text, e.g. "Close match". */
  label: string;
  /** ok = faithful, partial = approximate, warn = colors only. */
  tone: 'ok' | 'partial' | 'warn';
  /** Longer explanation for the chip's tooltip. */
  detail: string;
}

/** Plain-language badge for one preset's runtime-verb mapping. */
export function describeRuntimeFidelity(mapping: RuntimeStyleMapping): RuntimeFidelityBadge {
  switch (mapping.fidelity) {
    case 'faithful':
      return { label: 'Close match', tone: 'ok', detail: mapping.note };
    case 'approximate':
      return {
        label: mapping.verb === 'cycle' ? 'Similar, follows the sound' : 'Similar',
        tone: 'partial',
        detail: mapping.note,
      };
    case 'colors-only':
      return {
        label: 'Colors only: this style needs new software',
        tone: 'warn',
        detail: mapping.note,
      };
  }
}

/** Convenience: map a preset's config and describe the result. */
export function getRuntimeFidelityBadge(config: BladeConfig): RuntimeFidelityBadge {
  return describeRuntimeFidelity(mapBladeConfigToRuntimeStyle(config));
}
