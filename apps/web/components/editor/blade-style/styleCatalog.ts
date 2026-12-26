// ─── Blade-style catalog — Sidebar A/B v2 Phase 2 ──────────────────────
//
// Shared by BladeStyleColumnA (the list), BladeStyleColumnB (the deep-editor
// header) and StylePanel (phones).
//
// Kept alongside the column components rather than promoted to /lib
// because it's the single source of truth for ONE feature (the A/B
// blade-style section). When more sections migrate to A/B and want
// similar catalogs (color presets, ignition flavors), each can keep its
// own catalog colocated with its column components — the lib boundary
// gets crossed only when a piece is actually consumed by ≥2 features.

import { AIR_STYLE, isAirStyle } from '@kyberstation/codegen';

export interface BladeStyleCatalogEntry {
  id: string;
  label: string;
  desc: string;
}

/** What to move to see a style react. */
export type MotionInput = 'angle' | 'twist' | 'swing' | 'clash' | 'lockup' | 'spells' | 'battery' | 'none';

/** Styles that answer to motion, sound or clashes. Shared by every style picker. */
export const INTERACTIVE_STYLES: ReadonlyArray<BladeStyleCatalogEntry & { input: MotionInput }> = [
  { id: 'rollingStar', label: 'Rolling Star', desc: 'Tilt it and a star rolls to the low end', input: 'angle' },
  { id: 'fury', label: 'Fury', desc: 'Keep swinging and it heats up from the hilt', input: 'swing' },
  { id: 'kyberDial', label: 'Kyber Dial', desc: 'Twist the hilt to change color', input: 'twist' },
  { id: 'soundMeter', label: 'Sound Meter', desc: "Level meter for the saber's own sound", input: 'swing' },
  { id: 'storm', label: 'Storm', desc: 'Dark cloud, lightning on hard swings', input: 'swing' },
  { id: 'resonance', label: 'Resonance', desc: 'Every clash moves it to the next color', input: 'clash' },
  { id: 'heartbeat', label: 'Heartbeat', desc: 'Double pulse that races when you move', input: 'swing' },
  { id: 'duality', label: 'Duality', desc: 'Raise it for one color, lower it for the other', input: 'angle' },
  { id: 'hourglass', label: 'Hourglass', desc: 'Turn it over and sand pours to the low end', input: 'angle' },
  { id: 'highStriker', label: 'High Striker', desc: 'The harder the clash, the higher it climbs', input: 'clash' },
  { id: 'kineticBattery', label: 'Kinetic Battery', desc: 'Swings charge it, a clash lets it go', input: 'swing' },
  { id: 'battleScars', label: 'Battle Scars', desc: 'Every clash leaves a burn that slowly cools', input: 'clash' },
  { id: 'meltdown', label: 'Meltdown', desc: 'Hold a lockup until it goes white hot', input: 'lockup' },
  { id: 'zen', label: 'Zen', desc: 'Breathes at rest, breaks when you move', input: 'swing' },
  { id: 'frequency', label: 'Frequency', desc: 'Twist slowly to tune the bands', input: 'twist' },
  { id: 'comet', label: 'Comet', desc: 'A sharp swing throws a streak to the tip', input: 'swing' },
  { id: 'livingDarksaber', label: 'Living Darksaber', desc: 'Black at rest, crackles when swung', input: 'swing' },
  { id: 'dragonsBreath', label: "Dragon's Breath", desc: 'Embers that turn to fire while you swing', input: 'swing' },
  { id: 'ghost', label: 'Ghost', desc: 'Almost invisible until you swing it', input: 'swing' },
  { id: 'lightPainter', label: 'Light Painter', desc: 'Dots that draw rainbow rings in the air', input: 'none' },
  { id: 'twoSpells', label: 'Two Spells', desc: 'Hold Aux and twist to freeze it or set it on fire', input: 'spells' },
  { id: 'fuelGauge', label: 'Fuel Gauge', desc: 'Point it straight down to see the battery', input: 'battery' },
  { id: 'combo', label: 'Combo', desc: 'Quick clashes climb through the colors', input: 'clash' },
  { id: 'echo', label: 'Echo', desc: 'Shimmers for as long as the clash sound', input: 'clash' },
];

