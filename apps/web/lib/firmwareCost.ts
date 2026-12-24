// ─── What a design costs in firmware space ───
//
// The numbers come from packages/codegen/src/flashCost.ts; this says what they
// are for: this design, its parts, and the whole saber.

import { flashBase, flashCostOfStyles, flashLimit, flashMargin, generateStyleCode } from '@kyberstation/codegen';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import type { BladeConfig, SerializedBinding } from '@kyberstation/engine';
import { propOptions } from './chassisConfig';
import { propChoice, resolveProp } from './propFiles';

const plainCodes = new WeakMap<BladeConfig, string>();
const editCodes = new WeakMap<BladeConfig, string>();
function codeOf(config: BladeConfig, editMode: boolean): string {
  const codes = editMode ? editCodes : plainCodes;
  let code = codes.get(config);
  if (code === undefined) {
    try {
      code = generateStyleCode(config, { comments: false, editMode });
    } catch {
      code = '';
    }
    codes.set(config, code);
  }
  return code;
}

/** Bytes these designs add to the firmware together. */
export const costOfDesigns = (designs: readonly BladeConfig[], editMode = false): number =>
  flashCostOfStyles(designs.map((d) => codeOf(d, editMode)));

/** Bytes something in a design adds: the design as it is, less the design without it. */
export const costOfPart = (design: BladeConfig, without: BladeConfig, editMode = false): number =>
  costOfDesigns([design], editMode) - costOfDesigns([without], editMode);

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
  /** What each design adds to the others. */
  each: number[];
}

export function firmwareSpace(designs: readonly BladeConfig[], current: BladeConfig, chassis: Chassis, editMode = false): FirmwareSpace {
  const profile = chassis.hardwareProfileId ? hardwareProfileById(chassis.hardwareProfileId) : undefined;
  const boardV2 = profile ? profile.boardId === 'proffieboard-v2' : /V2|Lite|Clone/.test(chassis.boardName ?? '');
  const { prop } = resolveProp(propChoice(current), profile);
  const defines = propOptions({ ...propChoice(current), screen: chassis.screen }, profile, editMode).fett263Defines ?? [];
  // Without a chassis the export takes the stock board's settings.
  const base = flashBase({ profileId: profile?.id, propId: prop?.id, defines, boardV2 });
  const limit = flashLimit(boardV2);
  const cost = (list: readonly BladeConfig[]) => costOfDesigns(list, editMode);
  const styles = cost(designs);
  const margin = flashMargin(styles, designs.some((d) => d.importedRawCode));
  const total = base + styles;
  return {
    base, styles, margin, limit,
    verdict: total - margin > limit ? 'over' : total + margin > limit ? 'close' : 'fits',
    each: designs.map((_, i) => styles - cost(designs.filter((__, other) => other !== i))),
  };
}

/** `12 KB`, or `0.6 KB` for something small. */
export function kilobytes(bytes: number): string {
  const kb = bytes / 1000;
  if (Math.abs(kb) < 0.05) return '0 KB';
  return `${Math.abs(kb) < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
}
