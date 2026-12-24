'use client';

import { useState, useCallback, useRef } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import type { BladeConfig } from '@kyberstation/engine';
import { BUILT } from '@kyberstation/codegen';
import { playUISound } from '@/lib/uiSounds';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { INTERACTIVE_STYLES } from './blade-style/styleCatalog';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ALL_STYLES = [
  'stable', 'unstable', 'fire', 'pulse', 'rotoscope', 'gradient',
  'photon', 'plasma', 'crystalShatter', 'aurora', 'cinder', 'prism',
  'dataStream', 'gravity', 'ember', 'automata', 'helix', 'candle',
  'shatter', 'neutron', 'torrent', 'moire', 'cascade', 'vortex',
  'nebula', 'tidal', 'mirage',
  'rollingStar', 'fury', 'kyberDial', 'soundMeter', 'storm', 'resonance', 'heartbeat',
  'duality', 'hourglass', 'highStriker', 'kineticBattery', 'battleScars', 'meltdown', 'zen',
  'frequency', 'comet', 'livingDarksaber', 'dragonsBreath', 'ghost', 'lightPainter',
  'twoSpells', 'fuelGauge', 'combo', 'echo',
] as const;

/**
 * Ignition IDs derived from the canonical transition catalog
 * (`lib/transitionCatalogs.ts`). Excludes `custom-curve`
 * and `built`: the user makes those.
 */
const ALL_IGNITIONS = IGNITION_STYLES
  .map((s) => s.id)
  .filter((id) => id !== 'custom-curve' && id !== BUILT);

/**
 * Retraction IDs derived from the canonical transition catalog.
 * Same `custom-curve` exclusion as ignitions.
 */
const ALL_RETRACTIONS = RETRACTION_STYLES
  .map((s) => s.id)
  .filter((id) => id !== 'custom-curve' && id !== BUILT);

/**
 * Bare-source modulation recipes suitable for randomization. Expression-
 * based recipes (breathing, heartbeat, battery-saver) require the peggy
 * AST infrastructure and are less intuitive as random additions, so only
 * the 8 bare-source recipes are included.
 */
const BARE_SOURCE_RECIPES = MODULATION_RECIPES.filter(
  (r) => r.bindings.every((b) => b.source !== null),
);

const STYLE_LABELS: Record<string, string> = {
  stable: 'Stable',
  unstable: 'Unstable',
  fire: 'Fire',
  pulse: 'Pulse',
  rotoscope: 'Rotoscope',
  gradient: 'Gradient',
  photon: 'Photon',
  plasma: 'Plasma',
  crystalShatter: 'Crystal Shatter',
  aurora: 'Aurora',
  cinder: 'Cinder',
  prism: 'Prism',
  dataStream: 'Data Stream',
  gravity: 'Gravity',
  ember: 'Ember',
  automata: 'Automata',
  helix: 'Helix',
  candle: 'Candle',
  shatter: 'Shatter',
  neutron: 'Neutron',
  torrent: 'Torrent',
  moire: 'Moire',
  cascade: 'Cascade',
  vortex: 'Vortex',
  nebula: 'Nebula',
  tidal: 'Tidal',
  mirage: 'Mirage',
  ...Object.fromEntries(INTERACTIVE_STYLES.map((s) => [s.id, s.label])),
};

// ---------------------------------------------------------------------------
// Theme definitions
// ---------------------------------------------------------------------------

interface ThemeDef {
  label: string;
  hueRanges: [number, number][];   // allowed hue ranges (0-360)
  satRange: [number, number];       // saturation %
  lightRange: [number, number];     // lightness %
  styles: string[];                 // restricted style pool
}

