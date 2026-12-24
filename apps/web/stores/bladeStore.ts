import { withSteps } from '@/lib/ignitionSteps';
import { create } from 'zustand';
import type {
  BladeConfig,
  BladeTopology,
  BladeState,
  SerializedBinding,
  ModulationPayload,
  UserAbility,
} from '@kyberstation/engine';
import { DEFAULT_TOPOLOGY } from '@kyberstation/engine';

// BladeConfig with modulation — optional field, additive per v1.1 spec.
// Stored as the engine's `BladeConfigWithModulation` shape. Friday v1.0
// Preview uses bare-source bindings only (no expressions until v1.1).
type BladeConfigPlusModulation = BladeConfig & { modulation?: ModulationPayload };

// Default config matching the prototype's Obi-Wan ANH preset
export const DEFAULT_CONFIG: BladeConfigPlusModulation = {
  name: 'Obi-Wan ANH',
  baseColor: { r: 0, g: 140, b: 255 },
  clashColor: { r: 255, g: 255, b: 255 },
  lockupColor: { r: 255, g: 200, b: 80 },
  blastColor: { r: 255, g: 255, b: 255 },
  style: 'stable',
  ignition: 'standard',
  retraction: 'standard',
  ignitionMs: 300,
  retractionMs: 800,
  shimmer: 0.1,
  ledCount: 144,
  // modulation: intentionally undefined by default — most blades have no bindings.
};

export interface BladeStore {
  // Configuration
  config: BladeConfigPlusModulation;
  topology: BladeTopology;
  activeSegmentId: string;

  // Runtime state
  bladeState: BladeState;
  isOn: boolean;
  fps: number;

  // Motion simulation
  motionSim: {
    swing: number;
    angle: number;
    twist: number;
    battery: number;
    autoSwing: boolean;
    autoDuel: boolean;
  };

  /** The last special ability used (Fett263 prop), and how many there have been. */
  ability: { id: UserAbility; count: number } | null;
  /** How often the hilt's color change was used in the app. */
  colorChanges: number;

  /** The last ignition or retraction played for a look, and how many there have been. */
  replay: { what: 'ignition' | 'retraction'; count: number } | null;

  // Effect log
  effectLog: string[];

  // Actions
  updateConfig: (partial: Partial<BladeConfigPlusModulation>) => void;
  setConfig: (config: BladeConfigPlusModulation) => void;
  setStyle: (styleId: string) => void;
  setColor: (key: string, color: { r: number; g: number; b: number }) => void;
  setIgnition: (id: string) => void;
  setRetraction: (id: string) => void;
  setBladeState: (state: BladeState) => void;
  setIsOn: (on: boolean) => void;
  setFps: (fps: number) => void;
  setMotionSim: (partial: Partial<BladeStore['motionSim']>) => void;
  castAbility: (id: UserAbility) => void;
  changeColor: () => void;
  playTransition: (what: 'ignition' | 'retraction') => void;
  addEffectLog: (entry: string) => void;
  setTopology: (topology: BladeTopology) => void;
  setActiveSegment: (segmentId: string) => void;
  loadPreset: (config: BladeConfigPlusModulation) => void;

  // ── Modulation routing (v1.0 Preview / v1.1 Core) ──
  /**
   * Append a new binding to `config.modulation.bindings`. If the config
   * has no `modulation` payload yet, one is seeded with `version: 1`.
   */
  addBinding: (binding: SerializedBinding) => void;
  removeBinding: (bindingId: string) => void;
  updateBinding: (bindingId: string, partial: Partial<SerializedBinding>) => void;
  toggleBindingBypass: (bindingId: string) => void;
  clearAllBindings: () => void;

  // ── Import preservation (Phase 2B, 2026-05-02) ──
  /**
   * Strip `importedRawCode` / `importedAt` / `importedSource` from the
   * current config. Subsequent exports regenerate from BladeConfig
   * fields rather than re-emitting the imported code verbatim.
   *
   * One-way operation — the imported code cannot be recovered after
   * this without re-pasting. Bound to the "Convert to Native" button
   * surfaced in the OUTPUT panel's import banner.
   */
  convertImportToNative: () => void;
}

let presetLoadCount = 0;

/** How many times a whole design has been loaded, as opposed to edited. */
export function getPresetLoadCount(): number {
  return presetLoadCount;
}

/** The preview's blade, with its main part at this many LEDs. */
function withLedCount(topology: BladeTopology, ledCount: number): BladeTopology {
  if (!ledCount || ledCount === topology.totalLEDs) return topology;
  return {
    ...topology,
    totalLEDs: ledCount,
    segments: topology.segments.map((seg, i) => (i === 0 ? { ...seg, endLED: ledCount - 1 } : seg)),
  };
}

/** A single blade is as long as the design says. Several blades keep their own layout. */
const followDesign = (topology: BladeTopology, config: BladeConfig) =>
  topology.segments.length === 1 ? withLedCount(topology, config.ledCount) : topology;

