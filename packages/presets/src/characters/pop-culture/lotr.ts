import type { Preset } from '../../types.js';

/**
 * Lord of the Rings pop-culture presets.
 *
 * Fan tribute blades inspired by the named swords and rings of Middle-earth.
 * None of these are screen-accurate lightsaber appearances — they're
 * interpretations of sword/ring lore translated to Neopixel blade aesthetics.
 *
 * Notes on era/affiliation:
 * - `era` uses `'expanded-universe'` because the Preset type's `Era` union does
 *   not include a dedicated pop-culture value. The `continuity: 'pop-culture'`
 *   field is the authoritative source for gallery filtering.
 * - `affiliation` uses `'other'` for most entries; Elven/Mannish hero swords
 *   lean `'jedi'` (noble/light), Morgul/Nazgûl/Sauron artefacts lean `'sith'`
 *   (corrupt/dark), and ambiguous weapons (Gurthang, One Ring) use `'other'`.
 */
export const LOTR_PRESETS: Preset[] = [
  // ── Glamdring ───────────────────────────────────────────────────
  {
    id: 'pop-lotr-glamdring',
    name: 'Glamdring',
    character: 'Gandalf',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Gandalf\'s sword was made by the Elves of Gondolin and found in a troll cave. In the books it glows when orcs are near. A pale blue that slowly pulses.',
    config: {
      name: 'Glamdring',
      baseColor: { r: 180, g: 220, b: 255 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 220, g: 240, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 320,
      retractionMs: 420,
      shimmer: 0.08,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.03,
    },
  },

  // ── Sting ───────────────────────────────────────────────────────
  {
    id: 'pop-lotr-sting',
    name: 'Sting',
    character: 'Bilbo / Frodo Baggins',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The Elven dagger that Bilbo finds in a troll cave and later gives to Frodo. It glows blue when orcs are near. A light blue that slowly pulses.',
    config: {
      name: 'Sting',
      baseColor: { r: 150, g: 210, b: 255 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 200, g: 230, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 220,
      retractionMs: 320,
      shimmer: 0.1,
      ledCount: 72,
      swingFxIntensity: 0.25,
      noiseLevel: 0.03,
    },
  },

  // ── Andúril ─────────────────────────────────────────────────────
  {
    id: 'pop-lotr-anduril',
    name: 'Andúril',
    character: 'Aragorn',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Aragorn\'s sword, the Flame of the West. The Elves of Rivendell forge it again from the pieces of Narsil. A warm white that slowly swells.',
    config: {
      name: 'Anduril',
      baseColor: { r: 240, g: 230, b: 200 },
      clashColor: { r: 255, g: 200, b: 120 },
      lockupColor: { r: 255, g: 220, b: 160 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'rotoscope',
      ignition: 'flash-fill',
      retraction: 'standard',
      ignitionMs: 500,
      retractionMs: 500,
      shimmer: 0.12,
      ledCount: 144,
      swingFxIntensity: 0.3,
      noiseLevel: 0.04,
    },
  },

  // ── Narsil (broken) ─────────────────────────────────────────────
  {
    id: 'pop-lotr-narsil-broken',
    name: 'Narsil (Broken)',
    character: 'Elendil / Isildur',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Elendil\'s sword breaks when he falls in the fight against Sauron. Isildur cuts the One Ring from Sauron\'s hand with what is left. A dim, flickering gray.',
    config: {
      name: 'NarsilBroken',
      baseColor: { r: 180, g: 180, b: 190 },
      clashColor: { r: 220, g: 220, b: 230 },
      lockupColor: { r: 200, g: 200, b: 220 },
      blastColor: { r: 240, g: 240, b: 255 },
      style: 'unstable',
      ignition: 'stab',
      retraction: 'flickerOut',
      ignitionMs: 600,
      retractionMs: 800,
      shimmer: 0.45,
      ledCount: 64,
      swingFxIntensity: 0.15,
      noiseLevel: 0.12,
    },
  },

  // ── Orcrist ─────────────────────────────────────────────────────
  {
    id: 'pop-lotr-orcrist',
    name: 'Orcrist',
    character: 'Thorin Oakenshield',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The Goblin-cleaver, found in the same troll cave as Glamdring and carried by Thorin Oakenshield. A pale blue-green that slowly pulses.',
    config: {
      name: 'Orcrist',
      baseColor: { r: 160, g: 230, b: 220 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 200, g: 240, b: 230 },
      blastColor: { r: 240, g: 255, b: 250 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 320,
      retractionMs: 420,
      shimmer: 0.08,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.03,
    },
  },

  // ── Gurthang ────────────────────────────────────────────────────
  {
    id: 'pop-lotr-gurthang',
    name: 'Gurthang',
    character: 'Túrin Turambar',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'other',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The black sword of Túrin, forged from the iron of a fallen star. Before his death it speaks to him. Nearly black, with light at the hilt and the tip and red clashes.',
    config: {
      name: 'Gurthang',
      baseColor: { r: 5, g: 5, b: 5 },
      clashColor: { r: 255, g: 40, b: 20 },
      lockupColor: { r: 200, g: 30, b: 15 },
      blastColor: { r: 255, g: 80, b: 40 },
      style: 'darksaber',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 420,
      retractionMs: 500,
      shimmer: 0,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.05,
    },
  },

  // ── Morgul-blade ────────────────────────────────────────────────
  {
    id: 'pop-lotr-morgul-blade',
    name: 'Morgul-blade',
    character: 'Witch-king of Angmar',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The cursed knife that wounds Frodo on Weathertop. A splinter of it stays in the wound and moves toward his heart. A flickering purple with sickly green clashes.',
    config: {
      name: 'MorgulBlade',
      baseColor: { r: 120, g: 50, b: 180 },
      clashColor: { r: 180, g: 255, b: 100 },
      lockupColor: { r: 140, g: 200, b: 80 },
      blastColor: { r: 200, g: 255, b: 150 },
      style: 'unstable',
      ignition: 'crackle',
      retraction: 'dissolve',
      ignitionMs: 500,
      retractionMs: 700,
      shimmer: 0.55,
      ledCount: 72,
      swingFxIntensity: 0.35,
      noiseLevel: 0.18,
    },
  },

  // ── Herugrim ────────────────────────────────────────────────────
  {
    id: 'pop-lotr-herugrim',
    name: 'Herugrim',
    character: 'Théoden King',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The sword of King Théoden of Rohan, which he takes up again when he is free of Saruman\'s spell. The warm gold is our own pick.',
    config: {
      name: 'Herugrim',
      baseColor: { r: 255, g: 210, b: 100 },
      clashColor: { r: 255, g: 240, b: 180 },
      lockupColor: { r: 255, g: 220, b: 140 },
      blastColor: { r: 255, g: 255, b: 220 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 340,
      retractionMs: 440,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.02,
    },
  },

  // ── Narya (Ring of Fire) ────────────────────────────────────────
  {
    id: 'pop-lotr-narya',
    name: 'Narya (Ring of Fire)',
    character: 'Gandalf (bearer)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'One of the three rings of the Elves, set with a red stone. Gandalf wears it to give others courage. A red-orange that burns like a fire.',
    config: {
      name: 'Narya',
      baseColor: { r: 255, g: 80, b: 30 },
      clashColor: { r: 255, g: 220, b: 120 },
      lockupColor: { r: 255, g: 140, b: 60 },
      blastColor: { r: 255, g: 200, b: 100 },
      style: 'fire',
      ignition: 'flash-fill',
      retraction: 'drain',
      ignitionMs: 420,
      retractionMs: 600,
      shimmer: 0.22,
      ledCount: 144,
      swingFxIntensity: 0.3,
      noiseLevel: 0.08,
    },
  },

  // ── One Ring (inscribed) ────────────────────────────────────────
  {
    id: 'pop-lotr-one-ring',
    name: 'One Ring (Inscribed)',
    character: 'Sauron',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Sauron\'s ring looks plain until fire makes the writing on it glow. The blade is dark at the hilt and turns to fiery orange at the tip.',
    config: {
      name: 'OneRing',
      baseColor: { r: 20, g: 8, b: 5 },
      clashColor: { r: 255, g: 180, b: 40 },
      lockupColor: { r: 255, g: 60, b: 10 },
      blastColor: { r: 255, g: 140, b: 30 },
      style: 'gradient',
      ignition: 'crackle',
      retraction: 'drain',
      ignitionMs: 700,
      retractionMs: 900,
      shimmer: 0.3,
      ledCount: 144,
      swingFxIntensity: 0.15,
      noiseLevel: 0.14,
      gradientStops: [
        { position: 0, color: { r: 30, g: 10, b: 5 } },
        { position: 0.5, color: { r: 180, g: 40, b: 10 } },
        { position: 1, color: { r: 255, g: 120, b: 20 } },
      ],
    },
  },
];
