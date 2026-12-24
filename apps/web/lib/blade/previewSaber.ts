// What the saber in the preview looks like: its hilt, tube and width. None of
// it is exported. Chosen on the Hardware page, kept in previewSaberStore.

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

/** Hilt style ids whose rendering is delegated to the modular SVG HiltRenderer overlay */
export const SVG_HILT_STYLE_TO_ASSEMBLY: Record<string, string> = {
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
  blurKernel: number;       // pixel blur applied to LED array (0 = none)
  brightnessMultiplier: number; // 1.0 = full brightness
  hotspotVisibility: number;    // 0 = invisible, 1 = fully visible LED dots
}

export const DIFFUSION_TYPES: DiffusionType[] = [
  { id: 'trans-white', label: 'Clear, you see the LEDs', description: 'Bright, LED hotspots visible', blurKernel: 0, brightnessMultiplier: 1.0, hotspotVisibility: 0.8 },
  { id: 'light', label: 'Light diffusion', description: 'Slight smoothing, LEDs faintly visible', blurKernel: 1.5, brightnessMultiplier: 0.95, hotspotVisibility: 0.3 },
  { id: 'medium', label: 'Medium diffusion', description: 'Smooth blending, no visible LEDs', blurKernel: 3.5, brightnessMultiplier: 0.85, hotspotVisibility: 0 },
  { id: 'heavy', label: 'Heavy diffusion', description: 'Very smooth, dimmest, most cinematic', blurKernel: 6.0, brightnessMultiplier: 0.75, hotspotVisibility: 0 },
];

// ─── Blade diameter options ───

export const BLADE_DIAMETERS = [
  { label: '3/4" (thin)', inches: 0.75, coreScale: 0.75 },
  { label: '7/8" (usual)', inches: 0.875, coreScale: 1.0 },
  { label: '1" (for dueling)', inches: 1.0, coreScale: 1.15 },
];
