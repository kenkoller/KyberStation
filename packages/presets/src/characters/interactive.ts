import type { Preset } from '../types.js';

/**
 * Blades that react to how the saber is held, swung and hit. Designed and
 * approved on a real saber (89sabers V3.9-BT, 2026-12-23), then added here
 * with the same main colors and timing. Side shades are now worked out from the
 * main color, so a few differ slightly from the approved code.
 *
 * The last four (Two Spells, Fuel Gauge, Combo, Echo) are checked against
 * ProffieOS's code but have not been on a saber yet.
 */
const interactive = (
  id: string,
  style: string,
  name: string,
  description: string,
  baseColor: Preset['config']['baseColor'],
  rest: Pick<Preset['config'], 'ignition' | 'retraction' | 'ignitionMs' | 'retractionMs'> & Partial<Preset['config']>,
): Preset => ({
  id: `interactive-${id}`,
  name,
  character: 'Interactive',
  era: 'expanded-universe',
  affiliation: 'other',
  tier: 'detailed',
  continuity: 'creative',
  screenAccurate: false,
  author: 'KyberStation',
  description,
  config: {
    name,
    baseColor,
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 80 },
    blastColor: { r: 255, g: 255, b: 255 },
    style,
    shimmer: 0,
    ledCount: 144,
    ...rest,
  },
});

export const INTERACTIVE_PRESETS: Preset[] = [
  interactive('duality', 'duality', 'Duality', 'Raise the blade and it turns blue, lower it and it turns red. In between it is every purple on the way.',
    { r: 0, g: 60, b: 255 }, { ignition: 'center', retraction: 'center', ignitionMs: 400, retractionMs: 500 }),
  interactive('hourglass', 'hourglass', 'Hourglass', 'Point it down and sand pours to the tip. Turn it over to pour it back.',
    { r: 255, g: 120, b: 0 }, { ignition: 'scroll', retraction: 'fadeout', ignitionMs: 700, retractionMs: 700 }),
  interactive('high-striker', 'highStriker', 'High Striker', 'Hit something. The harder the hit, the higher the light climbs. A very hard one rings the bell.',
    { r: 70, g: 0, b: 163 }, { ignition: 'stutter', retraction: 'standard', ignitionMs: 700, retractionMs: 500 }),
  interactive('kinetic-battery', 'kineticBattery', 'Kinetic Battery', 'Five swings charge it. A clash lets it all go.',
    { r: 0, g: 60, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500 }),
  interactive('battle-scars', 'battleScars', 'Battle Scars', 'Every clash leaves a glowing burn that cools for seven seconds. Blasts leave green ones.',
    { r: 70, g: 0, b: 220 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 350, retractionMs: 600 }),
  interactive('meltdown', 'meltdown', 'Meltdown', 'Hold a lockup for five seconds. The contact point glows, spreads and goes white hot.',
    { r: 0, g: 70, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500, lockupColor: { r: 255, g: 40, b: 0 } }),
  interactive('zen', 'zen', 'Zen', 'Hold still and it breathes. Move and the calm breaks.',
    { r: 20, g: 220, b: 170 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 900, retractionMs: 1200 }),
  interactive('frequency', 'frequency', 'Frequency', 'Twist slowly to tune the bands, like finding a radio station.',
    { r: 0, g: 255, b: 160 }, { ignition: 'glitch', retraction: 'standard', ignitionMs: 500, retractionMs: 500 }),
  interactive('comet', 'comet', 'Comet', 'Swing sharply to throw a comet to the tip.',
    { r: 150, g: 0, b: 255 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 600, retractionMs: 800 }),
  interactive('living-darksaber', 'livingDarksaber', 'Living Darksaber', 'Black with white ends at rest. Swing it and it crackles.',
    { r: 150, g: 170, b: 255 }, { ignition: 'wipe', retraction: 'standard', ignitionMs: 220, retractionMs: 350 }),
  interactive('dragons-breath', 'dragonsBreath', "Dragon's Breath", 'Embers at rest. Swing to feed the green fire.',
    { r: 0, g: 255, b: 20 }, { ignition: 'crackle', retraction: 'fadeout', ignitionMs: 500, retractionMs: 800 }),
  interactive('ghost', 'ghost', 'Ghost', 'Almost invisible until you swing it.',
    { r: 0, g: 210, b: 255 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 700, retractionMs: 900 }),
  interactive('light-painter', 'lightPainter', 'Rainbow Rings', 'Swing it in the dark. It draws rings in the air, in all the colors of the rainbow.',
    { r: 255, g: 0, b: 40 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 400, retractionMs: 500 }),
  interactive('two-spells', 'twoSpells', 'Two Spells', 'Hold Aux and twist. Right freezes the blade for three seconds, left sets it on fire.',
    { r: 120, g: 0, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500 }),
  interactive('fuel-gauge', 'fuelGauge', 'Fuel Gauge', 'Point it straight down and the blade shows how much battery is left, green to red.',
    { r: 0, g: 130, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 300, retractionMs: 500 }),
  interactive('combo', 'combo', 'Combo', 'Clashes in quick succession climb through the colors to a white crackle. Three seconds without one and it starts over.',
    { r: 0, g: 80, b: 255 }, { ignition: 'standard', retraction: 'standard', ignitionMs: 250, retractionMs: 400 }),
  interactive('echo', 'echo', 'Echo', 'Rings like a bell. A clash makes it shimmer for exactly as long as the sound lasts.',
    { r: 0, g: 200, b: 160 }, { ignition: 'standard', retraction: 'fadeout', ignitionMs: 500, retractionMs: 800 }),
];
