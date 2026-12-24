/** What the hilt builder does to a hilt. Every function returns a new one. */

import { getPart, getPartsByType } from './catalog';
import { LENGTH_LIMITS, WIDTH_LIMITS, naturalLength } from './composer';
import { ACCENTS, FINISHES, WRAPS, isHexColor, type FinishId } from './finishes';
import type { AssemblyPart, HiltDesign, HiltPart, PartType, Surface } from './types';

/** Between the two ends. More than this and nothing is big enough to see. */
export const MAX_PIECES = 10;

const PLAIN = { emitter: 'leia-rebels-emitter', switch: 'plain-switch', grip: 'plain-grip', pommel: 'plain-pommel' };

/** What can be added between the ends, and which part you get first. */
export const ADDABLE = [
  { type: 'accent-ring', partId: 'brass-band' },
  { type: 'chamber', partId: 'chamber-slot' },
  { type: 'switch', partId: PLAIN.switch },
  { type: 'grip', partId: 'ribbed-grip' },
] as const satisfies ReadonlyArray<{ type: PartType; partId: string }>;

const between = (v: unknown, { min, max }: { min: number; max: number }) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;

/**
 * A hilt from storage, a file or the built-in ones, as the builder wants it:
 * one emitter first, one end piece last, a length, and nothing unknown. Null
 * when it isn't a hilt.
 */
export function readHiltDesign(saved: unknown): HiltDesign | null {
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof HiltDesign, unknown>>;
  if (!Array.isArray(s.parts)) return null;
  const finish = (id: unknown): FinishId | undefined => FINISHES.find((f) => f.id === id)?.id;
  const color = (v: unknown) => (isHexColor(v) ? v : undefined);
  const known = s.parts.flatMap((p: Partial<AssemblyPart> | null): AssemblyPart[] => {
    const partId = p?.partId;
    if (typeof partId !== 'string' || !Object.hasOwn(PARTS_BY_ID, partId)) return [];
    return [clean({ partId, finish: finish(p?.finish), accentColor: color(p?.accentColor) })];
  });
  if (known.length === 0) return null;
  const is = (type: PartType) => (p: AssemblyPart) => getPart(p.partId)?.type === type;
  const design: HiltDesign = clean({
    parts: [
      known.find(is('emitter')) ?? { partId: PLAIN.emitter },
      ...known.filter((p) => !is('emitter')(p) && !is('pommel')(p)).slice(0, MAX_PIECES),
      known.find(is('pommel')) ?? { partId: PLAIN.pommel },
    ],
    finish: finish(s.finish),
    accent: color(s.accent),
    wrap: color(s.wrap),
    width: between(s.width, WIDTH_LIMITS),
  });
  return { ...design, length: between(s.length, LENGTH_LIMITS) ?? between(naturalLength(design), LENGTH_LIMITS) };
}

/** Without the keys that have no value, so saved hilts stay small and easy to compare. */
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

const PARTS_BY_ID = Object.fromEntries(
  (['emitter', 'switch', 'grip', 'pommel', 'accent-ring', 'chamber'] as const).flatMap(getPartsByType).map((p) => [p.id, p]),
);

const isMiddle = (parts: AssemblyPart[], i: number) => i > 0 && i < parts.length - 1;

/** Other parts for the same place. */
export const alternatives = (partId: string): HiltPart[] => getPartsByType(getPart(partId)?.type ?? 'grip');

export const changePart = (parts: AssemblyPart[], i: number, change: Partial<AssemblyPart>): AssemblyPart[] =>
  parts.map((p, k) => (k === i ? clean({ ...p, ...change }) : p));

/** The ends stay where they are; anything between them can move and go. */
export function movePart(parts: AssemblyPart[], i: number, by: -1 | 1): AssemblyPart[] {
  if (!isMiddle(parts, i) || !isMiddle(parts, i + by)) return parts;
  const next = [...parts];
  [next[i], next[i + by]] = [next[i + by]!, next[i]!];
  return next;
}

export const removePart = (parts: AssemblyPart[], i: number): AssemblyPart[] =>
  isMiddle(parts, i) ? parts.filter((_, k) => k !== i) : parts;

/** Puts a part below the switch, or below the emitter when there is none. Also says where it went. */
export function addPart(parts: AssemblyPart[], partId: string): { parts: AssemblyPart[]; at: number } {
  if (parts.length - 2 >= MAX_PIECES) return { parts, at: -1 };
  const type = getPart(partId)?.type;
  const after = type === 'switch' ? 0 : Math.max(0, parts.findIndex((p) => getPart(p.partId)?.type === 'switch'));
  const at = Math.min(after + 1, parts.length - 1);
  return { parts: [...parts.slice(0, at), { partId }, ...parts.slice(at)], at };
}

/** Whether a color chosen for the hilt shows on this part. */
export function shows(partId: string, surface: Surface): boolean {
  const part = getPart(partId);
  if (!part) return false;
  return part.sections.some((s) => s.on === surface || (s.cut && 'core' in s.cut && s.cut.core === surface))
    || part.fittings.some((f) => {
      if (f.kind === 'window') return surface === 'accent';
      if (f.kind === 'button' && !f.on) return surface === 'accent' && !f.color;
      return 'on' in f && f.on === surface;
    });
}

// ─── Surprise me ───

/** How often each finish comes up. Gold and brass are for special days. */
const OFTEN: Record<FinishId, number> = {
  steel: 6, brushed: 6, gunmetal: 6, black: 4, weathered: 4, white: 2, copper: 2, brass: 1.5, gold: 1,
};

/** Only at home on a staff, a crossguard or a slim hilt. */
const SPECIAL = new Set(['staff-body', 'dual-emitter-bottom', 'claw-second-blade', 'crossguard-quillon', 'tapered-guard', 'choke', 'inquisitor-mount']);

/** A new hilt from parts that go together. `random` gives 0 to 1. */
export function surpriseHilt(random: () => number = Math.random): HiltDesign {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
  const part = (type: PartType) =>
    pick(getPartsByType(type).filter((p) => !SPECIAL.has(p.id) && p.top === 'standard' && p.bottom === 'standard')).id;

  let roll = random() * Object.values(OFTEN).reduce((a, b) => a + b, 0);
  const finish = FINISHES.find((f) => (roll -= OFTEN[f.id]) < 0) ?? FINISHES[0]!;
  const parts: AssemblyPart[] = [{ partId: part('emitter') }];
  if (random() < 0.3) parts.push({ partId: part('accent-ring') });
  parts.push({ partId: part('switch') });
  if (random() < 0.3) parts.push({ partId: part('chamber') });
  else if (random() < 0.4) parts.push({ partId: part('accent-ring') });
  parts.push({ partId: part('grip') }, { partId: part('pommel') });

  return {
    parts,
    finish: finish.id,
    accent: pick(ACCENTS.filter((a) => a.color !== finish.color)).color,
    wrap: pick(WRAPS).color,
    length: Math.round((9.6 + random() * 2.2) * 10) / 10,
  };
}