const THEMES: Record<string, ThemeDef> = {
  sith: {
    label: 'Sith',
    hueRanges: [[0, 30], [340, 360]],
    satRange: [70, 100],
    lightRange: [40, 55],
    styles: ['unstable', 'fire', 'plasma', 'cinder', 'ember', 'candle', 'shatter', 'fury', 'heartbeat', 'dragonsBreath', 'meltdown'],
  },
  jedi: {
    label: 'Jedi',
    hueRanges: [[190, 250], [100, 150]],
    satRange: [60, 100],
    lightRange: [45, 60],
    styles: ['stable', 'rotoscope', 'gradient', 'pulse', 'helix', 'cascade', 'rollingStar', 'resonance', 'zen', 'kineticBattery'],
  },
  darkSide: {
    label: 'Dark Side',
    hueRanges: [[260, 310], [0, 20], [340, 360]],
    satRange: [50, 90],
    lightRange: [30, 50],
    styles: ['unstable', 'fire', 'plasma', 'crystalShatter', 'cinder', 'shatter', 'vortex', 'torrent', 'storm', 'fury'],
  },
  nature: {
    label: 'Nature',
    hueRanges: [[80, 180]],
    satRange: [50, 90],
    lightRange: [40, 60],
    styles: ['aurora', 'cinder', 'gradient', 'stable', 'ember', 'candle', 'tidal', 'storm'],
  },
  cyberpunk: {
    label: 'Cyberpunk',
    hueRanges: [[170, 200], [280, 330], [50, 70]],
    satRange: [80, 100],
    lightRange: [50, 65],
    styles: ['plasma', 'photon', 'prism', 'crystalShatter', 'dataStream', 'automata', 'moire', 'soundMeter', 'kyberDial'],
  },
  cosmic: {
    label: 'Cosmic',
    hueRanges: [[240, 300], [0, 0]],
    satRange: [30, 80],
    lightRange: [50, 75],
    styles: ['prism', 'aurora', 'gradient', 'photon', 'nebula', 'vortex', 'mirage', 'rollingStar'],
  },
  random: {
    label: 'Random',
    hueRanges: [[0, 360]],
    satRange: [50, 100],
    lightRange: [35, 65],
    styles: [...ALL_STYLES],
  },
};

// ---------------------------------------------------------------------------
// Lock options
// ---------------------------------------------------------------------------

type LockKey = 'colors' | 'style' | 'effects' | 'timing' | 'modulation';

