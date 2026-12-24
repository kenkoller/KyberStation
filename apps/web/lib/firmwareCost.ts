// ─── What a design costs in firmware space ───
//
// The numbers come from packages/codegen/src/flashCost.ts; this says what they
// are for: this design, its parts, and the whole saber.

import { bladeStyleCode, flashBase, flashCostOfStyles, flashLimit, flashMargin, looksOf } from '@kyberstation/codegen';
import { byId as hardwareProfileById, otherBladeNumbers, saberBlades, separateBlades, STOCK_PROFFIEBOARD_V3, type SaberBlade, type SaberSetup } from '@kyberstation/hardware-profiles';
import type { BladeConfig, SerializedBinding } from '@kyberstation/engine';
import { propOptions } from './chassisConfig';
import { propChoice, resolveProp } from './propFiles';

type OneBlade = Pick<SaberBlade, 'use' | 'leds'>;
const MAIN_ONLY: readonly OneBlade[] = [{ use: 'main', leds: 0 }];

const codes = new WeakMap<BladeConfig, Map<string, string>>();
function codeOf(config: BladeConfig, { use, leds }: OneBlade, number: number, editMode: boolean): string {
  const known = codes.get(config) ?? new Map<string, string>();
  codes.set(config, known);
  const key = `${use} ${number} ${leds} ${editMode}`;
  let code = known.get(key);
  if (code === undefined) {
    try {
      code = bladeStyleCode(config, use, leds, { comments: false, editMode }, number);
    } catch {
      code = '';
    }
    known.set(key, code);
  }
  return code;
}

/** Bytes these designs add to the firmware together. A saber with more blades has a style for each. */
export function costOfDesigns(designs: readonly BladeConfig[], editMode = false, blades: readonly OneBlade[] = MAIN_ONLY): number {
  const numbers = otherBladeNumbers(blades);
  return flashCostOfStyles(designs.flatMap((d) => blades.map((b, i) => codeOf(d, { ...b, leds: b.leds || d.ledCount }, numbers[i]!, editMode))));
}

const alone = (look: BladeConfig): BladeConfig => (look.otherBlades ? { ...look, otherBlades: undefined } : look);

/** Bytes something in the look of one blade adds: the look as it is, less the look without it. */
export const costOfPart = (look: BladeConfig, without: BladeConfig, editMode = false): number =>
  costOfDesigns([alone(look)], editMode) - costOfDesigns([alone(without)], editMode);

export const withoutLayer = (c: BladeConfig, id: string): BladeConfig => ({ ...c, layers: c.layers?.filter((l) => l.id !== id) });
export const withoutReaction = (c: BladeConfig, id: string): BladeConfig => ({ ...c, reactions: c.reactions?.filter((r) => r.id !== id) });
export const routesOf = (c: BladeConfig): readonly SerializedBinding[] =>
  (c.modulation as { bindings?: readonly SerializedBinding[] } | undefined)?.bindings ?? [];
export const withoutRoute = (c: BladeConfig, id: string): BladeConfig => ({
  ...c,
  modulation: { version: 1, bindings: routesOf(c).filter((b) => b.id !== id) } as BladeConfig['modulation'],
});

export interface Chassis {
  hardwareProfileId?: string;
  /** The board name of a saber profile, such as `Proffie V2`. */
  boardName?: string;
  /** The hilt has a screen. */
  screen?: boolean;
  /** The saber's blades, when it has more than one. */
  setup?: SaberSetup;
}

export interface FirmwareSpace {
  /** ProffieOS itself, with this prop file. */
  base: number;
  /** All designs. */
  styles: number;
  /** Give or take. */
  margin: number;
  limit: number;
  /** Sure to be too much, or too close to say. */
  verdict: 'fits' | 'close' | 'over';
}

/**
 * Bytes for a blade the owner added, besides its style. From the `saber-` builds
 * of scripts/compile-check on 2026-12-24: 1400 to 3000 for one, 3500 to 4200 for two.
 */
const ADDED_BLADE = 1900;
const ADDED_BLADE_MARGIN = 1100;

/** The blades a style is written for. Undefined: the main one is all there is. */
function bladesOf({ hardwareProfileId, setup }: Chassis): SaberBlade[] | undefined {
  if (hardwareProfileId === 'custom-paste') return undefined;
  const profile = (hardwareProfileId && hardwareProfileById(hardwareProfileId)) || STOCK_PROFFIEBOARD_V3;
  const blades = saberBlades(profile, setup);
  return blades.length > 1 ? blades : undefined;
}

export function firmwareSpace(designs: readonly BladeConfig[], current: BladeConfig, chassis: Chassis, editMode = false): FirmwareSpace {
  const profile = chassis.hardwareProfileId ? hardwareProfileById(chassis.hardwareProfileId) : undefined;
  const boardV2 = profile ? profile.boardId === 'proffieboard-v2' : /V2|Lite|Clone/.test(chassis.boardName ?? '');
  const { prop } = resolveProp(propChoice(current), profile);
  const defines = propOptions({ ...propChoice(current), screen: chassis.screen }, profile, editMode).fett263Defines ?? [];
  // Without a chassis the export takes the stock board's settings.
  const blades = bladesOf(chassis);
  const added = blades ? blades.length - (profile ?? STOCK_PROFFIEBOARD_V3).blades.length : 0;
  const base = flashBase({ profileId: profile?.id, propId: prop?.id, defines, boardV2 }) + added * ADDED_BLADE;
  const limit = flashLimit(boardV2);
  const styles = costOfDesigns(designs, editMode, blades);
  const others = separateBlades(chassis.setup?.layout);
  const margin = flashMargin(styles, designs.some((d) => looksOf(d, others).some((look) => look.importedRawCode))) + added * ADDED_BLADE_MARGIN;
  const total = base + styles;
  return {
    base, styles, margin, limit,
    verdict: total - margin > limit ? 'over' : total + margin > limit ? 'close' : 'fits',
  };
}

/** What each design adds to the others. */
export function costOfEach(designs: readonly BladeConfig[], chassis: Chassis, editMode = false): number[] {
  const cost = (list: readonly BladeConfig[]) => costOfDesigns(list, editMode, bladesOf(chassis));
  const all = cost(designs);
  return designs.map((_, i) => all - cost(designs.filter((__, other) => other !== i)));
}

/** `12 KB`, or `0.6 KB` for something small. */
export function kilobytes(bytes: number): string {
  const kb = bytes / 1000;
  if (Math.abs(kb) < 0.05) return '0 KB';
  return `${Math.abs(kb) < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
}
