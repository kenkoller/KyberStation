// ─── Canonical Ignition / Retraction ↔ Tr* Transition Map ───
//
// Single source of truth for mapping KyberStation ignition/retraction IDs
// onto ProffieOS `Tr*<>` transition templates, both forward (Config → AST)
// and inverse (AST → Config). Replaces the previously-duplicated switch
// statements in ASTBuilder.ts (lines 399-459) and the inverted inverse in
// ConfigReconstructor.ts:141-148.
//
// Unknown ids fall through to the standard wipe.

import { atPace, bendParts, findPace, POWERS, type CurvePoints, type Easing, type Pace, type PaceShape } from './pace.js';
import { findByParts, recognize, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS, type SignatureTransition } from './signatureTransitions.js';
import { lengthOf } from './soundMatch.js';
import type { StyleNode } from './types.js';

// ─── Local AST node helpers (mirror of those in ASTBuilder.ts) ───
// Duplicated rather than imported to keep this module self-contained and
// cheap to import from parser/ConfigReconstructor.ts.

function intNode(value: number): StyleNode {
  return { type: 'integer', name: String(Math.round(value)), args: [] };
}

function tr(name: string, ...args: StyleNode[]): StyleNode {
  return { type: 'transition', name, args };
}

function raw(name: string): StyleNode {
  return { type: 'raw', name, args: [] };
}

function fn(name: string, ...args: StyleNode[]): StyleNode {
  return { type: 'function', name, args };
}

/** `AlphaL<Black, F>`: the blade, darkened where F says so. */
function darkenedBy(f: StyleNode): StyleNode {
  return { type: 'template', name: 'AlphaL', args: [raw('Black'), f] };
}

/** Blade lit from the hilt up to `fraction`, dark beyond it. */
function litUpTo(fraction: number): StyleNode {
  const pos = Math.round(fraction * 32768);
  return darkenedBy(fn('SmoothStep', fn('Int', intNode(pos)), fn('Int', intNode(0))));
}

/** Blade with a random `chance` (0-1) of its LEDs dark in every frame. */
function withDropouts(chance: number): StyleNode {
  const limit = Math.round(chance * 32768);
  return darkenedBy(fn('IsLessThan', raw('RandomPerLEDF'), fn('Int', intNode(limit))));
}

/**
 * Hilt → tip in `steps` equal jumps. Each wipe ends on a blade lit a step
 * further, so nothing that is lit goes dark again.
 */
function steppedWipe(ms: number, steps: number): StyleNode {
  const args: StyleNode[] = [];
  for (let i = 1; i <= steps; i++) {
    args.push(tr('TrWipe', intNode(Math.round(ms / steps))));
    if (i < steps) args.push(litUpTo(i / steps));
  }
  return tr('TrConcat', ...args);
}

function isSteppedWipe(n: StyleNode, steps: number): boolean {
  return (
    n.name === 'TrConcat' &&
    n.args.length === steps * 2 - 1 &&
    n.args.every((a, i) => (i % 2 === 0 ? isWipe(a) : a.name === 'AlphaL'))
  );
}

/** Sum of the ms of a TrConcat's transitions at the given arg indices. */
function sumMs(n: StyleNode, ...indices: number[]): number | null {
  let total = 0;
  for (const i of indices) {
    const ms = extractInt(n.args[i]?.args[0]);
    if (ms === null) return null;
    total += ms;
  }
  return total;
}

function isConcatOf(n: StyleNode, ...names: string[]): boolean {
  return (
    n.name === 'TrConcat' &&
    n.args.length === names.length &&
    names.every((name, i) => n.args[i]?.name === name)
  );
}

// ─── Helpers for the inverse direction ───

