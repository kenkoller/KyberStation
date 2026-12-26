// Surprise Me: makes blades by chance, for the gallery, Simple and Advanced.
// It only uses what a saber plays the way the preview shows it.

import type { BladeConfig, RGB, SerializedBinding } from '@kyberstation/engine';
import { BUILT, EFFECT_LOOKS, LOOK_EFFECTS } from '@kyberstation/codegen';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import { onThisBlade } from '@/lib/blades';
import { hslToRgb } from '@/lib/colorHsl';
import { forLeds, onScreen } from '@/lib/ledColor';
import { suggestClashColor } from '@/lib/ledHsl';
import { onThisSaber } from '@/lib/onThisSaber';
import { IGNITION_STYLES, RETRACTION_STYLES, type TransitionStyle } from '@/lib/transitionCatalogs';
import { useBladeStore } from '@/stores/bladeStore';
import { flushPendingHistory, nameNextStep } from '@/stores/pendingHistory';

export const ALL_STYLES = [
  'stable', 'unstable', 'fire', 'pulse', 'rotoscope', 'gradient',
  'photon', 'plasma', 'crystalShatter', 'aurora', 'cinder', 'prism',
  'dataStream', 'gravity', 'ember', 'automata', 'helix', 'candle',
  'shatter', 'neutron', 'torrent', 'moire', 'cascade', 'vortex',
  'nebula', 'tidal', 'mirage', 'sithFlicker', 'bladeCharge',
  'rollingStar', 'fury', 'kyberDial', 'soundMeter', 'storm', 'resonance', 'heartbeat',
  'duality', 'hourglass', 'highStriker', 'kineticBattery', 'battleScars', 'meltdown', 'zen',
  'frequency', 'comet', 'livingDarksaber', 'dragonsBreath', 'ghost', 'lightPainter',
  'twoSpells', 'fuelGauge', 'combo', 'echo',
] as const;

/** Not the ones the user makes, nor those the saber draws in a simpler way. */
const usable = (list: readonly TransitionStyle[]) => list.filter((s) => s.id !== 'custom-curve' && s.id !== BUILT && !s.onSaber);
export const IGNITIONS = usable(IGNITION_STYLES);
export const RETRACTIONS = usable(RETRACTION_STYLES);

/** Those that follow one thing directly, such as a swing. The others are formulas. */
export const ROUTING_RECIPES = MODULATION_RECIPES.filter((r) => r.bindings.every((b) => b.source !== null));

// ─── Themes ───

export interface Theme {
  label: string;
  /** Degrees on the color wheel, as the eye sees the blade. */
  hues: ReadonlyArray<readonly [number, number]>;
  saturation: readonly [number, number];
  lightness: readonly [number, number];
  styles: readonly string[];
  /** A name is one of each. */
  names: readonly [readonly string[], readonly string[]];
}

