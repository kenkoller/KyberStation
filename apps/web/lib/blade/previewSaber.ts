// What the saber in the preview looks like: its hilt and its blade's tube. None
// of it is exported. Kept in previewSaberStore, and with each saved saber.

import { flatOutline, readFlatBlade, USUAL_FLAT, type FlatBlade } from '@/lib/blade/flatBlade';
import type { Heading } from '@/lib/blade/saberLayout';
import { ASSEMBLY_CATALOG } from '@/lib/hilts/assemblies';

// ─── Hilt variations ───

export interface HiltStyle {
  id: string;
  label: string;
  pommelW: number;
  gripW: number;
  shroudW: number;
  emitterW: number;
  hiltH: number;
  shroudInset: number;
  emitterFlare: number; // extra height on emitter
  ribSpacing: number;
  hasButton: boolean;
  hasWindowPort: boolean;
  metalTint: string; // slight color tint overlay
}

export const HILT_STYLES: HiltStyle[] = [
  { id: 'minimal', label: 'Minimal', pommelW: 10, gripW: 80, shroudW: 10, emitterW: 16, hiltH: 20, shroudInset: 1, emitterFlare: 1, ribSpacing: 10, hasButton: false, hasWindowPort: false, metalTint: '' },
  { id: 'classic', label: 'Classic', pommelW: 22, gripW: 110, shroudW: 24, emitterW: 38, hiltH: 28, shroudInset: 4, emitterFlare: 4, ribSpacing: 6, hasButton: true, hasWindowPort: false, metalTint: '' },
  { id: 'graflex', label: 'Flash handle', pommelW: 18, gripW: 120, shroudW: 16, emitterW: 30, hiltH: 26, shroudInset: 2, emitterFlare: 2, ribSpacing: 4, hasButton: true, hasWindowPort: true, metalTint: '#c8b060' },
  { id: 'thin-neck', label: 'Thin Neck (ROTJ)', pommelW: 20, gripW: 100, shroudW: 30, emitterW: 34, hiltH: 26, shroudInset: 7, emitterFlare: 6, ribSpacing: 5, hasButton: true, hasWindowPort: false, metalTint: '' },
  { id: 'maul', label: 'Maul (Staff)', pommelW: 12, gripW: 140, shroudW: 10, emitterW: 22, hiltH: 22, shroudInset: 2, emitterFlare: 1, ribSpacing: 8, hasButton: false, hasWindowPort: false, metalTint: '#a03030' },
  { id: 'dooku', label: 'Dooku (Curved)', pommelW: 28, gripW: 105, shroudW: 20, emitterW: 30, hiltH: 30, shroudInset: 3, emitterFlare: 3, ribSpacing: 7, hasButton: true, hasWindowPort: false, metalTint: '#806040' },
  { id: 'kylo', label: 'Kylo (Crossguard)', pommelW: 16, gripW: 100, shroudW: 20, emitterW: 48, hiltH: 24, shroudInset: 3, emitterFlare: 8, ribSpacing: 5, hasButton: false, hasWindowPort: false, metalTint: '#404040' },
  { id: 'ahsoka', label: 'Ahsoka (Fulcrum)', pommelW: 24, gripW: 90, shroudW: 28, emitterW: 42, hiltH: 24, shroudInset: 5, emitterFlare: 5, ribSpacing: 4, hasButton: true, hasWindowPort: false, metalTint: '#e0e0f0' },
  { id: 'cal', label: 'Cal Kestis', pommelW: 20, gripW: 115, shroudW: 18, emitterW: 32, hiltH: 26, shroudInset: 3, emitterFlare: 3, ribSpacing: 6, hasButton: true, hasWindowPort: true, metalTint: '#c0a070' },
  // Modular SVG assemblies — routed through HiltRenderer overlay instead of canvas primitives.
  // Primitive values kept for the canvas-path fallback so the hilt toolbar geometry remains coherent
  // if the SVG overlay ever misses (defensive — shouldn't happen in practice).
  { id: 'graflex-svg', label: 'Graflex', pommelW: 18, gripW: 120, shroudW: 16, emitterW: 30, hiltH: 26, shroudInset: 2, emitterFlare: 2, ribSpacing: 4, hasButton: true, hasWindowPort: true, metalTint: '' },
  { id: 'mpp-svg', label: 'MPP', pommelW: 16, gripW: 120, shroudW: 12, emitterW: 32, hiltH: 24, shroudInset: 2, emitterFlare: 2, ribSpacing: 4, hasButton: true, hasWindowPort: false, metalTint: '' },
  { id: 'negotiator-svg', label: 'Negotiator', pommelW: 20, gripW: 110, shroudW: 20, emitterW: 32, hiltH: 26, shroudInset: 3, emitterFlare: 3, ribSpacing: 5, hasButton: true, hasWindowPort: false, metalTint: '' },
  { id: 'count-svg', label: 'Count', pommelW: 24, gripW: 110, shroudW: 18, emitterW: 30, hiltH: 28, shroudInset: 3, emitterFlare: 3, ribSpacing: 6, hasButton: true, hasWindowPort: false, metalTint: '' },
  { id: 'shoto-sage-svg', label: 'Shoto', pommelW: 12, gripW: 70, shroudW: 10, emitterW: 22, hiltH: 20, shroudInset: 2, emitterFlare: 1, ribSpacing: 5, hasButton: false, hasWindowPort: false, metalTint: '' },
  { id: 'ren-vent-svg', label: 'Vented Crossguard', pommelW: 14, gripW: 100, shroudW: 20, emitterW: 40, hiltH: 26, shroudInset: 3, emitterFlare: 6, ribSpacing: 5, hasButton: false, hasWindowPort: false, metalTint: '' },
  { id: 'zabrak-staff-svg', label: 'Staff', pommelW: 0, gripW: 180, shroudW: 0, emitterW: 24, hiltH: 22, shroudInset: 0, emitterFlare: 1, ribSpacing: 8, hasButton: false, hasWindowPort: false, metalTint: '' },
  { id: 'fulcrum-pair-svg', label: 'Fulcrum', pommelW: 18, gripW: 90, shroudW: 14, emitterW: 22, hiltH: 22, shroudInset: 3, emitterFlare: 2, ribSpacing: 5, hasButton: true, hasWindowPort: false, metalTint: '' },
];

