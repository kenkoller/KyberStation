import { CHAMBERS, RINGS } from './parts/accents';
import { EMITTERS } from './parts/emitters';
import { GRIPS } from './parts/grips';
import { POMMELS } from './parts/pommels';
import { SWITCHES } from './parts/switches';
import type { HiltPart, PartType } from './types';

/** Every part, by id. Saved hilts and assemblies name parts by these ids, so they never change. */
export const PART_CATALOG: Record<string, HiltPart> = Object.fromEntries(
  [...EMITTERS, ...SWITCHES, ...GRIPS, ...POMMELS, ...RINGS, ...CHAMBERS].map((p) => [p.id, p]),
);

export const getPart = (id: string): HiltPart | undefined => PART_CATALOG[id];
export const allParts = (): HiltPart[] => Object.values(PART_CATALOG);
export const getPartsByType = (type: PartType): HiltPart[] => allParts().filter((p) => p.type === type);
