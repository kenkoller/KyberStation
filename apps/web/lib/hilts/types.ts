/**
 * Hilts, drawn as turned metal: a hilt is a stack of parts, a part is a stack
 * of sections (cylinders, tapers, beads) with fittings such as buttons on top.
 *
 * Sizes are in units: 24 units are one inch. See docs/HILT_PART_SPEC.md.
 */

import type { WindowStyle } from './crystal';
import type { FinishId } from './finishes';

export const UNITS_PER_INCH = 24;

export type PartType = 'emitter' | 'switch' | 'grip' | 'pommel' | 'accent-ring' | 'chamber' | 'adapter';

/** How wide a part is where it meets the next one. */
export type InterfaceDiameter = 'narrow' | 'standard' | 'wide';

export const INTERFACE_DIAMETER_UNITS: Record<InterfaceDiameter, number> = {
  narrow: 24,
  standard: 30,
  wide: 36,
};

export type HiltKind = 'straight' | 'curved' | 'short' | 'guard' | 'staff';

/**
 * What a surface is, not which color it has: `body` takes the part's finish,
 * `accent` and `wrap` take the colors chosen for the hilt, `bright` is always
 * steel and `dark` always black.
 */
export type Surface = 'body' | 'bright' | 'dark' | 'accent' | 'wrap';

/** A pattern cut into a section or laid over it. Distances are in units. */
export type Cut =
  /** Thin lines turned into the metal. */
  | { kind: 'rings'; every: number }
  /** Ribs with real gaps between them, seen in the outline too. `share` is how much of each step is rib. */
  | { kind: 'ribs'; every: number; depth: number; share?: number }
  | { kind: 'knurl' }
  /** Grooves along the hilt. */
  | { kind: 'flutes'; count: number }
  /** Rubber strips along the hilt. */
  | { kind: 'tracks'; count: number }
  /** A strap wound round the hilt. */
  | { kind: 'strap'; every: number }
  /** Two straps that cross and leave diamonds. */
  | { kind: 'cross'; every: number }
  /** Openings along the hilt, one or more rows of them. `lean` in degrees; `core` is what shows inside. */
  | { kind: 'slots'; count: number; rows?: number; width?: number; lean?: number; core?: Surface }
  | { kind: 'holes'; count: number; rows: number; size: number; core?: Surface }
  /** Flat sides, one of them facing you. `r` goes to the corners. */
  | { kind: 'facets'; count: number }
  /** Grooves that wind round the hilt; each goes all the way round in `lead`. */
  | { kind: 'spiral'; count: number; lead: number }
  /** Lines cut in a zigzag round the hilt, with `count` points. */
  | { kind: 'zigzag'; count: number; every: number }
  /** Leather rings pressed together. */
  | { kind: 'stack'; every: number }
  /** Small round studs that stick out. */
  | { kind: 'studs'; count: number; rows: number; size: number }
  /** Bars along the hilt with space between them, and a thinner core inside. */
  | { kind: 'bars'; count: number; width: number; core: number }
  /** Cut off at an angle, with the blade holder showing. Only for the blade end. */
  | { kind: 'slant' }
  /** What it is made of: the grain of wood, or woven carbon fiber. */
  | { kind: 'wood' }
  | { kind: 'carbon' };

export interface Section {
  /** Length along the hilt. */
  h: number;
  /** Half the width at the top, and at the bottom when it differs. */
  r: number;
  r2?: number;
  /** Rounded outward, inward, or off toward the end, instead of straight. */
  form?: 'bead' | 'cove' | 'dome';
  /** Default `body`. */
  on?: Surface;
  cut?: Cut;
  /** This one gets longer or shorter when the hilt does. */
  grow?: true;
  /** Degrees the hilt turns along this section. */
  bend?: number;
  /** A blade comes out of its far end too. The first section of a hilt is always open. */
  open?: true;
}

