import type { Preset } from '../types.js';

/**
 * Sequel Trilogy character presets (Episodes VII-IX).
 *
 * Color values are sampled from film reference frames and adjusted
 * for Neopixel LED rendering on WS2812B strips at full brightness.
 */
export const SEQUEL_ERA_PRESETS: Preset[] = [
  // ── Kylo Ren ────────────────────────────────────────────────────

  {
    id: 'st-kylo-ren',
    name: 'Kylo Ren',
    character: 'Kylo Ren',
    era: 'sequel',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The cracked crystal inside makes this red blade crackle and flicker. Two short side blades let the extra heat out.',
    hiltNotes: 'Cross-shaped hilt with bare wiring and a rough finish.',
    topologyNotes: 'One main blade and two short side blades.',
    config: {
      name: 'KyloRen',
      baseColor: { r: 200, g: 10, b: 0 },
      clashColor: { r: 255, g: 200, b: 100 },
      lockupColor: { r: 255, g: 130, b: 0 },
      blastColor: { r: 255, g: 220, b: 180 },
      dragColor: { r: 255, g: 100, b: 0 },
      style: 'unstable',
      ignition: 'crackle',
      retraction: 'flickerOut',
      ignitionMs: 500,
      retractionMs: 400,
      shimmer: 0.6,
      ledCount: 144,
      unstableIntensity: 0.6,
      crossguard: true,
      quillonLength: 48,
      stutterCount: 4,
      noiseLevel: 0.2,
      swingFxIntensity: 0.5,
      effects: [{ type: 'bifurcate', bind: 'clash' }],
    },
  },

  // ── Rey (Anakin's / Skywalker Saber) ────────────────────────────

  {
    id: 'st-rey-blue',
    name: 'Rey (Skywalker Saber)',
    character: 'Rey',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Force Awakens. The Skywalker lightsaber calls to Rey on Takodana, and on Starkiller Base it flies to her hand. A bright, steady blue.',
    hiltNotes: 'The old Skywalker hilt. It breaks apart in The Last Jedi, and Rey repairs it.',
    config: {
      name: 'ReySkywalkerSaber',
      baseColor: { r: 0, g: 120, b: 255 },
      clashColor: { r: 190, g: 215, b: 255 },
      lockupColor: { r: 180, g: 200, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 255, g: 180, b: 0 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 350,
      shimmer: 0.04,
      ledCount: 144,
      swingFxIntensity: 0.3,
    },
  },

  // ── Rey (Yellow — Own Saber) ────────────────────────────────────

  {
    id: 'st-rey-yellow',
    name: 'Rey (Own Saber)',
    character: 'Rey',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Rise of Skywalker. The lightsaber Rey built herself and lights up at the end of the film. A warm golden yellow.',
    hiltNotes: 'Made with a part of her old quarterstaff. A turning ring switches it on.',
    config: {
      name: 'ReyYellow',
      baseColor: { r: 255, g: 200, b: 0 },
      clashColor: { r: 255, g: 240, b: 160 },
      lockupColor: { r: 255, g: 220, b: 80 },
      blastColor: { r: 255, g: 255, b: 220 },
      dragColor: { r: 200, g: 160, b: 0 },
      style: 'stable',
      ignition: 'wipe',
      retraction: 'fadeout',
      ignitionMs: 280,
      retractionMs: 350,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.02,
    },
  },

  // ── Luke Skywalker (TLJ) ───────────────────────────────────────

  {
    id: 'st-luke-tlj',
    name: 'Luke Skywalker (TLJ)',
    character: 'Luke Skywalker',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'base',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Last Jedi. The green blade from the flashbacks to the night in Ben Solo\'s hut. On Crait Luke appears with the blue Skywalker lightsaber instead.',
    hiltNotes: 'The same hilt as in Return of the Jedi.',
    config: {
      name: 'LukeTLJ',
      baseColor: { r: 0, g: 220, b: 40 },
      clashColor: { r: 180, g: 255, b: 180 },
      lockupColor: { r: 200, g: 255, b: 200 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 250,
      retractionMs: 350,
      shimmer: 0.03,
      ledCount: 144,
    },
  },

  // ── Leia Organa ─────────────────────────────────────────────────

  {
    id: 'st-leia',
    name: 'Leia Organa (TROS)',
    character: 'Leia Organa',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'base',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Rise of Skywalker. Leia\'s old lightsaber, which Rey takes along to Exegol and uses against the Emperor. A deep, steady blue.',
    hiltNotes: 'Luke kept it on Ahch-To until Rey needed it.',
    config: {
      name: 'LeiaST',
      baseColor: { r: 0, g: 100, b: 255 },
      clashColor: { r: 170, g: 200, b: 255 },
      lockupColor: { r: 160, g: 190, b: 255 },
      blastColor: { r: 220, g: 230, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 280,
      retractionMs: 380,
      shimmer: 0.04,
      ledCount: 144,
    },
  },

  // ── Ben Solo (Redeemed) ─────────────────────────────────────────

  {
    id: 'st-ben-solo',
    name: 'Ben Solo (Redeemed)',
    character: 'Ben Solo',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'base',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Rise of Skywalker. Ben Solo turns back to the light. On Exegol he fights with the Skywalker lightsaber, which Rey sends to him through the Force.',
    hiltNotes: 'The Skywalker hilt. He has thrown his own lightsaber into the sea on Kef Bir.',
    config: {
      name: 'BenSolo',
      baseColor: { r: 0, g: 120, b: 255 },
      clashColor: { r: 190, g: 215, b: 255 },
      lockupColor: { r: 180, g: 200, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 350,
      shimmer: 0.04,
      ledCount: 144,
    },
  },

  // ── Palpatine (TROS) ───────────────────────────────────────────

  {
    id: 'st-palpatine',
    name: 'Palpatine (TROS)',
    character: 'Palpatine',
    era: 'sequel',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'On Exegol the Emperor fights with lightning and never draws a lightsaber. This dark red blade with glowing embers is our own idea.',
    config: {
      name: 'PalpatineTROS',
      baseColor: { r: 255, g: 0, b: 0 },
      clashColor: { r: 255, g: 150, b: 50 },
      lockupColor: { r: 255, g: 80, b: 0 },
      blastColor: { r: 255, g: 180, b: 180 },
      dragColor: { r: 200, g: 0, b: 200 },
      style: 'cinder',
      ignition: 'crackle',
      retraction: 'drain',
      ignitionMs: 200,
      retractionMs: 300,
      shimmer: 0.22,
      ledCount: 144,
      noiseLevel: 0.1,
      swingFxIntensity: 0.25,
    },
  },

  // ── Finn (TFA) ─────────────────────────────────────────────────

  {
    id: 'st-finn',
    name: 'Finn (Skywalker Saber)',
    character: 'Finn',
    era: 'sequel',
    affiliation: 'jedi',
    tier: 'base',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Force Awakens. Finn fights with the Skywalker lightsaber on Takodana and against Kylo Ren on Starkiller Base. A bright, steady blue.',
    hiltNotes: 'The old Skywalker hilt.',
    config: {
      name: 'FinnSkywalker',
      baseColor: { r: 0, g: 120, b: 255 },
      clashColor: { r: 190, g: 215, b: 255 },
      lockupColor: { r: 180, g: 200, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 280,
      retractionMs: 350,
      shimmer: 0.06,
      ledCount: 144,
    },
  },

  // ── Snoke's Praetorian Guard ────────────────────────────────────

  {
    id: 'st-praetorian-guard',
    name: 'Praetorian Guard',
    character: 'Elite Praetorian Guard',
    era: 'sequel',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'on-screen',
    description:
      'Snoke\'s red guards from The Last Jedi. Their blades and whips are not lightsabers, but the edges glow. This red blade with moving light is inspired by them.',
    config: {
      name: 'PraetorianGuard',
      baseColor: { r: 255, g: 20, b: 10 },
      clashColor: { r: 255, g: 220, b: 180 },
      lockupColor: { r: 255, g: 100, b: 60 },
      blastColor: { r: 255, g: 180, b: 150 },
      style: 'plasma',
      ignition: 'wipe',
      retraction: 'fadeout',
      ignitionMs: 200,
      retractionMs: 250,
      shimmer: 0.1,
      ledCount: 144,
      frequency: 1.8,
      phaseSpeed: 0.6,
    },
  },

  // ── Rey (Dark Side Vision) ──────────────────────────────────────

  {
    id: 'st-rey-dark',
    name: 'Rey (Dark Side Vision)',
    character: 'Rey',
    era: 'sequel',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Rise of Skywalker. In the wreck of the Death Star Rey meets a dark version of herself with a red double-bladed lightsaber. The flicker is our own touch.',
    hiltNotes: 'Two hilts joined by a hinge. They fold out into one long weapon.',
    config: {
      name: 'ReyDarkVision',
      baseColor: { r: 255, g: 0, b: 10 },
      clashColor: { r: 255, g: 200, b: 100 },
      lockupColor: { r: 255, g: 100, b: 0 },
      blastColor: { r: 255, g: 150, b: 150 },
      dragColor: { r: 200, g: 0, b: 0 },
      style: 'unstable',
      ignition: 'fracture',
      retraction: 'implode',
      ignitionMs: 250,
      retractionMs: 300,
      shimmer: 0.3,
      ledCount: 144,
      flicker: 0.5,
      noiseLevel: 0.12,
      swingFxIntensity: 0.4,
    },
  },
];
