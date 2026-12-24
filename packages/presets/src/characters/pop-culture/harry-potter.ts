import type { Preset } from '../../types.js';

/**
 * Harry Potter pop-culture presets.
 *
 * Wand-inspired lightsaber blades for the Wizarding World's most iconic
 * spellcasters. Each preset interprets a character's signature magic or
 * weapon as a Neopixel blade aesthetic — the gold of the wand's sparks for Harry,
 * killing-curse green for Voldemort, blazing white for Lumos Maxima.
 *
 * Notes on era/affiliation:
 * - `era` uses `'expanded-universe'` because the Preset type's `Era` union
 *   does not include a dedicated pop-culture value. The `continuity:
 *   'pop-culture'` field is the authoritative source for gallery filtering.
 * - `affiliation` loosely maps: Dumbledore's Army / Order of the Phoenix
 *   lean `'jedi'` (light), Death Eaters lean `'sith'` (dark), ambiguous
 *   characters use `'neutral'` or `'other'`.
 */
export const HARRY_POTTER_PRESETS: Preset[] = [
  // -- Dumbledore (Elder Wand) -----------------------------------------
  {
    id: 'pop-harry-potter-dumbledore',
    name: 'Dumbledore (Elder Wand)',
    character: 'Albus Dumbledore',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The most powerful wand of all, one of the three Deathly Hallows. Dumbledore won it from Grindelwald. A warm, steady white.',
    config: {
      name: 'DumbledoreElderWand',
      baseColor: { r: 240, g: 235, b: 220 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 200, g: 195, b: 180 },
      blastColor: { r: 255, g: 250, b: 230 },
      dragColor: { r: 180, g: 160, b: 120 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 350,
      shimmer: 0.1,
      ledCount: 144,
      swingFxIntensity: 0.4,
    },
  },

  // -- Voldemort (Killing Curse) ---------------------------------------
  {
    id: 'pop-harry-potter-voldemort',
    name: 'Voldemort (Killing Curse)',
    character: 'Lord Voldemort',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The Killing Curse is a flash of green light, and Harry is the one who survived it. A green that starts in jumps and flickers hard.',
    config: {
      name: 'VoldemortKillingCurse',
      baseColor: { r: 40, g: 200, b: 60 },
      clashColor: { r: 180, g: 255, b: 120 },
      lockupColor: { r: 80, g: 220, b: 100 },
      blastColor: { r: 160, g: 255, b: 140 },
      dragColor: { r: 30, g: 160, b: 40 },
      style: 'unstable',
      ignition: 'stutter',
      retraction: 'flickerOut',
      ignitionMs: 250,
      retractionMs: 400,
      shimmer: 0.45,
      ledCount: 144,
      swingFxIntensity: 0.6,
      noiseLevel: 0.15,
    },
  },

  // -- Harry Potter (Holly Wand) ---------------------------------------
  {
    id: 'pop-harry-potter-harry',
    name: "Harry's Holly Wand",
    character: 'Harry Potter',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Holly wood with a feather from a phoenix. When Harry first waves it in the shop, red and gold sparks fly from it. A warm gold that slowly pulses.',
    config: {
      name: 'HarryHollyWand',
      baseColor: { r: 255, g: 210, b: 80 },
      clashColor: { r: 255, g: 255, b: 200 },
      lockupColor: { r: 255, g: 230, b: 120 },
      blastColor: { r: 255, g: 240, b: 160 },
      dragColor: { r: 200, g: 160, b: 40 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 350,
      shimmer: 0.15,
      ledCount: 144,
      swingFxIntensity: 0.45,
    },
  },

  // -- Hermione Granger ------------------------------------------------
  {
    id: 'pop-harry-potter-hermione',
    name: "Hermione's Vine Wand",
    character: 'Hermione Granger',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Vine wood with a core of dragon heartstring. The warm, steady amber is our own pick.',
    config: {
      name: 'HermioneVineWand',
      baseColor: { r: 255, g: 190, b: 90 },
      clashColor: { r: 255, g: 240, b: 180 },
      lockupColor: { r: 255, g: 210, b: 130 },
      blastColor: { r: 255, g: 230, b: 160 },
      dragColor: { r: 200, g: 140, b: 50 },
      style: 'stable',
      ignition: 'scroll',
      retraction: 'standard',
      ignitionMs: 280,
      retractionMs: 300,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.35,
    },
  },

  // -- Severus Snape ---------------------------------------------------
  {
    id: 'pop-harry-potter-snape',
    name: "Snape's Patronus",
    character: 'Severus Snape',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Snape\'s Patronus is a silver doe, the same animal as Lily\'s. A pale silver-blue that slowly swells.',
    config: {
      name: 'SnapePatronus',
      baseColor: { r: 190, g: 215, b: 240 },
      clashColor: { r: 200, g: 230, b: 240 },
      lockupColor: { r: 120, g: 180, b: 190 },
      blastColor: { r: 180, g: 220, b: 230 },
      dragColor: { r: 140, g: 170, b: 205 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'dissolve',
      ignitionMs: 400,
      retractionMs: 500,
      shimmer: 0.3,
      ledCount: 144,
      swingFxIntensity: 0.3,
    },
  },

  // -- Bellatrix Lestrange ---------------------------------------------
  {
    id: 'pop-harry-potter-bellatrix',
    name: "Bellatrix's Cruciatus",
    character: 'Bellatrix Lestrange',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Bellatrix Lestrange loves the curse that does nothing but hurt. The dark red-pink is our own pick. It flickers hard.',
    config: {
      name: 'BellatrixCruciatus',
      baseColor: { r: 160, g: 30, b: 80 },
      clashColor: { r: 255, g: 100, b: 140 },
      lockupColor: { r: 200, g: 60, b: 110 },
      blastColor: { r: 255, g: 140, b: 160 },
      dragColor: { r: 120, g: 20, b: 60 },
      style: 'unstable',
      ignition: 'crackle',
      retraction: 'flickerOut',
      ignitionMs: 280,
      retractionMs: 380,
      shimmer: 0.4,
      ledCount: 144,
      swingFxIntensity: 0.65,
      noiseLevel: 0.12,
    },
  },

  // -- Neville & Sword of Gryffindor ----------------------------------
  {
    id: 'pop-harry-potter-neville-gryffindor',
    name: 'Sword of Gryffindor',
    character: 'Neville Longbottom',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'A silver sword with rubies, made by goblins. Neville pulls it out of the Sorting Hat and kills the snake Nagini. A steady silver with ruby red clashes.',
    config: {
      name: 'SwordOfGryffindor',
      baseColor: { r: 192, g: 192, b: 192 },
      clashColor: { r: 200, g: 30, b: 40 },
      lockupColor: { r: 220, g: 80, b: 90 },
      blastColor: { r: 230, g: 220, b: 220 },
      dragColor: { r: 130, g: 130, b: 130 },
      style: 'stable',
      ignition: 'flash-fill',
      retraction: 'standard',
      ignitionMs: 350,
      retractionMs: 400,
      shimmer: 0.08,
      ledCount: 144,
      swingFxIntensity: 0.45,
    },
  },

  // -- Luna Lovegood ---------------------------------------------------
  {
    id: 'pop-harry-potter-luna',
    name: "Luna's Patronus",
    character: 'Luna Lovegood',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description: 'Luna\'s Patronus is a hare. The soft lavender is our own pick. It slowly pulses.',
    config: {
      name: 'LunaPatronus',
      baseColor: { r: 180, g: 150, b: 220 },
      clashColor: { r: 230, g: 210, b: 255 },
      lockupColor: { r: 200, g: 175, b: 240 },
      blastColor: { r: 220, g: 200, b: 255 },
      dragColor: { r: 140, g: 110, b: 180 },
      style: 'pulse',
      ignition: 'standard',
      retraction: 'dissolve',
      ignitionMs: 450,
      retractionMs: 550,
      shimmer: 0.2,
      ledCount: 144,
      swingFxIntensity: 0.25,
    },
  },

  // -- Draco Malfoy ----------------------------------------------------
  {
    id: 'pop-harry-potter-draco',
    name: "Draco's Hawthorn Wand",
    character: 'Draco Malfoy',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Hawthorn wood with a unicorn hair. Harry takes it from Draco and later beats Voldemort with it. A pale green with fast bands of light.',
    config: {
      name: 'DracoHawthornWand',
      baseColor: { r: 140, g: 180, b: 150 },
      clashColor: { r: 220, g: 240, b: 225 },
      lockupColor: { r: 170, g: 200, b: 175 },
      blastColor: { r: 200, g: 230, b: 210 },
      dragColor: { r: 100, g: 140, b: 110 },
      style: 'photon',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 350,
      shimmer: 0.18,
      ledCount: 144,
      swingFxIntensity: 0.35,
    },
  },

  // -- Lumos Maxima ----------------------------------------------------
  {
    id: 'pop-harry-potter-lumos-maxima',
    name: 'Lumos Maxima',
    character: 'Utility Spell',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'other',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Lumos lights up the tip of a wand, and Lumos Maxima makes the light much stronger. A bright white that is there at once.',
    config: {
      name: 'LumosMaxima',
      baseColor: { r: 250, g: 250, b: 255 },
      clashColor: { r: 255, g: 255, b: 255 },
      lockupColor: { r: 230, g: 230, b: 240 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 200, g: 200, b: 210 },
      style: 'stable',
      ignition: 'flash-fill',
      retraction: 'dissolve',
      ignitionMs: 200,
      retractionMs: 300,
      shimmer: 0.35,
      ledCount: 144,
      swingFxIntensity: 0.5,
    },
  },
];