export const THEMES = {
  random: {
    label: 'Anything',
    hues: [[0, 360]],
    saturation: [50, 100],
    lightness: [35, 65],
    styles: ALL_STYLES,
    names: [['Wild', 'Lucky', 'Stray', 'Hidden', 'Restless', 'Borrowed', 'Curious', 'Unlikely'], ['Dice', 'Comet', 'Orchid', 'Signal', 'Compass', 'Riddle', 'Lantern', 'Detour']],
  },
  jedi: {
    label: 'Jedi',
    hues: [[190, 250], [100, 150]],
    saturation: [60, 100],
    lightness: [45, 60],
    styles: ['stable', 'rotoscope', 'gradient', 'pulse', 'helix', 'cascade', 'rollingStar', 'resonance', 'zen', 'kineticBattery'],
    names: [['Quiet', 'Patient', 'Steady', 'Rising', 'Open', 'Clear'], ['Vow', 'Horizon', 'Guardian', 'Temple', 'Dawn', 'Current']],
  },
  sith: {
    label: 'Sith',
    hues: [[0, 30], [340, 360]],
    saturation: [70, 100],
    lightness: [40, 55],
    styles: ['unstable', 'fire', 'plasma', 'cinder', 'ember', 'candle', 'shatter', 'sithFlicker', 'fury', 'heartbeat', 'dragonsBreath', 'meltdown'],
    names: [['Crimson', 'Bitter', 'Ruthless', 'Burning', 'Broken', 'Scarred'], ['Oath', 'Fang', 'Verdict', 'Ruin', 'Throne', 'Hunger']],
  },
  darkSide: {
    label: 'Dark Side',
    hues: [[260, 310], [0, 20], [340, 360]],
    saturation: [50, 90],
    lightness: [30, 50],
    styles: ['unstable', 'fire', 'plasma', 'crystalShatter', 'cinder', 'shatter', 'vortex', 'torrent', 'storm', 'fury'],
    names: [['Hollow', 'Fallen', 'Midnight', 'Sunken', 'Silent', 'Violet'], ['Whisper', 'Storm', 'Mask', 'Abyss', 'Shard', 'Eclipse']],
  },
  nature: {
    label: 'Nature',
    hues: [[80, 180]],
    saturation: [50, 90],
    lightness: [40, 60],
    styles: ['aurora', 'cinder', 'gradient', 'stable', 'ember', 'candle', 'tidal', 'storm'],
    names: [['Mossy', 'Rainy', 'Drifting', 'Wild', 'Deep', 'Northern'], ['Fern', 'Tide', 'Canopy', 'Reef', 'Meadow', 'Willow']],
  },
  cyberpunk: {
    label: 'Cyberpunk',
    hues: [[170, 200], [280, 330], [50, 70]],
    saturation: [80, 100],
    lightness: [50, 65],
    styles: ['plasma', 'photon', 'prism', 'crystalShatter', 'dataStream', 'automata', 'moire', 'soundMeter', 'kyberDial'],
    names: [['Neon', 'Chrome', 'Static', 'Pirate', 'Late', 'Loud'], ['Alley', 'Circuit', 'Arcade', 'Skyline', 'Ghost', 'Channel']],
  },
  cosmic: {
    label: 'Cosmic',
    hues: [[240, 300], [0, 0]],
    saturation: [30, 80],
    lightness: [50, 75],
    styles: ['prism', 'aurora', 'gradient', 'photon', 'nebula', 'vortex', 'mirage', 'rollingStar'],
    names: [['Distant', 'Falling', 'Frozen', 'Second', 'Lost', 'Slow'], ['Star', 'Orbit', 'Nebula', 'Moon', 'Pulsar', 'Halo']],
  },
} satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;

// ─── What to leave as it is ───

export type Part = 'colors' | 'style' | 'effects' | 'timing' | 'modulation';

export const PARTS: ReadonlyArray<{ id: Part; label: string }> = [
  { id: 'colors', label: 'Colors' },
  { id: 'style', label: 'Blade style' },
  { id: 'effects', label: 'Effects' },
  { id: 'timing', label: 'Ignition and retraction' },
  { id: 'modulation', label: 'Live sliders' },
];

const KEEPS: Record<Part, readonly string[]> = {
  colors: ['baseColor', 'clashColor', 'lockupColor', 'blastColor', 'gradientEnd', 'edgeColor'],
  style: ['style', 'shimmer'],
  effects: ['clashColor', 'lockupColor', 'blastColor', 'clashDecay', 'effectLooks', 'effectLookSettings'],
  timing: ['ignition', 'retraction', 'ignitionMs', 'retractionMs', 'ignitionSteps', 'retractionSteps'],
  modulation: ['modulation'],
};

/** `made`, with these parts from the open design. The saber's own settings always stay. */
export function keepParts(made: BladeConfig, open: BladeConfig, parts: ReadonlySet<Part>): BladeConfig {
  const next: Record<string, unknown> = { ...onThisSaber(made, open) };
  for (const part of parts) {
    for (const key of KEEPS[part]) if (open[key] !== undefined) next[key] = open[key];
  }
  return next as unknown as BladeConfig;
}

