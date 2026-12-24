import type { Preset } from '../../types.js';

/**
 * Mighty Morphin Power Rangers pop-culture presets.
 *
 * Fan tribute blades inspired by the original MMPR core five (plus Green and
 * White Ranger — Tommy Oliver's two arcs). None of these are screen-accurate
 * lightsaber appearances — they're interpretations of each Ranger's color-coded
 * identity translated to Neopixel blade aesthetics, with Zord and weapon cues
 * in the hilt notes.
 *
 * Notes on era/affiliation:
 * - `era` uses `'expanded-universe'` because the Preset type's `Era` union does
 *   not include a dedicated pop-culture value. The `continuity: 'pop-culture'`
 *   field is the authoritative source for gallery filtering.
 * - `affiliation` uses `'neutral'` for the Rangers — they're heroes outside the
 *   Jedi/Sith axis, so the axis doesn't apply.
 * - Black Ranger uses the `darksaber` style per the Hardware Fidelity principle:
 *   a true-black blade is not achievable on WS2812B, so the engine approximates
 *   "black" as a near-black body `{r:5,g:5,b:5}` framed by a bright white
 *   emitter + tip (the canonical Mandalorian Darksaber shape). The character
 *   color flavor for Zack — the prehistoric Mastodon purple — is carried by
 *   the clash + lockup + blast effect colors layered on top of the base
 *   gradient, since the engine ignores `baseColor` for the `darksaber` style.
 */
export const POWER_RANGERS_PRESETS: Preset[] = [
  // ── Red Ranger (Jason / Tyrannosaurus) ─────────────────────────
  {
    id: 'pop-mmpr-red',
    name: 'Red Ranger',
    character: 'Jason Lee Scott (Red Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Jason leads the team and fights with the Power Sword. A strong, steady red.',
    config: {
      name: 'RedRanger',
      baseColor: { r: 255, g: 30, b: 30 },
      clashColor: { r: 255, g: 200, b: 200 },
      lockupColor: { r: 255, g: 80, b: 80 },
      blastColor: { r: 255, g: 220, b: 200 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.22,
      noiseLevel: 0.02,
    },
  },

  // ── Blue Ranger (Billy / Triceratops) ──────────────────────────
  {
    id: 'pop-mmpr-blue',
    name: 'Blue Ranger',
    character: 'Billy Cranston (Blue Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Billy is the inventor of the team and fights with the Power Lance. A deep, steady blue.',
    config: {
      name: 'BlueRanger',
      baseColor: { r: 30, g: 80, b: 255 },
      clashColor: { r: 180, g: 200, b: 255 },
      lockupColor: { r: 80, g: 140, b: 255 },
      blastColor: { r: 220, g: 230, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.22,
      noiseLevel: 0.02,
    },
  },

  // ── Yellow Ranger (Trini / Saber-Tooth) ────────────────────────
  {
    id: 'pop-mmpr-yellow',
    name: 'Yellow Ranger',
    character: 'Trini Kwan (Yellow Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Trini fights with the two Power Daggers. A warm, steady yellow.',
    config: {
      name: 'YellowRanger',
      baseColor: { r: 255, g: 220, b: 0 },
      clashColor: { r: 255, g: 255, b: 200 },
      lockupColor: { r: 255, g: 240, b: 120 },
      blastColor: { r: 255, g: 250, b: 200 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.22,
      noiseLevel: 0.02,
    },
  },

  // ── Pink Ranger (Kimberly / Pterodactyl) ───────────────────────
  {
    id: 'pop-mmpr-pink',
    name: 'Pink Ranger',
    character: 'Kimberly Hart (Pink Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Kimberly fights with the Power Bow. A strong, steady pink.',
    config: {
      name: 'PinkRanger',
      baseColor: { r: 255, g: 100, b: 180 },
      clashColor: { r: 255, g: 220, b: 240 },
      lockupColor: { r: 255, g: 160, b: 210 },
      blastColor: { r: 255, g: 240, b: 250 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.22,
      noiseLevel: 0.02,
    },
  },

  // ── Black Ranger (Zack / Mastodon) ─────────────────────────────
  {
    id: 'pop-mmpr-black',
    name: 'Black Ranger',
    character: 'Zack Taylor (Black Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Zack fights with the Power Axe. Nearly black, with light at the hilt and the tip.',
    config: {
      name: 'BlackRanger',
      baseColor: { r: 5, g: 5, b: 5 },
      clashColor: { r: 200, g: 180, b: 220 },
      lockupColor: { r: 80, g: 60, b: 100 },
      blastColor: { r: 220, g: 200, b: 240 },
      style: 'darksaber',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 340,
      retractionMs: 440,
      shimmer: 0,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.04,
    },
  },

  // ── Green Ranger (Tommy / Dragonzord) ──────────────────────────
  {
    id: 'pop-mmpr-green',
    name: 'Green Ranger',
    character: 'Tommy Oliver (Green Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. Tommy plays his Dragon Dagger like a flute to call the Dragonzord. A bright green that slowly pulses.',
    config: {
      name: 'GreenRanger',
      baseColor: { r: 30, g: 255, b: 120 },
      clashColor: { r: 200, g: 255, b: 220 },
      lockupColor: { r: 100, g: 255, b: 160 },
      blastColor: { r: 220, g: 255, b: 230 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 340,
      retractionMs: 440,
      shimmer: 0.1,
      ledCount: 144,
      swingFxIntensity: 0.26,
      noiseLevel: 0.04,
    },
  },

  // ── White Ranger (Tommy / Saba / White Tiger) ──────────────────
  {
    id: 'pop-mmpr-white',
    name: 'White Ranger',
    character: 'Tommy Oliver (White Ranger)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Mighty Morphin Power Rangers. As the White Ranger, Tommy carries Saba, a sword that can talk. A pure white that slowly swells.',
    config: {
      name: 'WhiteRanger',
      baseColor: { r: 220, g: 228, b: 240 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 230, g: 240, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 380,
      retractionMs: 500,
      shimmer: 0.12,
      ledCount: 144,
      swingFxIntensity: 0.28,
      noiseLevel: 0.05,
    },
  },
];