export const useBladeStore = create<BladeStore>((set) => ({
  config: DEFAULT_CONFIG,
  topology: withLedCount(DEFAULT_TOPOLOGY, DEFAULT_CONFIG.ledCount),
  activeSegmentId: 'main',
  // W1 (2026-04-22): saber default-on so the analysis rail panels
  // have a lit blade to visualise on first load — empty waveforms
  // read as "nothing working" to new users. Users can still retract
  // via the action bar any time.
  bladeState: 'on' as BladeState,
  isOn: true,
  fps: 0,
  motionSim: {
    swing: 0,
    angle: 50,
    twist: 50,
    battery: 100,
    autoSwing: false,
    autoDuel: false,
  },
  ability: null,
  colorChanges: 0,
  replay: null,
  effectLog: [],

  updateConfig: (partial) =>
    set((state) => {
      const config = { ...state.config, ...partial };
      return { config, topology: followDesign(state.topology, config) };
    }),

  setConfig: (config) => set((state) => ({ config, topology: followDesign(state.topology, config) })),

  setStyle: (styleId) =>
    set((state) => ({ config: { ...state.config, style: styleId } })),

  setColor: (key, color) =>
    set((state) => ({ config: { ...state.config, [key]: color } })),

  setIgnition: (id) =>
    set((state) => ({ config: { ...state.config, ...withSteps('ignition', id, state.config), ignition: id } })),

  setRetraction: (id) =>
    set((state) => ({ config: { ...state.config, ...withSteps('retraction', id, state.config), retraction: id } })),

  setBladeState: (bladeState) => set({ bladeState }),

  setIsOn: (isOn) => set({ isOn }),

  setFps: (fps) => set({ fps }),

  setMotionSim: (partial) =>
    set((state) => ({ motionSim: { ...state.motionSim, ...partial } })),

  castAbility: (id) =>
    set((state) => ({ ability: { id, count: (state.ability?.count ?? 0) + 1 } })),

  changeColor: () => set((state) => ({ colorChanges: state.colorChanges + 1 })),
  playTransition: (what) => set((state) => ({ replay: { what, count: (state.replay?.count ?? 0) + 1 } })),

  addEffectLog: (entry) =>
    set((state) => ({
      effectLog: [entry, ...state.effectLog].slice(0, 20),
    })),

  setTopology: (topology) => set({ topology }),

  setActiveSegment: (segmentId) => set({ activeSegmentId: segmentId }),

  loadPreset: (config) => {
    presetLoadCount++;
    set((state) => ({ config, topology: withLedCount(state.topology, config.ledCount) }));
  },

  convertImportToNative: () =>
    set((state) => {
      // Spread, then explicitly overwrite the import fields with undefined
      // so they're stripped from the JSON shape on the next persist /
      // export. Using delete on a frozen object would throw under strict
      // mode; omitting via destructuring + spread keeps the operation
      // immutable and avoids leaking the typing escape hatch.
      // altPhaseColors + detectedEffectIds are import-time read-only
      // surfaces — once the user converts to native, the visualizer
      // becomes the source of truth, so they're cleared too.
      const {
        importedRawCode: _importedRawCode,
        importedAt: _importedAt,
        importedSource: _importedSource,
        altPhaseColors: _altPhaseColors,
        detectedEffectIds: _detectedEffectIds,
        ...rest
      } = state.config;
      return { config: rest };
    }),

  // ── Modulation routing actions ──

  addBinding: (binding) =>
    set((state) => {
      const existing = state.config.modulation;
      const modulation: ModulationPayload = existing
        ? { ...existing, bindings: [...existing.bindings, binding] }
        : { version: 1, bindings: [binding] };
      return { config: { ...state.config, modulation } };
    }),

  removeBinding: (bindingId) =>
    set((state) => {
      const existing = state.config.modulation;
      if (!existing) return state;
      const bindings = existing.bindings.filter((b) => b.id !== bindingId);
      // If the last binding was removed, leave the modulation payload in
      // place (empty) rather than deleting it — simpler invariant for
      // consumers that check `config.modulation !== undefined`.
      const modulation: ModulationPayload = { ...existing, bindings };
      return { config: { ...state.config, modulation } };
    }),

  updateBinding: (bindingId, partial) =>
    set((state) => {
      const existing = state.config.modulation;
      if (!existing) return state;
      const bindings = existing.bindings.map((b) =>
        b.id === bindingId ? { ...b, ...partial } : b,
      );
      const modulation: ModulationPayload = { ...existing, bindings };
      return { config: { ...state.config, modulation } };
    }),

  toggleBindingBypass: (bindingId) =>
    set((state) => {
      const existing = state.config.modulation;
      if (!existing) return state;
      const bindings = existing.bindings.map((b) =>
        b.id === bindingId ? { ...b, bypassed: !b.bypassed } : b,
      );
      const modulation: ModulationPayload = { ...existing, bindings };
      return { config: { ...state.config, modulation } };
    }),

  clearAllBindings: () =>
    set((state) => {
      if (!state.config.modulation) return state;
      const modulation: ModulationPayload = { ...state.config.modulation, bindings: [] };
      return { config: { ...state.config, modulation } };
    }),
}));