export const BLADE_STYLES: ReadonlyArray<BladeStyleCatalogEntry> = [
  { id: 'stable',         label: 'Stable',          desc: 'One steady color, with a little shimmer if you want it' },
  { id: 'unstable',       label: 'Unstable',        desc: 'Crackling and uneven, with white-hot spikes, like Kylo Ren’s blade' },
  { id: 'fire',           label: 'Fire',            desc: 'Flames that move along the blade' },
  { id: 'pulse',          label: 'Pulse',           desc: 'The whole blade gets brighter and dimmer in a steady rhythm' },
  { id: 'rotoscope',      label: 'Rotoscope',       desc: 'A bright core and a soft shimmer, like the first films' },
  { id: 'gradient',       label: 'Gradient',        desc: 'Fades from one color at the hilt to another at the tip' },
  { id: 'photon',         label: 'Photon Blade',    desc: 'Fast points of light with white-hot highlights' },
  { id: 'plasma',         label: 'Plasma Storm',    desc: 'Restless arcs with bright edges' },
  { id: 'crystalShatter', label: 'Crystal Shatter', desc: 'Pieces of crystal with visible cracks between them' },
  { id: 'aurora',         label: 'Aurora',          desc: 'Slow bands of changing color, like northern lights' },
  { id: 'cinder',         label: 'Cinder',          desc: 'A dark blade with glowing hot spots' },
  { id: 'prism',          label: 'Prism',           desc: 'The whole rainbow, moving along the blade' },
  { id: 'dataStream',     label: 'Data Stream',     desc: 'Bright packets that race from hilt to tip over a dim blade' },
  { id: 'gravity',        label: 'Gravity',         desc: 'The color gathers at the end that points down' },
  { id: 'ember',          label: 'Ember',           desc: 'Glowing embers that drift up the blade' },
  { id: 'automata',       label: 'Automata',        desc: 'Small cells that switch on and off, eight times a second' },
  { id: 'helix',          label: 'Helix',           desc: 'Two strands in two shades that wind around each other' },
  { id: 'candle',         label: 'Candle',          desc: 'A warm flame that flickers more near the tip' },
  { id: 'shatter',        label: 'Shatter',         desc: 'Pieces that pulse on their own, with bright lines between them' },
  { id: 'neutron',        label: 'Neutron',         desc: 'A bright point that bounces along the blade and leaves a trail' },
  { id: 'torrent',        label: 'Torrent',         desc: 'Fast streaks of light that run from hilt to tip' },
  { id: 'moire',          label: 'Moiré',      desc: 'Two fine patterns that overlap and make slow waves' },
  { id: 'cascade',        label: 'Cascade',         desc: 'Bands of light that fall from the tip to the hilt' },
  { id: 'vortex',         label: 'Vortex',          desc: 'Two spirals that turn around the blade' },
  { id: 'nebula',         label: 'Nebula',          desc: 'Drifting clouds with small flares' },
  { id: 'tidal',          label: 'Tidal',           desc: 'Waves with bright crests' },
  { id: 'mirage',         label: 'Mirage',          desc: 'A shimmer like the air above a hot road' },
  { id: 'painted',        label: 'Painted',         desc: 'Colors that you place along the blade yourself' },
  { id: 'inTheAir',       label: 'Words in the Air', desc: 'Swing it in the dark, and a photo with a long exposure shows your word or picture' },
  { id: 'sithFlicker',    label: 'Sith Flicker',    desc: 'Drops to almost dark several times a second, like an angry Sith blade' },
  { id: 'bladeCharge',    label: 'Blade Charge',    desc: 'The color gathers at the tip as you swing faster' },
  { id: 'tempoLock',      label: 'Tempo Lock',      desc: 'Pulses at a tempo you set in beats per minute' },
  { id: 'darksaber',      label: 'Darksaber',       desc: 'Almost black with restless white ends. Crackles when you swing or hit' },
  ...INTERACTIVE_STYLES,
];

// ─── Style-specific parameter defs ─────────────────────────────────────
//
// Every slider reaches the exported code: `buildBaseStyle` in
// packages/codegen/src/ASTBuilder.ts reads the same keys. `defaultValue` is
// what the code uses while the slider has not been moved.

export interface StyleParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** What it does on the blade, shown behind the "?". */
  help: string;
}

