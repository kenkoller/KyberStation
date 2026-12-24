// How much of imported ProffieOS code a native KyberStation design still has.
//
// The importer can only name what it knows, so its own confidence says nothing
// about the rest. This looks at the result instead: it makes the code the design
// would export and counts which parts of the original are still in it.

import { NAMED_COLORS, generateStyleCode, parseStyleCode, type ReconstructedConfig, type StyleNode } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';

export interface ImportCoverage {
  /** The new code is the original: nothing changes. */
  same: boolean;
  /** 0 to 1. Half of it is the whole style, half only what a plain blade doesn't have. */
  kept: number;
  /** ProffieOS templates that have fewer uses in the new code, or none. */
  lost: string[];
}

// Written differently, but the same thing on the blade.
const SAME_AS: Record<string, string> = { AudioFlickerL: 'AudioFlicker', TrFadeX: 'TrFade', TrWipeX: 'TrWipe', TrWipeInX: 'TrWipeIn' };

function countParts(node: StyleNode, counts = new Map<string, number>()): Map<string, number> {
  const { name, args } = node;
  // An Edit Mode argument stands for its default value.
  if ((name === 'RgbArg' || name === 'IntArg') && args[1]) return countParts(args[1], counts);
  const isValue = /^-?[\d.]/.test(name) || name === 'Rgb' || name === 'Rgb16' || name === 'Int' || NAMED_COLORS[name] !== undefined;
  if (name && !isValue) {
    const key = SAME_AS[name] ?? name;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const arg of args) countParts(arg, counts);
  return counts;
}

/** The code with Edit Mode arguments replaced by their defaults, for comparing. */
function canonical({ name, args }: StyleNode): string {
  if ((name === 'RgbArg' || name === 'IntArg') && args[1]) return canonical(args[1]);
  return args.length > 0 ? `${name}<${args.map(canonical).join()}>` : name;
}

const minus = (a: Map<string, number>, b: Map<string, number>) =>
  new Map([...a].map(([name, count]) => [name, Math.max(0, count - (b.get(name) ?? 0))]));

/** The share of `wanted` that is in `have`, or 1 when nothing is wanted. */
function share(wanted: Map<string, number>, have: Map<string, number>): number {
  let total = 0;
  let found = 0;
  for (const [name, count] of wanted) {
    total += count;
    found += Math.min(count, have.get(name) ?? 0);
  }
  return total === 0 ? 1 : found / total;
}

/** Compare imported code with what `design` exports once it is native. */
export function importCoverage(rawCode: string, design: BladeConfig): ImportCoverage {
  const exported = (config: BladeConfig) =>
    parseStyleCode(generateStyleCode({ ...config, importedRawCode: undefined, litPart: undefined }, { comments: false })).ast;
  const original = parseStyleCode(rawCode).ast;
  const native = exported(design);
  const plain = exported({ ...design, style: 'stable', shimmer: 0 });
  if (!original || !native || !plain) return { same: false, kept: 0, lost: [] };

  const wanted = countParts(original);
  const have = countParts(native);
  // Clash, blast, lockup and ignition are in nearly every style, and are most of
  // its code. Without this second look an unknown blade would score well on them.
  const common = countParts(plain);
  const kept = (share(wanted, have) + share(minus(wanted, common), minus(have, common))) / 2;
  return {
    same: canonical(original) === canonical(native),
    kept,
    lost: [...wanted].filter(([name, count]) => count > (have.get(name) ?? 0)).map(([name]) => name),
  };
}

/** The importer's result, no surer than what it really kept. */
export function honestConfidence(result: ReconstructedConfig, rawCode: string, design: BladeConfig): ReconstructedConfig {
  const { kept } = importCoverage(rawCode, design);
  return { ...result, confidence: Math.min(result.confidence, Math.floor(kept * 100) / 100) };
}