function extractInt(node: StyleNode | undefined): number | null {
  if (!node) return null;
  // Emitter-produced bare integer: { type: 'integer', name: '<number>', args: [] }
  // Parser-produced integer literal: { type: 'integer', name: 'Int', args: [raw('<number>')] }
  // Parser-produced Int<123> wrapper: { type: 'function', name: 'Int', args: [...] }
  // Raw literal (from parser recursion): { type: 'raw', name: '<number>', args: [] }
  if (node.args.length > 0 && (node.name === 'Int' || node.name === 'IntArg')) {
    return extractInt(node.args[0]);
  }
  if (node.type === 'integer' || node.type === 'raw') {
    const n = Number(node.name);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// ─── Wipe-shape predicates ───
//
// ProffieOS 7.12 `transitions/wipe.h`: TrWipe grows color B from the hilt to
// the tip; TrWipeIn runs tip → hilt. `transitions/center_wipe.h`:
// TrCenterWipe grows from the center out; TrCenterWipeIn from both ends
// toward the center. In `InOutTrL<IGNITION, RETRACTION>` the ignition runs
// off → blade and the retraction blade → off, so a hilt-first ignition is
// TrWipe and a tip-first retraction is TrWipeIn.
//
// Until 2026-09 KyberStation emitted TrWipeIn / TrCenterWipeIn in the
// ignition slot, which ignites from the tip (or from both ends) on real
// hardware. Ignition matchers accept both directions so configs exported
// before the fix still import to the same ids.

function isWipe(n?: StyleNode): boolean {
  return !!n && (n.name === 'TrWipe' || n.name === 'TrWipeX');
}

function isWipeIn(n?: StyleNode): boolean {
  return !!n && (n.name === 'TrWipeIn' || n.name === 'TrWipeInX');
}

function isAnyWipe(n?: StyleNode): boolean {
  return isWipe(n) || isWipeIn(n);
}

/** `TrWipeX<Scale<SwingSpeed<…>, Int<slow>, Int<fast>>>`, what `swing` emits. */
function isSwingWipe(n?: StyleNode): boolean {
  const ms = n?.args[0];
  return n?.name === 'TrWipeX' && ms?.name === 'Scale' && ms.args[0]?.name === 'SwingSpeed';
}

function isCenterWipe(n?: StyleNode): boolean {
  return !!n && (n.name === 'TrCenterWipe' || n.name === 'TrCenterWipeX');
}

function isCenterWipeIn(n?: StyleNode): boolean {
  return !!n && (n.name === 'TrCenterWipeIn' || n.name === 'TrCenterWipeInX');
}

// ─── Shapes exported before 2026-12 ───
// TrConcat without intermediate colors. No longer emitted, still imported.

function isLegacyGlitch(n: StyleNode): boolean {
  return (
    n.name === 'TrConcat' &&
    n.args.length === 3 &&
    n.args[0]?.name === 'TrFade' &&
    n.args[1]?.name === 'TrDelay' &&
    isAnyWipe(n.args[2])
  );
}

function isLegacyFlashFill(n: StyleNode): boolean {
  return (
    n.name === 'TrConcat' &&
    n.args.length === 2 &&
    n.args[0]?.name === 'TrInstant' &&
    isAnyWipe(n.args[1])
  );
}

function isLegacySwing(n: StyleNode): boolean {
  return (
    n.name === 'TrConcat' &&
    n.args.length === 2 &&
    n.args[0]?.name === 'TrFade' &&
    isAnyWipe(n.args[1])
  );
}

/** `ms` recovered from a transition that carries `ms / parts`. */
function scaleMs(node: StyleNode | undefined, parts: number): number | null {
  const ms = extractInt(node?.args[0]);
  return ms === null ? null : ms * parts;
}

// ─── Map Entry Shape ───

export type TransitionKind = 'ignition' | 'retraction' | 'both';

export interface TransitionMapping {
  /** KyberStation ID (matches BladeConfig.ignition / BladeConfig.retraction). */
  id: string;
  kind: TransitionKind;
  /** Forward: ms → AST node for this transition. */
  buildAST: (ms: number) => StyleNode;
  /** Inverse: does this AST node match the forward emission of this ID? */
  matches: (node: StyleNode) => boolean;
  /** Inverse: recover the ms value from an emitted node. */
  extractMs: (node: StyleNode) => number | null;
  /**
   * When multiple IDs emit the same shape (e.g. 'wipe' is a UI alias for
   * 'scroll' in ignition; 'shatter' is a visual alias for 'fadeout' in
   * retraction), the non-canonical aliases set `preferForInverse: false` so
   * the inverse lookup skips them and the canonical ID is recovered.
   */
  preferForInverse?: boolean;
  /**
   * Set when it can run at another pace (`pace.ts`): where its light goes,
   * 'time' when only its time can be bent, or 'parts' when that goes part by
   * part. The last two can't bounce. The others have a pace of their own.
   */
  pace?: PaceShape | 'time' | 'parts';
}

// ─── Canonical Mappings ───
//
// Forward behaviour (directions per the wipe-shape note above; every entry
// matches the direction its engine class draws in the editor):
//   standard (ign)    → TrWipe<ms>              hilt → tip
//   standard (ret)    → TrWipeIn<ms>            tip → hilt
//   scroll   (ign)    → TrWipe<ms>              engine draws it like standard
//   scroll   (ret)    → TrWipeIn<ms>
//   wipe     (ign)    → TrWipe<ms>              -- alias of standard
//   spark    (ign)    → TrWipeSparkTip<White, ms>
//   center   (ign)    → TrCenterWipe<ms>        center → ends
//   center   (ret)    → TrCenterWipeIn<ms>      ends → center
//   fadeout  (ret)    → TrFade<ms>
//   shatter  (ret)    → TrFade<ms>              -- alias of fadeout
//   stutter / glitch / swing / crackle / pulse-wave / hyperspace /
//   flash-fill / flickerOut / drain → see their entries.
//
// TrConcat: `TrConcat<A, B>` runs A off → blade and then B off → blade
// AGAIN, so the blade blanks and re-ignites in the middle. Between two
// transitions there must be a color: what A ends on and B starts from
// (`transitions/concat.h`). Exports before 2026-12 lacked it; their shapes
// still import (the `legacy` matchers below).

/** Signature transitions match exactly what they export, so they go first. */
const signature = (kind: TransitionKind) => (own: SignatureTransition): TransitionMapping => ({
  id: own.id,
  kind,
  buildAST: own.build,
  matches: (n) => recognize(own, n) !== null,
  extractMs: (n) => recognize(own, n),
  ...(own.paced && { pace: 'parts' as const }),
});

export const TRANSITION_MAPPINGS: TransitionMapping[] = [
  ...SIGNATURE_IGNITIONS.map(signature('ignition')),
  ...SIGNATURE_RETRACTIONS.map(signature('retraction')),
  {
    id: 'standard',
    kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: (n) => isAnyWipe(n) && !isSwingWipe(n),
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'standard',
    kind: 'retraction',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipeIn', intNode(ms)),
    matches: isWipeIn,
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'scroll',
    kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: isWipe,
    extractMs: (n) => extractInt(n.args[0]),
    // Same ProffieOS output as 'standard' (ScrollIgnition draws exactly
    // like StandardIgnition), so the inverse resolves TrWipe to 'standard'.
    preferForInverse: false,
  },
  {
    id: 'scroll',
    kind: 'retraction',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipeIn', intNode(ms)),
    // Exports before 2026-09 emitted TrWipe for scroll retraction; keep
    // importing that shape as 'scroll'. New exports import as 'standard'.
    matches: isWipe,
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'wipe',
    kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: isWipe,
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: false, // alias — inverse lookup picks 'standard'
  },
  {
    id: 'spark',
    kind: 'ignition',
    pace: 'time',
    buildAST: (ms) => tr('TrWipeSparkTip', raw('White'), intNode(ms)),
    matches: (n) =>
      n.name === 'TrWipeSparkTip' || n.name === 'TrWipeSparkTipX',
    extractMs: (n) => extractInt(n.args[n.args.length - 1]),
    preferForInverse: true,
  },
  {
    id: 'center',
    kind: 'ignition',
    pace: 'center',
    buildAST: (ms) => tr('TrCenterWipe', intNode(ms)),
    matches: (n) => isCenterWipe(n) || isCenterWipeIn(n),
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'center',
    kind: 'retraction',
    pace: 'center',
    buildAST: (ms) => tr('TrCenterWipeIn', intNode(ms)),
    matches: isCenterWipeIn,
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'fadeout',
    kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: (n) => n.name === 'TrFade' || n.name === 'TrFadeX',
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: true,
  },
  {
    id: 'shatter',
    kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: (n) => n.name === 'TrFade' || n.name === 'TrFadeX',
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: false, // alias — inverse lookup should pick 'fadeout'
  },
  // stutter: a hilt → tip wipe that catches twice on the way.
  {
    id: 'stutter',
    kind: 'ignition',
    buildAST: (ms) => steppedWipe(ms, 3),
    matches: (n) => isSteppedWipe(n, 3) || isConcatOf(n, 'TrWipe', 'TrDelay', 'TrWipe'),
    // Both shapes start with a wipe of ms/3.
    extractMs: (n) => scaleMs(n.args[0], 3),
    preferForInverse: true,
  },
  // glitch: a hilt → tip wipe with 3% of the LEDs dropping out at random
  // (GlitchIgnition's default density), clean once it reaches the tip.
  {
    id: 'glitch',
    kind: 'ignition',
    pace: 'time',
    buildAST: (ms) =>
      tr('TrConcat', tr('TrWipe', intNode(ms)), withDropouts(0.03), raw('TrInstant')),
    matches: (n) =>
      isConcatOf(n, 'TrWipe', 'AlphaL', 'TrInstant') || isLegacyGlitch(n),
    extractMs: (n) => (isLegacyGlitch(n) ? scaleMs(n.args[0], 4) : sumMs(n, 0)),
    preferForInverse: true,
  },

  // ─── High-confidence additions (v0.2.1) ───
  //
  // stab: center-out burst → TrCenterWipe.
  {
    id: 'stab',
    kind: 'ignition',
    pace: 'center',
    buildAST: (ms) => tr('TrCenterWipe', intNode(ms)),
    // `center` also emits TrCenterWipe<ms>, so this entry has
    // preferForInverse: false — the inverse picks 'center' as canonical.
    // To round-trip 'stab' cleanly we'd need a distinct AST shape; for now
    // stab→center on import is accepted lossy behaviour (documented).
    matches: (n) => isCenterWipe(n) || isCenterWipeIn(n),
    extractMs: (n) => extractInt(n.args[0]),
    preferForInverse: false,
  },

  // flash-fill: the whole blade flashes for 8% of the time, then a hilt →
  // tip wipe over the dark blade (FlashFillIgnition's two phases).
  {
    id: 'flash-fill',
    kind: 'ignition',
    buildAST: (ms) => {
      const flash = Math.round(ms * 0.08);
      return tr(
        'TrConcat',
        raw('TrInstant'),
        raw('White'),
        tr('TrDelay', intNode(flash)),
        raw('Black'),
        tr('TrWipe', intNode(ms - flash)),
      );
    },
    matches: (n) =>
      isConcatOf(n, 'TrInstant', 'White', 'TrDelay', 'Black', 'TrWipe') || isLegacyFlashFill(n),
    extractMs: (n) => (isLegacyFlashFill(n) ? sumMs(n, 1) : sumMs(n, 2, 4)),
    preferForInverse: true,
  },

  // implode: retraction inward → TrCenterWipeIn used in retraction context.
  {
    id: 'implode',
    kind: 'retraction',
    pace: 'center',
    buildAST: (ms) => tr('TrCenterWipeIn', intNode(ms)),
    matches: (n) =>
      n.name === 'TrCenterWipeIn' || n.name === 'TrCenterWipeInX',
    extractMs: (n) => extractInt(n.args[0]),
    // Like stab vs center, implode collides with 'center' retraction.
    // Keep 'center' as the canonical inverse.
    preferForInverse: false,
  },

  // ─── Medium-confidence additions (v0.2.1) ───
  //
  // swing: a hilt → tip wipe, up to 1.4x faster when ignited mid-swing
  // (SwingIgnition's speed boost).
  {
    id: 'swing',
    kind: 'ignition',
    pace: 'time',
    buildAST: (ms) =>
      tr(
        'TrWipeX',
        fn(
          'Scale',
          fn('SwingSpeed', intNode(400)),
          fn('Int', intNode(ms)),
          fn('Int', intNode(Math.round(ms / 1.4))),
        ),
      ),
    matches: (n) => isSwingWipe(n) || isLegacySwing(n),
    extractMs: (n) => (isLegacySwing(n) ? scaleMs(n.args[0], 5) : extractInt(n.args[0]?.args[1])),
    preferForInverse: true,
  },

  // crackle: the whole blade comes up crackling, a quarter of the LEDs
  // dropping out at random, and turns solid at 80% (CrackleIgnition).
  {
    id: 'crackle',
    kind: 'ignition',
    buildAST: (ms) => {
      const crackle = Math.round(ms * 0.8);
      return tr(
        'TrConcat',
        tr('TrFade', intNode(crackle)),
        withDropouts(0.25),
        tr('TrFade', intNode(ms - crackle)),
      );
    },
    matches: (n) => isConcatOf(n, 'TrFade', 'AlphaL', 'TrFade'),
    extractMs: (n) => sumMs(n, 0, 2),
    preferForInverse: true,
  },

  // pulse-wave: four waves from the hilt, each a quarter blade further.
  {
    id: 'pulse-wave',
    kind: 'ignition',
    buildAST: (ms) => steppedWipe(ms, 4),
    matches: (n) =>
      isSteppedWipe(n, 4) ||
      (n.name === 'TrConcat' &&
        n.args.length === 5 &&
        n.args.every((a, i) => (i % 2 === 0 ? isAnyWipe(a) : a.name === 'TrDelay'))),
    // Both shapes start with a wipe of ms/4.
    extractMs: (n) => scaleMs(n.args[0], 4),
    preferForInverse: true,
  },

  // hyperspace: dark charge-up (20%), a white-tipped streak that leaves a
  // half-bright trail (50%), then a wipe to full (30%), as in
  // HyperspaceIgnition. The charge's two-pixel glow at the hilt is left out.
  {
    id: 'hyperspace',
    kind: 'ignition',
    buildAST: (ms) => {
      const charge = Math.round(ms * 0.2);
      const streak = Math.round(ms * 0.5);
      return tr(
        'TrConcat',
        tr('TrDelay', intNode(charge)),
        raw('Black'),
        tr('TrWipeSparkTip', raw('White'), intNode(streak)),
        darkenedBy(fn('Int', intNode(16384))),
        tr('TrWipe', intNode(ms - charge - streak)),
      );
    },
    matches: (n) => isConcatOf(n, 'TrDelay', 'Black', 'TrWipeSparkTip', 'AlphaL', 'TrWipe'),
    extractMs: (n) => {
      const ends = sumMs(n, 0, 4);
      const streak = extractInt(n.args[2]?.args[1]);
      return ends === null || streak === null ? null : ends + streak;
    },
    preferForInverse: true,
  },

  // ─── Low-confidence fallbacks (v0.2.1) ───
  //
  // These ignition/retraction IDs animate in-engine but don't have a clean
  // OS7 `Tr*` equivalent. They emit a sensible neutral transition so
  // exported code compiles and animates; round-trip is lossy for these.
  // Tracked for a follow-up sprint that adds new Tr* templates (TrSpiral,
  // TrRadialExpand, TrDissolveRandom, etc.).

  { id: 'twist',      kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'fracture',   kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'drip-up',    kind: 'ignition',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'summon',     kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'seismic',    kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },

  // Retractions. dissolve / unravel / evaporate get neutral fades.
  //
  // flickerOut: the blade starts to flicker (15%), then dies tip → hilt
  // while flickering (FlickerOutRetraction).
  { id: 'flickerOut', kind: 'retraction',
    buildAST: (ms) => {
      const flicker = Math.round(ms * 0.15);
      return tr(
        'TrConcat',
        tr('TrFade', intNode(flicker)),
        withDropouts(0.25),
        tr('TrWipeIn', intNode(ms - flicker)),
      );
    },
    matches: (n) =>
      isConcatOf(n, 'TrFade', 'AlphaL', 'TrWipeIn') || isConcatOf(n, 'TrFade', 'TrFade'),
    extractMs: (n) => sumMs(n, 0, n.args.length - 1),
    preferForInverse: true },

  // drain: hilt → tip, the hilt goes dark first (DrainRetraction). A bare
  // TrWipe would import as 'scroll', which is what old exports meant by it.
  { id: 'drain',      kind: 'retraction',
    pace: 'hilt first',
    buildAST: (ms) =>
      tr('TrConcat', tr('TrWipe', intNode(ms)), raw('Black'), raw('TrInstant')),
    matches: (n) => isConcatOf(n, 'TrWipe', 'Black', 'TrInstant'),
    extractMs: (n) => sumMs(n, 0),
    preferForInverse: true },

  // spaghettify: no color needed before the TrInstant, the fade is over.
  { id: 'spaghettify', kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) =>
      tr('TrConcat', tr('TrFade', intNode(Math.round((ms * 90) / 100))), raw('TrInstant')),
    matches: (n) =>
      n.name === 'TrConcat' && n.args.length === 2 &&
      n.args[0]?.name === 'TrFade' && n.args[1]?.name === 'TrInstant',
    extractMs: (n) => {
      const a = extractInt(n.args[0]?.args[0]);
      return a === null ? null : Math.round((a * 100) / 90);
    },
    preferForInverse: true },

  // custom-curve: the standard wipe, at the pace the user draws.
  { id: 'custom-curve', kind: 'ignition',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipe', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'custom-curve', kind: 'retraction',
    pace: 'hilt',
    buildAST: (ms) => tr('TrWipeIn', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },

  { id: 'dissolve',   kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'unravel',    kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
  { id: 'evaporate',  kind: 'retraction',
    pace: 'whole',
    buildAST: (ms) => tr('TrFade', intNode(ms)),
    matches: () => false, extractMs: () => null, preferForInverse: false },
];

// ─── Public API ───

type Direction = 'ignition' | 'retraction';
export const CUSTOM_CURVE = 'custom-curve';

const entryOf = (id: string, kind: Direction) =>
  TRANSITION_MAPPINGS.find((m) => m.id === id && (m.kind === kind || m.kind === 'both'));

/** Whether an ignition or retraction can run at another pace, and bounce. */
export function takesPace(id: string, kind: Direction): { any: boolean; bounce: boolean } {
  const pace = entryOf(id, kind)?.pace;
  const any = pace !== undefined && id !== CUSTOM_CURVE;
  return { any, bounce: any && pace !== 'time' && pace !== 'parts' };
}

function fromID(id: string, kind: Direction, ms: number, pace: Pace | null): StyleNode {
  // Unknown ids fall through to `standard`.
  const entry = entryOf(id, kind) ?? entryOf('standard', kind)!;
  const even = entry.buildAST(ms);
  if (!pace || !entry.pace) return even;
  if (entry.pace === 'parts') {
    return pace.kind === 'bounce' ? even : bendParts(entry.buildAST, pace.kind === 'steps' ? pace.closest : pace, ms);
  }
  const effect = kind === 'ignition' ? 'EFFECT_IGNITION' : 'EFFECT_RETRACTION';
  return atPace(even, pace, entry.pace === 'time' ? null : entry.pace, effect, ms);
}

/** Forward: Config.ignition string → AST transition node. */
export const ignitionFromID = (id: string, ms: number, pace: Pace | null = null): StyleNode => fromID(id, 'ignition', ms, pace);

/** Forward: Config.retraction string → AST transition node. */
export const retractionFromID = (id: string, ms: number, pace: Pace | null = null): StyleNode => fromID(id, 'retraction', ms, pace);

export interface FoundTransition {
  id: string;
  ms: number | null;
  /** Only when it isn't even. */
  easing?: Easing;
  /** For 'custom-curve'. */
  curve?: CurvePoints;
}

const SIGNATURES = new Set([...SIGNATURE_IGNITIONS, ...SIGNATURE_RETRACTIONS].map((s) => s.id));

/** A signature transition at one of the named paces. At any other, only which one and how long. */
function fromParts(node: StyleNode, kind: Direction): FoundTransition | null {
  const own = findByParts(kind === 'ignition' ? SIGNATURE_IGNITIONS : SIGNATURE_RETRACTIONS, node);
  if (!own) return null;
  for (const [name, [start, end]] of Object.entries(POWERS)) {
    const ms = recognize({ id: own.id, build: (ms) => bendParts(own.build, { start, end }, ms) }, node);
    if (ms !== null) return { id: own.id, ms, easing: { type: 'preset', name } };
  }
  return { id: own.id, ms: lengthOf(node) };
}

function fromAST(node: StyleNode, kind: Direction): FoundTransition | null {
  const find = (n: StyleNode) =>
    TRANSITION_MAPPINGS.find((m) => (m.kind === kind || m.kind === 'both') && m.preferForInverse !== false && m.matches(n));
  const entry = find(node);
  const plain = entry ? { id: entry.id, ms: entry.extractMs(node) } : null;
  if (entry && SIGNATURES.has(entry.id)) return plain;
  const paced = fromParts(node, kind);
  if (paced) return paced;
  const found = findPace(node, kind === 'ignition' ? 'EFFECT_IGNITION' : 'EFFECT_RETRACTION');
  if (!found) return plain;

  const { even, name, curve } = found;
  // The first of its shape stands for all: they export the same code.
  const id = typeof even === 'string'
    ? TRANSITION_MAPPINGS.find((m) => m.kind === kind && m.pace === even)!.id
    : find(even)?.id;
  if (!id) return plain;
  // Some have a time that isn't all in the part that is bent.
  const ms = typeof even === 'string' ? found.ms : find(even)!.extractMs(even) ?? found.ms;
  if (name) return { id, ms, easing: { type: 'preset', name } };
  if (id === 'standard') return { id: CUSTOM_CURVE, ms, curve };
  return { id, ms, easing: { type: 'cubic-bezier', controlPoints: curve! } };
}

/**
 * Inverse: AST transition node → { id, ms, pace } for ignition.
 * Returns null if no mapping matches.
 */
export const ignitionFromAST = (node: StyleNode): FoundTransition | null => fromAST(node, 'ignition');

/**
 * Inverse: AST transition node → { id, ms, pace } for retraction.
 * Returns null if no mapping matches.
 */
export const retractionFromAST = (node: StyleNode): FoundTransition | null => fromAST(node, 'retraction');