/** The built-in hilt behind each of these. Other ids are a built-in hilt's own id; `resolveHilt` in lib/hilts/choices.ts knows them all. */
export const SVG_HILT_STYLE_TO_ASSEMBLY: Record<string, string> = {
  minimal: 'minimal',
  classic: 'classic',
  graflex: 'flash-handle',
  'thin-neck': 'luke-rotj',
  maul: 'maul-staff',
  dooku: 'dooku-canon',
  kylo: 'kylo',
  ahsoka: 'ahsoka-fulcrum',
  cal: 'cal-kestis',
  'graflex-svg': 'graflex',
  'mpp-svg': 'mpp',
  'negotiator-svg': 'negotiator',
  'count-svg': 'count',
  'shoto-sage-svg': 'shoto-sage',
  'ren-vent-svg': 'ren-vent',
  'zabrak-staff-svg': 'zabrak-staff',
  'fulcrum-pair-svg': 'fulcrum-pair',
};

// ─── Diffusion tube types ───

export interface DiffusionType {
  id: string;
  label: string;
  description: string;
  /** From the LEDs to the plastic that spreads their light, in LEDs. See `reach` in light.ts. */
  reach: number;
  /** How much of the light comes through. */
  brightnessMultiplier: number;
  /** 0 (clear) to 1. */
  milky: number;
}

export const DIFFUSION_TYPES: DiffusionType[] = [
  { id: 'trans-white', label: 'Clear, you see the LEDs', description: 'Brightest. The LEDs show as a row of dots.', reach: 0.4, brightnessMultiplier: 1.0, milky: 0 },
  { id: 'light', label: 'Light diffusion', description: 'Up close you can still make out the LEDs.', reach: 0.65, brightnessMultiplier: 0.95, milky: 0.25 },
  { id: 'medium', label: 'Medium diffusion', description: 'Even light, no single LED shows.', reach: 1.2, brightnessMultiplier: 0.85, milky: 0.58 },
  { id: 'heavy', label: 'Heavy diffusion', description: 'Foam and film: the smoothest and the dimmest.', reach: 1.7, brightnessMultiplier: 0.75, milky: 1 },
];

// ─── Blade diameter options ───

export const BLADE_DIAMETERS = [
  { label: '3/4" (thin)', inches: 0.75 },
  { label: '7/8" (usual)', inches: 0.875 },
  { label: '1" (for dueling)', inches: 1.0 },
];

const plastic = (id: string): DiffusionType => DIFFUSION_TYPES.find((d) => d.id === id) ?? DIFFUSION_TYPES[2]!;

/** How far a tube's LEDs are from the plastic that spreads their light, for `BladeLight`. */
export const tubeReach = (id: string): number => plastic(id).reach;

/** How milky a tube is, 0 (clear) to 1. */
export const milkyTube = (id: string): number => plastic(id).milky;

// ─── Tips ───

export type TipId = 'parabolic' | 'bullet' | 'round' | 'pointed' | 'flat';

export interface BladeTip {
  id: TipId;
  label: string;
  /** From where the tube starts to narrow to the end, in tube widths. */
  length: number;
  /** How wide the tip is, as a share of the tube, `t` of the way to its end (0-1). */
  profile: (t: number) => number;
}

