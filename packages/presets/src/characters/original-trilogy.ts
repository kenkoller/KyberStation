import type { Preset } from '../types.js';

/**
 * Original Trilogy character presets (Episodes IV-VI).
 *
 * Color values are sampled from film reference frames and adjusted
 * for Neopixel LED rendering on WS2812B strips at full brightness.
 */
export const ORIGINAL_TRILOGY_PRESETS: Preset[] = [
  // ── Luke Skywalker ──────────────────────────────────────────────

  {
    id: 'ot-luke-anh',
    name: 'Luke Skywalker (ANH)',
    character: 'Luke Skywalker',
    era: 'original-trilogy',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'A New Hope. The lightsaber of Luke\'s father, handed over by Obi-Wan on Tatooine. A bright blue blade with a soft, slow swell in the light.',
    hiltNotes:
      'The film prop was made from an old Graflex camera flash handle, with black grips and a D-ring.',
    config: {
      name: 'LukeANH',
      baseColor: { r: 0, g: 135, b: 255 },
      clashColor: { r: 200, g: 220, b: 255 },
      lockupColor: { r: 200, g: 200, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 255, g: 180, b: 0 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.05,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.02,
    },
  },

  {
    id: 'ot-luke-esb',
    name: 'Luke Skywalker (ESB)',
    character: 'Luke Skywalker',
    era: 'original-trilogy',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Empire Strikes Back. The same lightsaber as before, in a slightly deeper blue. Luke loses it together with his hand in the duel at Cloud City.',
    hiltNotes: 'The same kind of Graflex camera flash handle as in A New Hope.',
    config: {
      name: 'LukeESB',
      baseColor: { r: 0, g: 120, b: 255 },
      clashColor: { r: 180, g: 210, b: 255 },
      lockupColor: { r: 180, g: 200, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 255, g: 160, b: 0 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 300,
      retractionMs: 400,
      shimmer: 0.04,
      ledCount: 144,
      swingFxIntensity: 0.35,
      noiseLevel: 0.02,
    },
  },

  {
    id: 'ot-luke-rotj',
    name: 'Luke Skywalker (ROTJ)',
    character: 'Luke Skywalker',
    era: 'original-trilogy',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'Return of the Jedi. The lightsaber Luke built himself, and the first green blade seen in the films.',
    hiltNotes: 'Modeled on Obi-Wan\'s hilt, with a thin neck, a ribbed grip and a control box.',
    config: {
      name: 'LukeROTJ',
      baseColor: { r: 0, g: 220, b: 40 },
      clashColor: { r: 180, g: 255, b: 180 },
      lockupColor: { r: 200, g: 255, b: 200 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 255, g: 220, b: 80 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 250,
      retractionMs: 350,
      shimmer: 0.03,
      ledCount: 144,
      swingFxIntensity: 0.35,
      noiseLevel: 0.01,
    },
  },

  // ── Darth Vader ─────────────────────────────────────────────────

  {
    id: 'ot-vader',
    name: 'Darth Vader',
    character: 'Darth Vader',
    era: 'original-trilogy',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The deep red blade of Darth Vader. The light swells slowly, and clashes and lockups glow orange.',
    hiltNotes:
      'The film prop was made from an MPP camera flash handle, with a black shroud and black grips.',
    config: {
      name: 'Vader',
      baseColor: { r: 230, g: 10, b: 10 },
      clashColor: { r: 255, g: 180, b: 80 },
      lockupColor: { r: 255, g: 100, b: 0 },
      blastColor: { r: 255, g: 200, b: 200 },
      dragColor: { r: 255, g: 80, b: 0 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 400,
      retractionMs: 400,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.03,
    },
  },

  // ── Obi-Wan Kenobi ─────────────────────────────────────────────

  {
    id: 'ot-obiwan-anh',
    name: 'Obi-Wan Kenobi (ANH)',
    character: 'Obi-Wan Kenobi',
    era: 'original-trilogy',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'A New Hope. The blade Obi-Wan draws in the Mos Eisley cantina and against Vader on the Death Star. A little lighter than Luke\'s blue.',
    hiltNotes:
      'The film prop was put together from found parts, among them a grenade, a piece of a jet engine and a sink knob.',
    config: {
      name: 'ObiWanANH',
      baseColor: { r: 0, g: 155, b: 255 },
      clashColor: { r: 200, g: 225, b: 255 },
      lockupColor: { r: 180, g: 210, b: 255 },
      blastColor: { r: 255, g: 255, b: 255 },
      dragColor: { r: 255, g: 180, b: 0 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 350,
      retractionMs: 450,
      shimmer: 0.08,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.04,
    },
  },

  // ── Leia Organa ─────────────────────────────────────────────────

  {
    id: 'ot-leia',
    name: 'Leia Organa',
    character: 'Leia Organa',
    era: 'original-trilogy',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The deep blue blade Leia used when she trained with Luke after the Battle of Endor. We see it in a flashback in The Rise of Skywalker.',
    hiltNotes: 'A slim hilt in silver and gold tones.',
    config: {
      name: 'LeiaOT',
      baseColor: { r: 0, g: 100, b: 255 },
      clashColor: { r: 170, g: 200, b: 255 },
      lockupColor: { r: 160, g: 190, b: 255 },
      blastColor: { r: 220, g: 230, b: 255 },
      dragColor: { r: 255, g: 180, b: 40 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 280,
      retractionMs: 380,
      shimmer: 0.04,
      ledCount: 144,
    },
  },

  // ── Darth Vader (ESB duel) ─────────────────────────────────────

  {
    id: 'ot-vader-esb',
    name: 'Darth Vader (ESB)',
    character: 'Darth Vader',
    era: 'original-trilogy',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: true,
    author: 'on-screen',
    description:
      'The Empire Strikes Back. Vader\'s blade from the duel with Luke in the carbon freezing chamber on Cloud City. A touch pinker than our other Vader blade.',
    config: {
      name: 'VaderESB',
      baseColor: { r: 230, g: 20, b: 30 },
      clashColor: { r: 255, g: 200, b: 120 },
      lockupColor: { r: 255, g: 120, b: 40 },
      blastColor: { r: 255, g: 210, b: 200 },
      dragColor: { r: 255, g: 100, b: 0 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 380,
      retractionMs: 480,
      shimmer: 0.07,
      ledCount: 144,
      swingFxIntensity: 0.25,
      noiseLevel: 0.03,
    },
  },

];
