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

const n = (v: number) => String(Math.round(v * 100) / 100);

function outline(sections: Section[], height: number): string {
  let y = 0;
  const side = sections.flatMap((s) => {
    const from = y;
    y += s.h;
    return [[s.r, from], [s.r2 ?? s.r, y]] as Array<[number, number]>;
  });
  const right = side.map(([r, at]) => `L ${n(24 + r)} ${n(at)}`).join(' ').replace('L', 'M');
  const left = side.reverse().map(([r, at]) => `L ${n(24 - r)} ${n(at)}`).join(' ');
  return height > 0 ? `${right} ${left} Z` : '';
}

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
  return {
    id, displayName, type, top, bottom, sections, fittings, height,
    svg: { viewBox: `0 0 48 ${n(height)}`, width: 48, height, bodyPath: outline(sections, height) },
  };
}
