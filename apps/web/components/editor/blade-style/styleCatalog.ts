// ─── Blade-style catalog — Sidebar A/B v2 Phase 2 ──────────────────────
//
// Shared between BladeStyleColumnA (the 29-row list) and BladeStyleColumnB
// (the deep-editor header). Mirrors the `BLADE_STYLES` array that legacy
// `StylePanel.tsx` keeps inline; if a new style ships, both lists need to
// grow together.
//
// Kept alongside the column components rather than promoted to /lib
// because it's the single source of truth for ONE feature (the A/B
// blade-style section). When more sections migrate to A/B and want
// similar catalogs (color presets, ignition flavors), each can keep its
// own catalog colocated with its column components — the lib boundary
// gets crossed only when a piece is actually consumed by ≥2 features.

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
  { id: 'stable',         label: 'Stable',          desc: 'Classic solid blade' },
  { id: 'unstable',       label: 'Unstable',        desc: 'Kylo Ren crackling energy' },
  { id: 'fire',           label: 'Fire',            desc: 'Flame-like animated blade' },
  { id: 'pulse',          label: 'Pulse',           desc: 'Rhythmic energy pulse' },
  { id: 'rotoscope',      label: 'Rotoscope',       desc: 'Film-accurate OT shimmer' },
  { id: 'gradient',       label: 'Gradient',        desc: 'Multi-color gradient blend' },
  { id: 'photon',         label: 'Photon Blade',    desc: 'Particle stream effect' },
  { id: 'plasma',         label: 'Plasma Storm',    desc: 'Chaotic plasma arcs' },
  { id: 'crystalShatter', label: 'Crystal Shatter', desc: 'Fractured kyber effect' },
  { id: 'aurora',         label: 'Aurora',          desc: 'Northern lights shimmer' },
  { id: 'cinder',         label: 'Cinder',          desc: 'Dying ember trail' },
  { id: 'prism',          label: 'Prism',           desc: 'Rainbow refraction' },
  { id: 'dataStream',     label: 'Data Stream',     desc: 'Traveling data packets' },
  { id: 'gravity',        label: 'Gravity',         desc: 'Accelerometer-driven pooling' },
  { id: 'ember',          label: 'Ember',           desc: 'Rising ember particles' },
  { id: 'automata',       label: 'Automata',        desc: 'Cells switching on and off' },
  { id: 'helix',          label: 'Helix',           desc: 'Double helix sine waves' },
  { id: 'candle',         label: 'Candle',          desc: 'Fbm flicker with gust events' },
  { id: 'shatter',        label: 'Shatter',         desc: 'Independent shard pulses' },
  { id: 'neutron',        label: 'Neutron',         desc: 'Bouncing particle with trail' },
  { id: 'torrent',        label: 'Torrent',         desc: 'Rushing energy torrent' },
  { id: 'moire',          label: 'Moiré',      desc: 'Moiré interference pattern' },
  { id: 'cascade',        label: 'Cascade',         desc: 'Cascading energy waves' },
  { id: 'vortex',         label: 'Vortex',          desc: 'Swirling vortex effect' },
  { id: 'nebula',         label: 'Nebula',          desc: 'Cosmic nebula clouds' },
  { id: 'tidal',          label: 'Tidal',           desc: 'Tidal wave oscillation' },
  { id: 'mirage',         label: 'Mirage',          desc: 'Heat shimmer mirage' },
  { id: 'painted',        label: 'Painted',         desc: 'Hand-painted blade colors' },
  { id: 'imageScroll',    label: 'Image Scroll',    desc: 'Scroll an image for light painting' },
  { id: 'sithFlicker',    label: 'Sith Flicker',    desc: 'Vader / Inquisitor unstable flicker' },
  { id: 'bladeCharge',    label: 'Blade Charge',    desc: 'Energy pools to tip on swing' },
  { id: 'tempoLock',      label: 'Tempo Lock',      desc: 'BPM-locked rhythmic pulse' },
  ...INTERACTIVE_STYLES,
];

// ─── Style-specific parameter defs ─────────────────────────────────────
//
// Mirrors the inline `STYLE_PARAMS` table in legacy `StylePanel.tsx`. Same
// shape (key / label / min / max / step / defaultValue) so consumers can
// drop in either source and the rendered slider grid is identical.

export interface StyleParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export const STYLE_PARAMS: Record<string, StyleParamDef[]> = {
  fire: [
    { key: 'fireSize',   label: 'Fire Size',   min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
    { key: 'sparkRate',  label: 'Spark Rate',  min: 0, max: 1, step: 0.05, defaultValue: 0.3 },
    { key: 'heatSpread', label: 'Heat Spread', min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
  ],
  aurora: [
    { key: 'waveCount',  label: 'Wave Count',  min: 1, max: 8, step: 1,   defaultValue: 3 },
    { key: 'driftSpeed', label: 'Drift Speed', min: 0, max: 2, step: 0.1, defaultValue: 0.5 },
  ],
  plasma: [
    { key: 'frequency',  label: 'Frequency',   min: 0.5, max: 5, step: 0.1, defaultValue: 1 },
    { key: 'phaseSpeed', label: 'Phase Speed', min: 0,   max: 3, step: 0.1, defaultValue: 1 },
  ],
  prism: [
    { key: 'facets',         label: 'Facets',         min: 2, max: 12, step: 1,   defaultValue: 6 },
    { key: 'rotationSpeed',  label: 'Rotation Speed', min: 0, max: 5,  step: 0.1, defaultValue: 1 },
  ],
  gradient: [
    { key: 'gradientSpeed', label: 'Scroll Speed', min: 0, max: 3, step: 0.1, defaultValue: 0.5 },
  ],
  pulse: [
    { key: 'pulseSpeed',     label: 'Pulse Speed',     min: 0.5, max: 5, step: 0.1,  defaultValue: 1 },
    { key: 'pulseMinBright', label: 'Min Brightness',  min: 0,   max: 1, step: 0.05, defaultValue: 0.3 },
  ],
  unstable: [
    { key: 'flicker', label: 'Flicker Intensity', min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
  ],
  painted: [],
  imageScroll: [],
  sithFlicker: [
    { key: 'flickerRate',      label: 'Flicker Rate (Hz)', min: 3, max: 8, step: 0.5,  defaultValue: 5 },
    { key: 'flickerMinBright', label: 'Min Brightness',    min: 0, max: 0.3, step: 0.01, defaultValue: 0.1 },
  ],
  bladeCharge: [
    { key: 'chargeExponent', label: 'Tip Pooling',  min: 1,   max: 3, step: 0.1,  defaultValue: 1.5 },
    { key: 'chargeBoost',    label: 'Charge Boost', min: 0.1, max: 1, step: 0.05, defaultValue: 0.6 },
  ],
  tempoLock: [
    { key: 'tempoBpm',   label: 'BPM',         min: 60, max: 180, step: 1,   defaultValue: 120 },
    { key: 'tempoDepth', label: 'Pulse Depth', min: 0,  max: 1,   step: 0.05, defaultValue: 0.5 },
  ],
};

/**
 * Resolve a style id → catalog entry, or `undefined` if the id isn't
 * known. Callers fall back to a placeholder header in that case rather
 * than the entire Column B going blank.
 */
export function getBladeStyle(id: string): BladeStyleCatalogEntry | undefined {
  return BLADE_STYLES.find((s) => s.id === id);
}