const LOCK_OPTIONS: { key: LockKey; label: string }[] = [
  { key: 'colors', label: 'Lock Colors' },
  { key: 'style', label: 'Lock Style' },
  { key: 'effects', label: 'Lock Effects' },
  { key: 'timing', label: 'Lock Timing' },
  { key: 'modulation', label: 'Lock Routing' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.round(randRange(min, max));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Generate a random color in HSL space then convert to RGB for better aesthetics. */
function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let rp = 0, gp = 0, bp = 0;
  if (h < 60) { rp = c; gp = x; bp = 0; }
  else if (h < 120) { rp = x; gp = c; bp = 0; }
  else if (h < 180) { rp = 0; gp = c; bp = x; }
  else if (h < 240) { rp = 0; gp = x; bp = c; }
  else if (h < 300) { rp = x; gp = 0; bp = c; }
  else { rp = c; gp = 0; bp = x; }

  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

/** Minimum brightness: at least one RGB channel must reach this value */
const MIN_BRIGHTNESS = 80;

function randomColorFromTheme(theme: ThemeDef): { r: number; g: number; b: number } {
  const range = pick(theme.hueRanges);
  const h = randRange(range[0], range[1]) % 360;
  const s = randRange(theme.satRange[0], theme.satRange[1]);
  const l = randRange(theme.lightRange[0], theme.lightRange[1]);
  const color = hslToRgb(h, s, l);

  // Enforce minimum brightness so blades are always visible
  const maxChannel = Math.max(color.r, color.g, color.b);
  if (maxChannel < MIN_BRIGHTNESS) {
    const boost = MIN_BRIGHTNESS / Math.max(maxChannel, 1);
    color.r = Math.min(255, Math.round(color.r * boost));
    color.g = Math.min(255, Math.round(color.g * boost));
    color.b = Math.min(255, Math.round(color.b * boost));
  }

  return color;
}

/** Generate a full random BladeConfig for a given theme. */
function generateConfig(theme: ThemeDef): BladeConfig {
  const style = pick(theme.styles);
  const ignition = pick(ALL_IGNITIONS);
  const retraction = pick(ALL_RETRACTIONS);
  // Some need more time than a random speed gives them.
  const goodMs = (list: typeof IGNITION_STYLES, id: string) => list.find((s) => s.id === id)?.goodMs;
  const config: BladeConfig = {
    name: 'Randomized',
    baseColor: randomColorFromTheme(theme),
    clashColor: randomColorFromTheme({ ...theme, lightRange: [65, 85] }),
    lockupColor: randomColorFromTheme({ ...theme, lightRange: [55, 75] }),
    blastColor: randomColorFromTheme({ ...theme, lightRange: [70, 90] }),
    style,
    ignition,
    retraction,
    ignitionMs: goodMs(IGNITION_STYLES, ignition) ?? randInt(200, 800),
    retractionMs: goodMs(RETRACTION_STYLES, retraction) ?? randInt(200, 600),
    shimmer: Math.round(randRange(0, 0.6) * 100) / 100,
    clashDecay: randInt(150, 500),
    // Placeholder ledCount — overridden by applyLocks() with the user's
    // current saber's actual ledCount. Hardware properties don't get
    // randomized; the user picked this in Saber Wizard / My Saber.
    ledCount: 144,
  };

  // Style-specific extras
  if (style === 'gradient') {
    config.gradientEnd = randomColorFromTheme(theme);
  }
  if (style === 'plasma') {
    config.edgeColor = randomColorFromTheme({ ...theme, lightRange: [70, 90] });
  }

  return config;
}

/**
 * Pick 1-2 random bare-source modulation recipes and return their
 * bindings with fresh IDs. Skips expression-based recipes since those
 * require peggy AST understanding the randomizer can't generate.
 */
function randomModulationBindings(): import('@kyberstation/engine').SerializedBinding[] {
  if (BARE_SOURCE_RECIPES.length === 0) return [];

  const count = Math.random() < 0.5 ? 1 : 2;
  // Shuffle + take first `count` to avoid duplicates
  const shuffled = [...BARE_SOURCE_RECIPES].sort(() => Math.random() - 0.5);
  const picked = shuffled.slice(0, count);

  return picked.flatMap((recipe) =>
    recipe.bindings.map((binding) => ({
      ...binding,
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${binding.id}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1_000_000).toString(36)}`,
    })),
  );
}

/** Apply locks: keep locked fields from the current config.
 *
 * `ledCount` is ALWAYS preserved from the current config regardless of
 * lock state — it's a hardware property tied to the user's actual
 * saber, not a creative parameter. Randomizing it would invalidate
 * blade-length / power-draw math the user already configured. */
function applyLocks(
  generated: BladeConfig,
  current: BladeConfig,
  locks: Set<LockKey>,
): BladeConfig {
  const merged = { ...generated, ledCount: current.ledCount };

  if (locks.has('colors')) {
    merged.baseColor = current.baseColor;
    merged.clashColor = current.clashColor;
    merged.lockupColor = current.lockupColor;
    merged.blastColor = current.blastColor;
    if (current.gradientEnd) merged.gradientEnd = current.gradientEnd;
    if (current.edgeColor) merged.edgeColor = current.edgeColor;
  }

  if (locks.has('style')) {
    merged.style = current.style;
    merged.shimmer = current.shimmer;
  }

  if (locks.has('effects')) {
    merged.clashColor = current.clashColor;
    merged.lockupColor = current.lockupColor;
    merged.blastColor = current.blastColor;
    if (current.clashDecay != null) merged.clashDecay = current.clashDecay;
  }

  if (locks.has('timing')) {
    merged.ignition = current.ignition;
    merged.retraction = current.retraction;
    merged.ignitionMs = current.ignitionMs;
    merged.retractionMs = current.retractionMs;
  }

  return merged;
}

/** Nudge a color by small random amounts. */
function nudgeColor(
  c: { r: number; g: number; b: number },
  amount: number,
): { r: number; g: number; b: number } {
  return {
    r: clamp(c.r + randInt(-amount, amount), 0, 255),
    g: clamp(c.g + randInt(-amount, amount), 0, 255),
    b: clamp(c.b + randInt(-amount, amount), 0, 255),
  };
}

/** Mutate a config by nudging 2-4 parameters slightly. */
function mutateConfig(config: BladeConfig): BladeConfig {
  const mutated = { ...config };
  const mutations: Array<() => void> = [
    () => { mutated.baseColor = nudgeColor(config.baseColor, 30); },
    () => { mutated.clashColor = nudgeColor(config.clashColor, 40); },
    () => { mutated.lockupColor = nudgeColor(config.lockupColor, 40); },
    () => { mutated.blastColor = nudgeColor(config.blastColor, 40); },
    () => { mutated.shimmer = clamp(config.shimmer + randRange(-0.1, 0.1), 0, 1); },
    () => { mutated.ignitionMs = clamp(config.ignitionMs + randInt(-100, 100), 100, 1000); },
    () => { mutated.retractionMs = clamp(config.retractionMs + randInt(-100, 100), 100, 1000); },
    () => {
      const decay = (config.clashDecay ?? 300);
      mutated.clashDecay = clamp(decay + randInt(-50, 50), 100, 600);
    },
    () => {
      const idx = ALL_STYLES.indexOf(config.style as typeof ALL_STYLES[number]);
      if (idx >= 0) {
        const offset = pick([-1, 1]);
        const newIdx = clamp(idx + offset, 0, ALL_STYLES.length - 1);
        mutated.style = ALL_STYLES[newIdx];
      }
    },
  ];

  // Shuffle and pick 2-4 mutations
  const count = randInt(2, 4);
  const shuffled = mutations.sort(() => Math.random() - 0.5);
  for (let i = 0; i < count && i < shuffled.length; i++) {
    shuffled[i]();
  }

  mutated.name = 'Mutated';
  return mutated;
}

// ---------------------------------------------------------------------------
// Test-only exports
// ---------------------------------------------------------------------------

/** @internal Exported for tests only. */
export {
  ALL_IGNITIONS as __ALL_IGNITIONS,
  ALL_RETRACTIONS as __ALL_RETRACTIONS,
  ALL_STYLES as __ALL_STYLES,
  STYLE_LABELS as __STYLE_LABELS,
  BARE_SOURCE_RECIPES as __BARE_SOURCE_RECIPES,
};
export {
  generateConfig as __generateConfig,
  randomModulationBindings as __randomModulationBindings,
  applyLocks as __applyLocks,
};
export type { LockKey as __LockKey };
export const __THEMES = THEMES;

// ---------------------------------------------------------------------------
// Mini Preview Card
// ---------------------------------------------------------------------------

function MiniPreviewCard({
  config,
  isSelected,
  onSelect,
}: {
  config: BladeConfig;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex flex-col items-center gap-1.5 p-2 rounded transition-all border ${
        isSelected
          ? 'border-accent bg-accent-dim ring-1 ring-accent/30'
          : 'border-border-subtle bg-bg-surface hover:border-border-light'
      }`}
    >
      {/* Live blade preview — uses the same engine as the main BLADE
          PREVIEW so the variant accurately reflects what the user
          would see if they applied it. fps:30 keeps total CPU bounded
          (6 cards × 30fps = 180 effective renders/s, well within budget). */}
      <div className="w-full">
        <MiniSaber
          config={config}
          hiltId="graflex"
          orientation="horizontal"
          bladeLength={150}
          bladeThickness={6}
          hiltLength={48}
          fps={30}
          dwellMs={6000}
          ariaLabel="Variation preview"
        />
      </div>
      {/* Style name */}
      <span className="text-ui-sm text-text-secondary truncate w-full text-center">
        {STYLE_LABELS[config.style] ?? config.style}
      </span>
      {/* Timing info */}
      <span className="text-ui-xs text-text-muted font-mono">
        {config.ignitionMs}ms / {config.retractionMs}ms
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function Randomizer() {
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);

  // History stack for undo
  const [history, setHistory] = useState<BladeConfig[]>([]);

  // Locks
  const [locks, setLocks] = useState<Set<LockKey>>(new Set());

  // Active theme
  const [activeTheme, setActiveTheme] = useState<string>('random');

  // Batch preview
  const [batchConfigs, setBatchConfigs] = useState<BladeConfig[]>([]);
  const [selectedBatchIdx, setSelectedBatchIdx] = useState<number | null>(null);

  // UI sections
  const [showBatch, setShowBatch] = useState(false);

  // ------ Actions ------

  const pushHistory = useCallback(
    (current: BladeConfig) => {
      setHistory((prev) => [current, ...prev].slice(0, 30));
    },
    [],
  );

  const clearAllBindings = useBladeStore((s) => s.clearAllBindings);
  const addBinding = useBladeStore((s) => s.addBinding);

  const handleSurpriseMe = useCallback(() => {
    playUISound('button-click');
    pushHistory(config);
    const theme = THEMES[activeTheme] ?? THEMES.random;
    const newConfig = applyLocks(generateConfig(theme), config, locks);
    setConfig(newConfig);

    // Apply random modulation bindings unless locked
    if (!locks.has('modulation')) {
      clearAllBindings();
      const newBindings = randomModulationBindings();
      for (const binding of newBindings) {
        addBinding(binding);
      }
    }

    playUISound('success');
  }, [config, activeTheme, locks, pushHistory, setConfig, clearAllBindings, addBinding]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const [prev, ...rest] = history;
    setHistory(rest);
    setConfig(prev);
  }, [history, setConfig]);

  const handleMutate = useCallback(() => {
    playUISound('button-click');
    pushHistory(config);
    setConfig(mutateConfig(config));
    playUISound('success');
  }, [config, pushHistory, setConfig]);

  const handleGenerateBatch = useCallback(() => {
    const theme = THEMES[activeTheme] ?? THEMES.random;
    const batch = Array.from({ length: 6 }, () =>
      applyLocks(generateConfig(theme), config, locks),
    );
    setBatchConfigs(batch);
    setSelectedBatchIdx(null);
    setShowBatch(true);
  }, [activeTheme, config, locks]);

  const handleApplyBatch = useCallback(() => {
    if (selectedBatchIdx === null || !batchConfigs[selectedBatchIdx]) return;
    playUISound('button-click');
    pushHistory(config);
    setConfig(batchConfigs[selectedBatchIdx]);

    // Apply random modulation bindings for batch selection unless locked
    if (!locks.has('modulation')) {
      clearAllBindings();
      const newBindings = randomModulationBindings();
      for (const binding of newBindings) {
        addBinding(binding);
      }
    }

    setShowBatch(false);
    setBatchConfigs([]);
    setSelectedBatchIdx(null);
    playUISound('success');
  }, [selectedBatchIdx, batchConfigs, config, pushHistory, setConfig, locks, clearAllBindings, addBinding]);

  const toggleLock = useCallback((key: LockKey) => {
    setLocks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // ------ Render ------

  return (
    <div className="space-y-5">
      {/* Surprise Me */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3">
          Style Generator
        </h3>
        <div className="flex gap-2">
          <button
            onClick={handleSurpriseMe}
            className="relative flex-1 px-4 py-2.5 rounded text-ui-sm font-medium transition-all border border-accent/50 bg-accent/10 text-accent hover:bg-accent/20 hover:border-accent active:scale-[0.97] font-cinematic overflow-hidden group"
          >
            {/* Kyber glow pulse */}
            <span className="absolute inset-0 rounded bg-accent/5 animate-pulse pointer-events-none" />
            <span className="relative z-10">Surprise Me</span>
          </button>
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className={`px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border ${
              history.length > 0
                ? 'border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
                : 'border-border-subtle/50 text-text-muted cursor-not-allowed'
            }`}
            title={history.length > 0 ? `Undo (${history.length} steps)` : 'No history'}
          >
            Undo
          </button>
        </div>
      </div>

      {/* Theme Presets */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3">
          Theme
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(THEMES).map(([key, theme]) => (
            <button
              key={key}
              onClick={() => setActiveTheme(key)}
              className={`px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border ${
                activeTheme === key
                  ? 'border-accent bg-accent-dim text-accent'
                  : 'border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light'
              }`}
            >
              {theme.label}
            </button>
          ))}
        </div>
      </div>

      {/* Constrained Randomizer Locks */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3">
          Lock Parameters
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {LOCK_OPTIONS.map(({ key, label }) => {
            const isLocked = locks.has(key);
            return (
              <button
                key={key}
                onClick={() => toggleLock(key)}
                className={`flex items-center gap-2 px-3 py-2 rounded text-ui-xs transition-colors border ${
                  isLocked
                    ? 'border-accent/60 bg-accent-dim text-accent'
                    : 'border-border-subtle bg-bg-surface text-text-secondary hover:text-text-primary hover:border-border-light'
                }`}
              >
                <span className="text-ui-sm">{isLocked ? '\u{1F512}' : '\u{1F513}'}</span>
                <span className="font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mutation Mode */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3">
          Mutation Mode
        </h3>
        <button
          onClick={handleMutate}
          className="w-full px-3 py-2 rounded text-ui-xs font-medium transition-colors border border-border-subtle bg-bg-surface text-text-secondary hover:text-text-primary hover:border-border-light"
        >
          Change this design a little
        </button>
        <p className="text-ui-sm text-text-muted mt-1.5">
          Randomly tweaks 2-4 parameters by small amounts. Great for iterating.
        </p>
      </div>

      {/* Batch Preview */}
      <div>
        <h3 className="text-ui-sm text-accent uppercase tracking-widest font-semibold mb-3">
          Batch Preview
        </h3>
        <button
          onClick={handleGenerateBatch}
          className="w-full px-3 py-2 rounded text-ui-xs font-medium transition-colors border border-border-subtle bg-bg-surface text-text-secondary hover:text-text-primary hover:border-border-light mb-3"
        >
          Generate 6 Variations
        </button>

        {showBatch && batchConfigs.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-2">
              {batchConfigs.map((bc, idx) => (
                <MiniPreviewCard
                  key={idx}
                  config={bc}
                  isSelected={selectedBatchIdx === idx}
                  onSelect={() => setSelectedBatchIdx(idx)}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleApplyBatch}
                disabled={selectedBatchIdx === null}
                className={`flex-1 px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border ${
                  selectedBatchIdx !== null
                    ? 'border-accent bg-accent-dim text-accent hover:bg-accent/20'
                    : 'border-border-subtle/50 text-text-muted cursor-not-allowed'
                }`}
              >
                Apply Selected
              </button>
              <button
                onClick={() => {
                  setShowBatch(false);
                  setBatchConfigs([]);
                  setSelectedBatchIdx(null);
                }}
                className="px-3 py-1.5 rounded text-ui-xs font-medium transition-colors border border-border-subtle text-text-secondary hover:text-text-primary hover:border-border-light"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Standalone hook — used by DesignPanel for the top-level shortcut button
// ---------------------------------------------------------------------------

/**
 * Provides a single "surprise me" action that generates a random config using
 * the default "random" theme (no locks). Intended for the prominent shortcut
 * button at the top of the Design tab.
 */
export function useSurpriseMe() {
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  const clearAllBindings = useBladeStore((s) => s.clearAllBindings);
  const addBinding = useBladeStore((s) => s.addBinding);

  // Keep a small undo stack local to this hook instance so the full
  // Randomizer panel undo still works independently.
  const historyRef = useRef<BladeConfig[]>([]);

  const surprise = useCallback(() => {
    historyRef.current = [config, ...historyRef.current].slice(0, 30);
    const theme = THEMES.random;
    setConfig(generateConfig(theme));

    // Apply random modulation bindings
    clearAllBindings();
    const newBindings = randomModulationBindings();
    for (const binding of newBindings) {
      addBinding(binding);
    }
  }, [config, setConfig, clearAllBindings, addBinding]);

  const undo = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const [prev, ...rest] = historyRef.current;
    historyRef.current = rest;
    setConfig(prev);
  }, [setConfig]);

  return { surprise, undo, canUndo: historyRef.current.length > 0 };
}
