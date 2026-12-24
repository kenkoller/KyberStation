import type { Preset } from '../../types.js';

/**
 * Adult-animation pop-culture presets.
 *
 * Fan tribute blades inspired by late-night animation and adult cartoon
 * franchises. None are screen-accurate lightsaber appearances — they're
 * interpretations of character signatures translated to Neopixel blade
 * aesthetics.
 *
 * Notes on era/affiliation:
 * - `era` uses `'expanded-universe'` because the Preset type's `Era` union does
 *   not include a dedicated pop-culture value. The `continuity: 'pop-culture'`
 *   field is the authoritative source for gallery filtering.
 * - `affiliation` is `'jedi'` for Samurai Jack (divine weapon vs. evil),
 *   `'sith'` for Brock (chaotic violence), and `'other'` / `'neutral'` for
 *   figures outside the axis.
 */
export const ADULT_ANIMATION_PRESETS: Preset[] = [
  // ── Rick's Portal Gun (Rick and Morty) ─────────────────────────
  {
    id: 'pop-rick-portal-gun',
    name: 'Portal Gun Green',
    character: 'Rick Sanchez (Rick and Morty)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'other',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Rick and Morty. The gun that opens a door to another universe. A yellow-green with a very strong shimmer and flicker.',
    config: {
      name: 'PortalGun',
      baseColor: { r: 150, g: 255, b: 50 },
      clashColor: { r: 240, g: 255, b: 200 },
      lockupColor: { r: 200, g: 255, b: 120 },
      blastColor: { r: 255, g: 255, b: 220 },
      style: 'unstable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 360,
      retractionMs: 480,
      shimmer: 0.6,
      ledCount: 144,
      swingFxIntensity: 0.4,
      noiseLevel: 0.22,
    },
  },

  // ── Samurai Jack — Katana of Righteousness ─────────────────────
  {
    id: 'pop-samurai-jack-katana',
    name: 'Katana of Righteousness',
    character: 'Samurai Jack',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'jedi',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Samurai Jack. The gods Ra, Rama and Odin forged this sword, the only weapon that can hurt the demon Aku. A clear white that slowly swells.',
    config: {
      name: 'KatanaRighteousness',
      baseColor: { r: 232, g: 230, b: 222 },
      clashColor: { r: 255, g: 240, b: 180 },
      lockupColor: { r: 255, g: 250, b: 220 },
      blastColor: { r: 255, g: 255, b: 240 },
      style: 'rotoscope',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 420,
      retractionMs: 560,
      shimmer: 0.12,
      ledCount: 144,
      swingFxIntensity: 0.3,
      noiseLevel: 0.04,
    },
  },

  // ── Master Shake (Aqua Teen Hunger Force) ──────────────────────
  {
    id: 'pop-atf-master-shake',
    name: 'Master Shake',
    character: 'Master Shake (Aqua Teen Hunger Force)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Aqua Teen Hunger Force. A talking milkshake with a big mouth and little to show for it. A pale, steady pink.',
    config: {
      name: 'MasterShake',
      baseColor: { r: 255, g: 220, b: 230 },
      clashColor: { r: 255, g: 240, b: 250 },
      lockupColor: { r: 255, g: 230, b: 240 },
      blastColor: { r: 255, g: 250, b: 255 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 320,
      retractionMs: 420,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.18,
      noiseLevel: 0.02,
    },
  },

  // ── Meatwad (Aqua Teen Hunger Force) ───────────────────────────
  {
    id: 'pop-atf-meatwad',
    name: 'Meatwad',
    character: 'Meatwad (Aqua Teen Hunger Force)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'neutral',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'Aqua Teen Hunger Force. A kind ball of meat who can change his shape. A dark, steady red-brown.',
    config: {
      name: 'Meatwad',
      baseColor: { r: 150, g: 30, b: 10 },
      clashColor: { r: 255, g: 160, b: 120 },
      lockupColor: { r: 200, g: 70, b: 40 },
      blastColor: { r: 255, g: 180, b: 140 },
      style: 'stable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 320,
      retractionMs: 420,
      shimmer: 0.06,
      ledCount: 144,
      swingFxIntensity: 0.2,
      noiseLevel: 0.03,
    },
  },

  // ── Brock Samson (Venture Bros) ────────────────────────────────
  {
    id: 'pop-vb-brock-samson',
    name: 'Brock Samson',
    character: 'Brock Samson (The Venture Bros)',
    era: 'expanded-universe',
    continuity: 'pop-culture',
    affiliation: 'sith',
    tier: 'detailed',
    screenAccurate: false,
    author: 'KyberStation',
    description:
      'The Venture Bros. The bodyguard of the Venture family, who likes his knife better than any gun. A blood red that flickers hard.',
    config: {
      name: 'BrockSamson',
      baseColor: { r: 200, g: 20, b: 20 },
      clashColor: { r: 255, g: 180, b: 180 },
      lockupColor: { r: 240, g: 60, b: 50 },
      blastColor: { r: 255, g: 200, b: 200 },
      style: 'unstable',
      ignition: 'standard',
      retraction: 'standard',
      ignitionMs: 360,
      retractionMs: 460,
      shimmer: 0.4,
      ledCount: 144,
      swingFxIntensity: 0.4,
      noiseLevel: 0.15,
    },
  },
];