export const BLADE_TIPS: readonly BladeTip[] = [
  // A finished 35 3/8" blade is sold with a 34 1/2" tube, which leaves 7/8".
  // The other lengths are ours: shops don't publish them.
  { id: 'parabolic', label: 'Parabolic (usual)', length: 0.95, profile: (t) => Math.sqrt(1 - t) },
  { id: 'bullet', label: 'Bullet', length: 1.5, profile: (t) => Math.sqrt(1 - t * t) },
  { id: 'round', label: 'Round', length: 0.5, profile: (t) => Math.sqrt(1 - t * t) },
  { id: 'pointed', label: 'Pointed', length: 1.9, profile: (t) => 1 - t },
  { id: 'flat', label: 'Flat', length: 0.12, profile: (t) => 1 - 0.4 * t * t },
];

export const bladeTip = (id: string | undefined): BladeTip => BLADE_TIPS.find((t) => t.id === id) ?? BLADE_TIPS[0]!;

// ─── Shapes ───

/** `round` is a tube; `sword` is a flat blade, as on a Darksaber or a katana. */
export type BladeShape = 'round' | 'sword';

export const BLADE_SHAPES: ReadonlyArray<{ id: BladeShape; label: string }> = [
  { id: 'round', label: 'Round tube' },
  { id: 'sword', label: 'Flat, like a sword' },
];

/** In inches. A flat blade is much wider than a tube: 1.5 to 1.7 on the ones sold. */
const SWORD_WIDTH = 1.5;

// ─── All of it together ───

/** The outline and the cover are for a flat blade, the width and the tip for a round one. */
export interface PreviewSaber extends FlatBlade {
  /** An id from HILT_STYLES or of a built-in hilt, or `mine-…` for one the user built. */
  hilt: string;
  /** An id from DIFFUSION_TYPES. */
  tube: string;
  /** Outer width of the tube in inches. */
  width: number;
  tip: TipId;
  shape: BladeShape;
  /** Draw the plastic tube while the blade is off. */
  showTube: boolean;
}

export const USUAL_SABER: PreviewSaber = {
  hilt: 'meridian',
  tube: 'medium',
  width: 0.875,
  tip: 'parabolic',
  shape: 'round',
  showTube: false,
  ...USUAL_FLAT,
};

export interface BladeBody {
  /** Half its width, in inches. */
  halfWidth: number;
  tip: TipId;
  /** Unset for a round blade. */
  flat?: FlatBlade;
}

/** What to draw for one of the saber's blades. A flat blade has round side blades, if any. */
export function bladeBody(saber: Omit<PreviewSaber, 'hilt' | 'tube' | 'showTube'>, heading: Heading = 'right'): BladeBody {
  const { width, tip, shape, outline, cover, coverAmount, coverColor } = saber;
  return shape === 'sword' && (heading === 'right' || heading === 'left')
    ? { halfWidth: SWORD_WIDTH / 2, tip, flat: { outline, cover, coverAmount, coverColor } }
    : { halfWidth: width / 2, tip };
}

/** How far a curved blade reaches above the hilt's line, in inches. 0 for a straight one. */
export const inchesUp = ({ halfWidth, flat }: BladeBody): number => {
  const { rise } = flat ? flatOutline(flat.outline) : { rise: 0 };
  return rise > 0 ? halfWidth * (1 + rise) : 0;
};

/**
 * What is kept: the hilt only when it isn't the usual one, so whoever never
 * picked a hilt gets the new one when the usual one changes.
 */
export type SavedPreviewSaber = Omit<PreviewSaber, 'hilt'> & { hilt?: string };

export function savedPreviewSaber(saber: unknown): SavedPreviewSaber {
  const { hilt, ...rest } = readPreviewSaber(saber);
  return hilt === USUAL_SABER.hilt ? rest : { hilt, ...rest };
}

/** Hilts the user built have ids that start with this. */
export const OWN_HILT = 'mine-';

/** Saved choices, with anything missing or no longer offered set to the usual. */
export function readPreviewSaber(saved: unknown): PreviewSaber {
  const s = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<PreviewSaber>;
  const known = <T>(list: ReadonlyArray<{ id: T }>, id: unknown): id is T => list.some((x) => x.id === id);
  return {
    hilt: typeof s.hilt === 'string' && (known(HILT_STYLES, s.hilt) || Object.hasOwn(ASSEMBLY_CATALOG, s.hilt) || /^mine-[\w-]{1,64}$/.test(s.hilt)) ? s.hilt : USUAL_SABER.hilt,
    tube: known(DIFFUSION_TYPES, s.tube) ? s.tube : USUAL_SABER.tube,
    width: BLADE_DIAMETERS.some((d) => d.inches === s.width) ? s.width! : USUAL_SABER.width,
    tip: known(BLADE_TIPS, s.tip) ? s.tip : USUAL_SABER.tip,
    shape: known(BLADE_SHAPES, s.shape) ? s.shape : USUAL_SABER.shape,
    showTube: s.showTube === true,
    ...readFlatBlade(s),
  };
}
