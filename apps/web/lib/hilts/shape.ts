/** Short names to write parts with, one line per section. */

import type { Cut, Fitting, HiltPart, InterfaceDiameter, PartType, Section } from './types';

type More = Partial<Omit<Section, 'h' | 'r'>>;

export const tube = (h: number, r: number, more: More = {}): Section => ({ h, r, ...more });
export const taper = (h: number, r: number, r2: number, more: More = {}): Section => ({ h, r, r2, ...more });
export const bead = (h: number, r: number, more: More = {}): Section => ({ h, r, form: 'bead', ...more });
export const cove = (h: number, r: number, r2 = r, more: More = {}): Section => ({ h, r, r2, form: 'cove', ...more });
export const dome = (h: number, r: number, r2: number, more: More = {}): Section => ({ h, r, r2, form: 'dome', ...more });
export const groove = (r: number, h = 1.8): Section => ({ h, r, on: 'dark' });
export const cut = (h: number, r: number, c: Cut, more: More = {}): Section => ({ h, r, cut: c, ...more });

/** The same sections a number of times. */
export const times = (n: number, ...sections: Section[]): Section[] => Array.from({ length: n }, () => sections).flat();

export function part(
  type: PartType,
  id: string,
  displayName: string,
  width: InterfaceDiameter | [top: InterfaceDiameter, bottom: InterfaceDiameter],
  sections: Section[],
  fittings: Fitting[] = [],
): HiltPart {
  const height = sections.reduce((sum, s) => sum + s.h, 0);
  const [top, bottom] = Array.isArray(width) ? width : [width, width];
  return { id, displayName, type, family: '', top, bottom, sections, fittings, height };
}

/** Parts that look alike, under one heading in the builder. */
export const family = (name: string, ...parts: HiltPart[]): HiltPart[] => parts.map((p) => ({ ...p, family: name }));