// ─── Chance ───

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const between = ([min, max]: readonly [number, number]): number => min + Math.random() * (max - min);
const whole = (min: number, max: number): number => Math.round(between([min, max]));
const within = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
const shuffled = <T,>(list: readonly T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

/** How bright the brightest of red, green and blue must be. Less makes a dim blade, not a dark color. */
const MIN_LED = 128;

/** The themes say how a color should look, so it is picked that way and then turned into LED numbers. */
function randomColor(theme: Theme, lightness = theme.lightness): RGB {
  const { r, g, b } = forLeds(hslToRgb(between(pick(theme.hues)) % 360, between(theme.saturation), between(lightness)));
  const up = Math.max(1, MIN_LED / Math.max(r, g, b, 1));
  return { r: Math.round(r * up), g: Math.round(g * up), b: Math.round(b * up) };
}

/** One or two things the blade follows, such as a swing making it brighter. */
export function randomRouting(): SerializedBinding[] {
  return shuffled(ROUTING_RECIPES)
    .slice(0, whole(1, 2))
    .flatMap((recipe) => recipe.bindings.map((binding) => ({ ...binding, id: `${binding.id}-${Math.random().toString(36).slice(2, 10)}` })));
}

/** Two or three effects that do something else than usual. */
const randomLooks = (): Record<string, string> =>
  Object.fromEntries(shuffled(LOOK_EFFECTS).slice(0, whole(2, 3)).map((effect) => [effect, pick(EFFECT_LOOKS[effect]).id]));

/** A blade by chance. */
export function randomDesign(id: ThemeId = 'random'): BladeConfig {
  const theme: Theme = THEMES[id];
  const style = pick(theme.styles);
  const ignition = pick(IGNITIONS);
  const retraction = pick(RETRACTIONS);
  const baseColor = randomColor(theme);
  return {
    name: `${pick(theme.names[0])} ${pick(theme.names[1])}`,
    baseColor,
    // White or the opposite color stands out in a fight; the theme's own color looks calmer.
    clashColor: Math.random() < 0.5 ? suggestClashColor(baseColor) : randomColor(theme, [65, 85]),
    lockupColor: randomColor(theme, [55, 75]),
    blastColor: randomColor(theme, [70, 90]),
    ...(style === 'gradient' && { gradientEnd: randomColor(theme) }),
    ...(style === 'plasma' && { edgeColor: randomColor(theme, [70, 90]) }),
    style,
    ignition: ignition.id,
    retraction: retraction.id,
    // Some need more time than a random speed gives them.
    ignitionMs: ignition.goodMs ?? whole(200, 800),
    retractionMs: retraction.goodMs ?? whole(200, 600),
    shimmer: Math.round(between([0, 0.6]) * 100) / 100,
    clashDecay: whole(150, 500),
    ...(Math.random() < 0.6 && { effectLooks: randomLooks() }),
    ...(Math.random() < 0.6 && { modulation: { version: 1 as const, bindings: randomRouting() } }),
    // A placeholder: onThisSaber() puts the saber's own number here.
    ledCount: 144,
  };
}

/** Several at once, each with a name of its own. */
export function randomDesigns(count: number, id: ThemeId = 'random'): BladeConfig[] {
  const made = new Map<string, BladeConfig>();
  // Every theme has at least 36 names, so this ends.
  while (made.size < count) {
    const design = randomDesign(id);
    made.set(design.name!, design);
  }
  return [...made.values()];
}

/** A little off, as the eye sees it. */
function nudge(led: RGB, amount: number): RGB {
  const { r, g, b } = onScreen(led);
  const off = (v: number) => within(v + whole(-amount, amount), 0, 255);
  return forLeds({ r: off(r), g: off(g), b: off(b) });
}

/** The same blade with two to four things changed a little. */
export function slightlyDifferent(config: BladeConfig): BladeConfig {
  const at = ALL_STYLES.indexOf(config.style as (typeof ALL_STYLES)[number]);
  const changes: Array<Partial<BladeConfig>> = [
    { baseColor: nudge(config.baseColor, 30) },
    { clashColor: nudge(config.clashColor, 40) },
    { lockupColor: nudge(config.lockupColor, 40) },
    { blastColor: nudge(config.blastColor, 40) },
    { shimmer: within(config.shimmer + between([-0.1, 0.1]), 0, 1) },
    { ignitionMs: within(config.ignitionMs + whole(-100, 100), 100, Math.max(1000, config.ignitionMs)) },
    { retractionMs: within(config.retractionMs + whole(-100, 100), 100, Math.max(1000, config.retractionMs)) },
    { clashDecay: within((config.clashDecay ?? 300) + whole(-50, 50), 100, 600) },
    ...(at >= 0 ? [{ style: ALL_STYLES[within(at + pick([-1, 1]), 0, ALL_STYLES.length - 1)] }] : []),
  ];
  return Object.assign({ ...config }, ...shuffled(changes).slice(0, whole(2, 4)));
}

// ─── In the editor ───

const NOTHING: ReadonlySet<Part> = new Set();

/** Put a design in the editor's place, on the blade that is being edited. One step for Undo. */
export function takeDesign(design: BladeConfig, step = 'Surprise Me'): void {
  flushPendingHistory();
  const { config, setConfig } = useBladeStore.getState();
  nameNextStep(step, true);
  setConfig(onThisBlade(design, config));
}

/** A new random blade in the editor. */
export function surpriseMe(theme: ThemeId = 'random', keep = NOTHING): void {
  takeDesign(keepParts(randomDesign(theme), useBladeStore.getState().config, keep));
}

/** The open blade, a little different. */
export function changeALittle(keep = NOTHING): void {
  const { config } = useBladeStore.getState();
  takeDesign(keepParts(slightlyDifferent(config), config, keep), 'Changed it a little');
}