/** Something on the outside. `at` counts from the top of the part. */
export type Fitting =
  | { kind: 'button'; at: number; size: number; on?: Surface; color?: string; angle?: number }
  | { kind: 'box'; at: number; w: number; h: number; on?: Surface }
  | { kind: 'screw'; at: number; angle: number }
  | { kind: 'light'; at: number; color: string; angle?: number }
  /** A lever or clamp at the side. `side` is -1 (up, when the hilt lies down) or 1. */
  | { kind: 'lever'; at: number; h: number; out: number; side: -1 | 1; on?: Surface }
  /** The round knob a belt clip holds on to. */
  | { kind: 'knob'; at: number; side: -1 | 1 }
  /** The ring a belt hook goes through. */
  | { kind: 'loop'; at: number; side: -1 | 1 }
  /** Short arms to both sides. `r2` is half their width at the end, when it differs. */
  | { kind: 'guard'; at: number; r: number; r2?: number; reach: number }
  /** Teeth or fins that stick out at both sides. */
  | { kind: 'fins'; at: number; h: number; out: number; on?: Surface }
  /** An opening with the crystal behind it. */
  | { kind: 'window'; at: number; h: number; w: number; style: WindowStyle }
  /** Prongs round the hilt. They start `out` off the surface and close in on their points at `at`. */
  | { kind: 'claws'; at: number; h: number; count: number; out: number; on?: Surface; down?: true }
  /** A small lever switch at the side. */
  | { kind: 'toggle'; at: number; side: -1 | 1 }
  /** A knob to turn, seen from above. */
  | { kind: 'dial'; at: number; size: number; on?: Surface }
  /** A small screen. */
  | { kind: 'screen'; at: number; w: number; h: number; color: string }
  /** Indicator lights in a row, `gap` apart. */
  | { kind: 'lights'; at: number; count: number; gap: number; color: string }
  /** A chain along the side, from `at` to `at + h`. */
  | { kind: 'chain'; at: number; h: number; side: -1 | 1 }
  /** A thin pipe along the outside. */
  | { kind: 'pipe'; at: number; h: number; angle: number; on?: Surface };

export interface HiltPart {
  /** Stable machine id. Never changes once shipped: saved hilts use it. */
  id: string;
  displayName: string;
  type: PartType;
  /** Where the builder lists it, among the parts of its type. */
  family: string;
  top: InterfaceDiameter;
  bottom: InterfaceDiameter;
  sections: Section[];
  fittings: Fitting[];
  /** Length of all sections together. */
  height: number;
}

export interface AssemblyPart {
  partId: string;
  /** Unset takes the finish of the whole hilt. */
  finish?: FinishId;
  /** `#rrggbb`. Unset takes the accent color of the whole hilt. */
  accentColor?: string;
}

/** All it takes to draw a hilt. */
export interface HiltDesign {
  /** From the blade down: an emitter first, a pommel or a second emitter last. */
  parts: AssemblyPart[];
  finish?: FinishId;
  /** `#rrggbb`, for clamps, bands and buttons. */
  accent?: string;
  /** `#rrggbb`, for leather and rubber. */
  wrap?: string;
  /** Overall length in inches. Unset is as long as the parts are. */
  length?: number;
  /** Width of the grip in inches. Unset is as wide as the parts are. */
  width?: number;
}

export interface HiltAssembly extends HiltDesign {
  id: string;
  displayName: string;
  kind: HiltKind;
}

export interface PartPlacement {
  part: HiltPart;
  finish?: FinishId;
  accentColor?: string;
  /** Where it starts, along the hilt. */
  y: number;
}

export interface ComposedHilt {
  placements: PartPlacement[];
  /** Along the hilt, following the bend of a curved one. */
  totalHeight: number;
  /** Everything is this much wider than the parts say. */
  widthFactor: number;
}

/** Real sizes, in inches, to draw a blade on the same scale. */
export interface HiltSize {
  /** From the blade end to the other end. `longAxisSize` of HiltRenderer is this long. */
  length: number;
  /** Across the whole picture HiltRenderer makes. The blade comes out of its middle. */
  picture: number;
  /** Across everything, also side arms and levers. */
  widest: number;
  /** Across the end the blade comes out of. */
  emitter: number;
  /** Side arms: how far from the emitter, and how far from the middle they reach. */
  guard?: { at: number; reach: number };
}
