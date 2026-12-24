import type { Preset } from '../../types.js';

/**
 * Cereal & snack mascot pop-culture presets.
 *
 * Deeply silly, entirely unofficial fan tribute blades inspired by the
 * iconic spokes-characters of the American breakfast-and-vending-machine
 * industrial complex. None of these are real — nor is there any universe
 * in which Tony the Tiger wields a lightsaber — but if Kellogg's ever
 * decides to cross the streams, KyberStation is ready.
 *
 * Notes on era/affiliation:
 * - `era` uses `'expanded-universe'` because the Preset type's `Era` union
 *   does not include a dedicated pop-culture value. The
 *   `continuity: 'pop-culture'` field is the authoritative source for
 *   gallery filtering.
 * - `affiliation` is `'neutral'` for all entries — these mascots are
 *   beholden only to the dictates of their respective cereal box quests.
 *   Chester Cheetah leans a little chaotic, but we're not going to call
 *   him Sith over it.
 */
export const MASCOT_PRESETS: Preset[] = [
  // ── Tony the Tiger (Frosted Flakes) ─────────────────────────────
  {
    id: 'pop-mascot-tony-tiger',
    name: 'Tony the Tiger',
    character: 'Tony the Tiger',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The tiger from the Frosted Flakes box. A bright orange that is lighter in the middle of the blade.',
    config: {
      name: 'TonyTiger',
      baseColor: { r: 255, g: 140, b: 0 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 255, g: 180, b: 0 },
      blastColor: { r: 255, g: 240, b: 200 },
      style: 'gradient',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.12,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.04,
      gradientStops: [
        { position: 0, color: { r: 255, g: 100, b: 0 } },
        { position: 0.5, color: { r: 255, g: 170, b: 40 } },
        { position: 1, color: { r: 255, g: 120, b: 0 } },
      ],
    },
  },

  // ── Toucan Sam (Froot Loops) ────────────────────────────────────
  {
    id: 'pop-mascot-toucan-sam',
    name: 'Toucan Sam',
    character: 'Toucan Sam',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The bird from the Froot Loops box and his colorful beak. A rainbow from red at the hilt to purple at the tip.',
    config: {
      name: 'ToucanSam',
      baseColor: { r: 255, g: 140, b: 140 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 255, g: 240, b: 180 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'gradient',
      ignition: 'scroll',
      retraction: 'scroll',
      ignitionMs: 500,
      retractionMs: 600,
      shimmer: 0.18,
      ledCount: 144,
      swingFxIntensity: 0.35,
      noiseLevel: 0.06,
      gradientStops: [
        { position: 0, color: { r: 255, g: 40, b: 50 } },
        { position: 0.2, color: { r: 255, g: 140, b: 20 } },
        { position: 0.4, color: { r: 255, g: 230, b: 40 } },
        { position: 0.6, color: { r: 60, g: 220, b: 80 } },
        { position: 0.8, color: { r: 40, g: 120, b: 255 } },
        { position: 1, color: { r: 180, g: 60, b: 220 } },
      ],
    },
  },

  // ── Kool-Aid Man ────────────────────────────────────────────────
  {
    id: 'pop-mascot-kool-aid-man',
    name: 'Kool-Aid Man',
    character: 'Kool-Aid Man',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'A big glass pitcher that likes to come in through the wall. A cherry red that burns like fire and is there at once.',
    config: {
      name: 'KoolAid',
      baseColor: { r: 255, g: 20, b: 30 },
      clashColor: { r: 255, g: 200, b: 120 },
      lockupColor: { r: 255, g: 60, b: 20 },
      blastColor: { r: 255, g: 120, b: 80 },
      style: 'fire',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 150,
      retractionMs: 300,
      shimmer: 0.28,
      ledCount: 144,
      swingFxIntensity: 0.4,
      noiseLevel: 0.1,
    },
  },

  // ── Mr. Peanut (Planters) ───────────────────────────────────────
  {
    id: 'pop-mascot-mr-peanut',
    name: 'Mr. Peanut',
    character: 'Mr. Peanut',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description: 'The peanut with the top hat, the monocle and the cane. A light, steady tan.',
    config: {
      name: 'MrPeanut',
      baseColor: { r: 220, g: 190, b: 140 },
      clashColor: { r: 255, g: 230, b: 160 },
      lockupColor: { r: 240, g: 210, b: 150 },
      blastColor: { r: 255, g: 240, b: 200 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 380,
      retractionMs: 480,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.18,
      noiseLevel: 0.02,
    },
  },

  // ── Cap'n Crunch ────────────────────────────────────────────────
  {
    id: 'pop-mascot-capn-crunch',
    name: "Cap'n Crunch",
    character: "Cap'n Crunch",
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The captain from the cereal box, who sails a ship called the Guppy. A dark navy blue with golden clashes.',
    config: {
      name: 'CapnCrunch',
      baseColor: { r: 20, g: 40, b: 160 },
      clashColor: { r: 255, g: 220, b: 80 },
      lockupColor: { r: 60, g: 100, b: 200 },
      blastColor: { r: 255, g: 240, b: 180 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 360,
      retractionMs: 460,
      shimmer: 0.08,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.03,
    },
  },

  // ── Chester Cheetah (Cheetos) ───────────────────────────────────
  {
    id: 'pop-mascot-chester-cheetah',
    name: 'Chester Cheetah',
    character: 'Chester Cheetah',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The cheetah with the sunglasses from the Cheetos bag. A cheesy orange that flickers.',
    config: {
      name: 'ChesterCheetah',
      baseColor: { r: 255, g: 140, b: 50 },
      clashColor: { r: 255, g: 240, b: 180 },
      lockupColor: { r: 255, g: 160, b: 70 },
      blastColor: { r: 255, g: 200, b: 120 },
      style: 'unstable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 320,
      retractionMs: 420,
      shimmer: 0.3,
      ledCount: 144,
      swingFxIntensity: 0.4,
      noiseLevel: 0.18,
    },
  },

  // ── Mr. Clean ───────────────────────────────────────────────────
  {
    id: 'pop-mascot-mr-clean',
    name: 'Mr. Clean',
    character: 'Mr. Clean',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The bald man with the earring from the bottle of cleaner. A spotless, steady white.',
    config: {
      name: 'MrClean',
      baseColor: { r: 255, g: 255, b: 255 },
      clashColor: { r: 200, g: 230, b: 255 },
      lockupColor: { r: 230, g: 240, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 420,
      retractionMs: 500,
      shimmer: 0.2,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.04,
    },
  },

  // ── Lucky the Leprechaun (Lucky Charms) ─────────────────────────
  {
    id: 'pop-mascot-lucky-leprechaun',
    name: 'Lucky the Leprechaun',
    character: 'Lucky',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The leprechaun from the Lucky Charms box. Gold at the hilt, then all the colors of a rainbow up to the tip.',
    config: {
      name: 'LuckyLeprechaun',
      baseColor: { r: 255, g: 200, b: 60 },
      clashColor: { r: 255, g: 255, b: 200 },
      lockupColor: { r: 255, g: 220, b: 100 },
      blastColor: { r: 255, g: 240, b: 160 },
      style: 'gradient',
      ignition: 'scroll',
      retraction: 'standard',
      ignitionMs: 500,
      retractionMs: 600,
      shimmer: 0.25,
      ledCount: 144,
      swingFxIntensity: 0.35,
      noiseLevel: 0.08,
      gradientStops: [
        { position: 0, color: { r: 255, g: 200, b: 60 } },
        { position: 0.25, color: { r: 255, g: 80, b: 80 } },
        { position: 0.45, color: { r: 255, g: 180, b: 40 } },
        { position: 0.6, color: { r: 60, g: 220, b: 80 } },
        { position: 0.8, color: { r: 40, g: 140, b: 255 } },
        { position: 1, color: { r: 180, g: 80, b: 220 } },
      ],
    },
  },
];
