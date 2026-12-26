// ─── How much firmware space styles take ───
//
// An estimate, not a compile. Every number comes from real ARM builds of
// ProffieOS 7.12 (scripts/flash-cost: measure.mjs builds, fit.mjs works the
// numbers out and checks them on builds it never used).
//
// The compiler writes code once for each different use of a template, and the
// parts that all uses of a template share once per firmware. So the cost of a
// design depends on what else is on the saber, and an estimate is always for a
// whole list of styles.

import { checkCode, codeTemplate, type CodeNode } from './liveCode/check.js';
import { FLASH_MODEL } from './flashCostModel.js';

export interface FlashParts {
  /** Different styles. The same style twice costs nothing more. */
  styles: number;
  /** For each template: how many different uses there are of it. */
  uses: Map<string, number>;
  /** Numbers of pictures in the air, four bytes each. A picture is kept once, however many styles show it. */
  pictures: number;
}

const known = new Map<string, ReadonlyMap<string, string>>();
const MOST_KNOWN = 200;

/** The different template uses in one style: how each is written, without the layout, and its template. */
function usesIn(code: string): ReadonlyMap<string, string> {
  const before = known.get(code);
  if (before) return before;
  const found = new Map<string, string>();
  const visit = (node: CodeNode): string => {
    if (/^-?\d/.test(node.name)) return node.name;
    const inner = node.args.map(visit).join();
    const text = node.open === undefined ? node.name : `${node.name}<${inner}>`;
    if (codeTemplate(node.name)) found.set(text, node.name);
    return text;
  };
  const { root } = checkCode(code);
  if (root) visit(root);
  if (known.size >= MOST_KNOWN) known.clear();
  known.set(code, found);
  return found;
}

export function flashParts(codes: readonly string[]): FlashParts {
  const different = new Set(codes.map((text) => text.replace(/\/\/[^\n]*|\s+/g, '')));
  const seen = new Set<string>();
  const uses = new Map<string, number>();
  let pictures = 0;
  for (const code of different) {
    for (const [text, name] of usesIn(code)) {
      if (seen.has(text)) continue;
      seen.add(text);
      uses.set(name, (uses.get(name) ?? 0) + 1);
      if (name === 'AirPicture') pictures += text.split(',').length - 3;
    }
  }
  return { styles: different.size, uses, pictures };
}

/** Bytes a list of styles adds to the firmware. */
export function flashCostOfStyles(codes: readonly string[]): number {
  if (codes.length === 0) return 0;
  const { styles, uses, pictures } = flashParts(codes);
  let bytes = FLASH_MODEL.first + styles * FLASH_MODEL.perStyle + pictures * 4;
  for (const [name, count] of uses) {
    const [once, each] = FLASH_MODEL.templates[name] ?? FLASH_MODEL.unknown;
    bytes += once + each * count;
  }
  return Math.max(0, Math.round(bytes));
}

export interface FlashBase {
  /** A chassis profile id. Unknown ones count as a stock board. */
  profileId?: string;
  /** The prop file's id. */
  propId?: string;
  /** Every prop define in config.h. Left out: those the chassis comes with. */
  defines?: readonly string[];
  boardV2?: boolean;
}

const nameOf = (define: string): string => define.trim().split(/\s/)[0]!;

/** Bytes of ProffieOS itself, without a style, for this chassis, prop file and its switches. */
export function flashBase({ profileId, propId, defines, boardV2 }: FlashBase): number {
  const { chassis, props, switches, v2, stock } = FLASH_MODEL;
  const own = (profileId ? chassis[profileId] : undefined) ?? { ...chassis[stock]!, bytes: chassis[stock]!.bytes + (boardV2 ? v2 : 0) };
  const cost = (list: readonly string[]) => [...new Set(list.map(nameOf))].reduce((sum, name) => sum + (switches[name] ?? 0), 0);
  // A switch of another prop file does nothing, so it costs nothing.
  const usual = props[own.prop] ?? 0;
  return own.bytes + (props[propId ?? own.prop] ?? usual) - usual + (defines ? cost(defines) - cost(own.switches) : 0);
}

/** Room for firmware, in bytes. */
export const flashLimit = (boardV2: boolean): number => (boardV2 ? 262_144 : 507_904);

/**
 * The numbers come from code KyberStation writes. For code people write we have
 * one build: the 34 pieces Live code can insert, where the estimate was 22% high.
 */
const HAND_WRITTEN_SHARE = 0.25;

/** How far off an estimate can be: nine of ten checked builds were closer than this. */
export function flashMargin(bytesOfStyles: number, handWritten = false): number {
  const { least, share } = FLASH_MODEL.margin;
  return Math.max(least, bytesOfStyles * (handWritten ? HAND_WRITTEN_SHARE : share));
}