export const STYLE_PARAMS: Record<string, StyleParamDef[]> = {
  fire: [
    { key: 'fireSize',   label: 'Flame Height', min: 0, max: 1, step: 0.1,  defaultValue: 0.5, help: 'How far the flames reach toward the tip.' },
    { key: 'sparkRate',  label: 'Sparks',       min: 0, max: 1, step: 0.05, defaultValue: 0.3, help: 'How much extra heat shoots up at random. Low is a calm fire, high a wild one.' },
    // The saber moves flames a whole number of LEDs at a time: five speeds.
    { key: 'heatSpread', label: 'Flame Speed',  min: 0, max: 1, step: 0.25, defaultValue: 0.5, help: 'How fast the flames run up the blade. The saber knows five speeds, so the slider moves in steps.' },
  ],
  aurora: [
    { key: 'waveCount',  label: 'Wave Count',  min: 1, max: 8, step: 1,   defaultValue: 3, help: 'How many waves of light are on the blade at once.' },
    { key: 'driftSpeed', label: 'Drift Speed', min: 0, max: 2, step: 0.1, defaultValue: 0.5, help: 'How fast the waves drift along the blade.' },
  ],
  plasma: [
    { key: 'phaseSpeed', label: 'Flow Speed', min: 0.2, max: 3, step: 0.2, defaultValue: 1, help: 'How fast the arcs run along the blade.' },
  ],
  prism: [
    { key: 'facets',         label: 'Facets',         min: 2, max: 12, step: 1,   defaultValue: 6, help: 'How often the rainbow repeats along the blade: once at 6, twice at 12.' },
    { key: 'rotationSpeed',  label: 'Rotation Speed', min: 0, max: 5,  step: 0.1, defaultValue: 1, help: 'How fast the colors travel along the blade.' },
  ],
  gradient: [
    { key: 'gradientSpeed', label: 'Scroll Speed', min: 0, max: 3, step: 0.1, defaultValue: 0, help: 'How fast the colors scroll along the blade. At 0 they stand still.' },
  ],
  pulse: [
    { key: 'pulseSpeed',     label: 'Pulse Speed',     min: 0.5, max: 5, step: 0.1,  defaultValue: 1, help: 'How fast it pulses. At 1 a pulse takes three seconds, at 3 one second.' },
    { key: 'pulseMinBright', label: 'Lowest light',  min: 0,   max: 1, step: 0.05, defaultValue: 1, help: 'How bright the blade stays between two pulses. At 1 it never gets darker than your color.' },
  ],
  unstable: [
    { key: 'flicker', label: 'Flicker Intensity', min: 0, max: 1, step: 0.05, defaultValue: 0.5, help: 'How much the blade flares and crackles. Low is a nervous blade, high looks like a cracked crystal.' },
  ],
  painted: [],
  inTheAir: [],
  sithFlicker: [
    { key: 'flickerRate',      label: 'Flickers a second', min: 3, max: 8, step: 0.5,  defaultValue: 5, help: 'Low is a slow, heavy flicker, high a nervous one.' },
    { key: 'flickerMinBright', label: 'Lowest light',    min: 0, max: 0.3, step: 0.01, defaultValue: 0.1, help: 'How dark each flicker gets. At 0 the light goes out completely.' },
  ],
  bladeCharge: [
    { key: 'chargeExponent', label: 'Tip Pooling',  min: 1,   max: 3, step: 0.1,  defaultValue: 1, help: 'How close to the tip the light gathers in a swing. At 1 it rises evenly from the hilt.' },
    { key: 'chargeBoost',    label: 'Charge Boost', min: 0.1, max: 1, step: 0.05, defaultValue: 0.6, help: 'How much brighter the tip gets in a swing, and how much darker the hilt.' },
  ],
  tempoLock: [
    { key: 'tempoBpm',   label: 'Beats a minute',         min: 60, max: 180, step: 1,   defaultValue: 120, help: 'How fast it pulses. Set it to the music you perform to.' },
    { key: 'tempoDepth', label: 'Pulse Depth', min: 0,  max: 1,   step: 0.05, defaultValue: 0.5, help: 'How dark the blade gets between two beats. At 0 it doesn’t pulse.' },
  ],
};

/**
 * Resolve a style id → catalog entry, or `undefined` if the id isn't
 * known. Callers fall back to a placeholder header in that case rather
 * than the entire Column B going blank.
 */
export function getBladeStyle(id: string): BladeStyleCatalogEntry | undefined {
  // Designs from before Words in the Air have its old id.
  return BLADE_STYLES.find((s) => s.id === (isAirStyle(id) ? AIR_STYLE : id));
}
