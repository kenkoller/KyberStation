import { create } from 'zustand';
import type { VisualizationLayerId } from '@/lib/visualizationTypes';

export type ViewMode = 'blade' | 'angle' | 'strip' | 'cross' | 'uv-unwrap';
export type RenderMode = 'photorealistic' | 'pixel';
// `CanvasMode` removed in v0.15.x — 3D blade view was retired in v0.14
// (see CLAUDE.md `1.5x` entry). The field had been kept on the store
// for persistence-state safety; with no readers, it's now safe to drop.
// OV6 (2026-04-21): 5 → 4 tabs. Dynamics was absorbed into Design per
// UI_OVERHAUL_v2_PROPOSAL §1. Persisted state referencing 'dynamics' is
// remapped to 'design' at load time by the layoutStore migration.
export type ActiveTab = 'gallery' | 'design' | 'audio' | 'output';
export type LayoutMode = 'sidebar' | 'horizontal';
export type FullscreenOrientation = 'horizontal' | 'vertical';

/**
 * Gallery view mode — added 2026-04-29 for the grid-default refactor.
 * 'grid' = responsive flex-wrap card grid (default for new users).
 * 'list' = legacy A/B sidebar (filter rail + selectable list + hero detail).
 * Persisted in localStorage so the user's last selection sticks.
 */
export type GalleryView = 'grid' | 'list';

// ─── Left-rail overhaul (v0.14.0) ────────────────────────────────────────────
// Unified section taxonomy for the left sidebar nav. Each ID maps to one
// component slot in MainContent. PR 2 made this the only path on desktop;
// `activeTab` survives only for the mobile/tablet shells until PR 5.

export type SectionId =
  // SETUP — what saber are you designing for?
  | 'my-saber'
  | 'hardware'
  // DESIGN — how does it look?
  | 'blade-style'
  | 'color'
  | 'ignition-retraction'
  | 'combat-effects'
  | 'layer-compositor'
  | 'phases'
  // REACTIVITY — how does it respond?
  | 'reactions'
  | 'routing'
  | 'motion-simulation'
  | 'gesture-controls'
  // TEMPLATE — imported template inspection
  | 'template-tree'
  // OUTPUT — how do you ship it?
  | 'audio'
  | 'output'
  // Cross-group surface (Saber Card / Crystal export — kept under DESIGN/OUTPUT
  // for now per the audit's "Saber Card / Crystal" entry; section ID retained
  // so persisted state from earlier sessions stays valid).
  | 'my-crystal';

export type SidebarGroupId =
  | 'setup'
  | 'design'
  | 'reactivity'
  | 'output';

export interface UIStore {
  viewMode: ViewMode;
  renderMode: RenderMode;
  activeTab: ActiveTab;
  brightness: number;
  showHUD: boolean;
  canvasTheme: string;
  showEffectComparison: boolean;
  /** The row picked on the Combat Effects page: an effect, 'swing' or '__general__'. */
  combatEffect: string;
  /** Which color channel is actively being edited in ColorPanel */
  activeColorChannel: string;
  /** Analyze mode shows pixel strip + RGB graph; clean mode hides them for cinematic view */
  analyzeMode: boolean;
  /** Vertical canvas panel width ratios — blade, pixel strip, RGB graph (sum to 1.0) */
  verticalPanelWidths: { blade: number; strip: number; graph: number };

  // ── Layout & Panel Visibility ──
  /** Sidebar width in pixels (resizable via drag handle) */
  sidebarWidth: number;
  /** Show/hide the hilt graphic in the blade panel */
  showHilt: boolean;
  /** Show/hide the measurement-inch ruler + grid behind the blade. Phase 1.5. */
  showGrid: boolean;
  /** Individual panel visibility toggles */
  showBladePanel: boolean;
  showPixelPanel: boolean;
  /** Engine tick pause — freezes blade state simulation. Set together
   *  with `isPaused` by PauseButton; partial-pause mode sets this to
   *  false so the realistic blade keeps rendering. */
  animationPaused: boolean;
  /** Global pause switch — freezes every RAF in the app that honors
   *  `{ enabled: !isPaused }` plus CSS motion (via usePauseSystem). */
  isPaused: boolean;
  /**
   * W5 (2026-04-22): pause scope.
   *   'full'    — everything frozen (analysis + pixel strip + blade
   *               canvas + CSS + engine ticks). Default.
   *   'partial' — everything frozen EXCEPT the realistic blade canvas
   *               and its engine ticks. Pixel strip + LED readouts +
   *               analysis rail + expanded slot all freeze; the blade
   *               preview keeps rendering so the user can stage a
   *               moment and still see the saber alive.
   * The field is only meaningful when `isPaused` is true.
   */
  pauseScope: 'full' | 'partial';
  timeScale: number;
  /** Battery preset index for power draw estimation. @deprecated Use `batteryId` for warning math; this index drives the legacy mAh-only runtime estimator. */
  batteryPresetIdx: number;
  /**
   * Selected battery ID — drives the manufacturer-rated max-discharge
   * warning math in `lib/batteryTypes.ts`. See `BATTERIES` for the list.
   * Use `'custom'` paired with `customBattery` to specify an unlisted cell.
   */
  batteryId: string;
  /** Custom-battery spec — only consulted when `batteryId === 'custom'`. */
  customBattery: { capacityMah: number; maxDischargeA: number; voltageNominal: number } | null;
  /** Per-tab section ordering — maps tab → ordered array of section IDs */
  sectionOrder: Partial<Record<ActiveTab, string[]>>;
  /** Layout mode — sidebar (vertical blade, side tabs) or horizontal (blade on top, tabs below) */
  layoutMode: LayoutMode;
  /** Custom tab order for desktop tab bar (empty = default order) */
  tabOrder: string[];
  /** Fullscreen preview mode — blade takes over entire viewport */
  isFullscreen: boolean;
  /** The phone itself is the hilt (`HiltMode`). */
  hiltMode: boolean;
  /** Orientation of the blade in fullscreen preview */
  fullscreenOrientation: FullscreenOrientation;
  /**
   * Edit Mode — when true, clicking the blade canvas places an effect's
   * spatial position (see `editTarget`) and the Fett263 Edit Mode define
   * wraps emitted code in RgbArg/IntArg argument templates. Unified flag
   * shared by canvas, output panel, and any future direct-manipulation
   * surfaces.
   */
  editMode: boolean;
  /**
   * Which effect Edit Mode clicks place. When `editMode` is false this is
   * ignored. Added in v0.3.0 for spatial blast alongside lockup.
   */
  editTarget: 'lockup' | 'blast';

  /**
   * Hot-mod hover identity — the id of the modulator row the user is
   * currently hovering or has focused in the LayerStack. Downstream
   * parameter renderers may read this to faintly tint themselves in the
   * modulator's identity color, giving a "show me what this mod drives"
   * affordance (§7 North Star modulatorHoverHighlight).
   *
   * `null` when nothing is hovered. A proper routing lookup (param ↔ mod)
   * lands with the v1.1 modulation-routing scaffold; for W6b the store
   * slice is the seam consumers bind against today.
   */
  hoveredModulatorId: string | null;

  /**
   * Reciprocal hover identity — the parameter path (e.g. `shimmer`,
   * `noiseIntensity`, `baseColor.r`) the user is currently hovering on
   * a ParameterBank row. Modulator plates read this + the binding list
   * to subtly accent themselves when they drive the hovered parameter,
   * closing the loop on the v1.0 "what drives this slider?" affordance.
   *
   * `null` when no parameter is hovered. Symmetric with
   * `hoveredModulatorId` (plate → params); together the two fields
   * form the bidirectional v1.1 hover-wire feedback.
   */
  hoveredParameterPath: string | null;

  /**
   * Click-to-route "armed" modulator — v1.0 modulation Preview.
   *
   * When a user clicks a modulator plate, it gets "armed": the next
   * click on a numeric parameter scrub field creates a binding from
   * that modulator to that parameter. Only one modulator can be armed
   * at a time. Escape key globally disarms.
   *
   * Separate from `hoveredModulatorId` (transient hover glow) and from
   * `layerStore.selectedLayerId` (the layer-config panel's selection).
   */
  armedModulatorId: string | null;

  /**
   * OV8 — STATE-mode takeover. When true AND activeTab === 'design',
   * the center blade preview is replaced by a full-width 9-state
   * vertical stack of captureStateFrame snapshots. Desktop only.
   * Toggled via `[ SINGLE BLADE ] · [ ALL STATES ]` chip + ⌘5.
   */
  showStateGrid: boolean;

  /**
   * Phase 2A — 3D blade view. When true, the center blade preview
   * renders a Three.js R3F scene (`BladeScene3D`) instead of the 2D
   * canvas (`BladeCanvas`). Both read the same engine LED buffer.
   * Desktop only. Toggled via `[ 2D | 3D ]` pill in the view controls.
   */
  bladeView3D: boolean;

  /**
   * Hardware Preview mode. When true, the engine evaluates the
   * generated ProffieOS code through template-eval for pixel-accurate
   * rendering of what the real hardware will produce. This verifies
   * that the codegen output matches the visualizer's approximation.
   */
  hardwarePreview: boolean;

  /**
   * Why the current ProffieOS style can't be shown in the preview, or null.
   * Mirrored from the engine by `useBladeEngine`; not persisted.
   */
  previewError: string | null;

  /**
   * Which AnalysisRail layer is "expanded" below the pixel strip.
   * Defaults to `rgb-luma` on first load so the vertically-stacked
   * blade preview / pixel strip / detail graph reads like the prior
   * layout. `null` collapses the slot entirely, giving that vertical
   * space back to the blade. Post-OV11 (2026-04-21): replaces the
   * former AnalysisExpandOverlay full-screen portal.
   */
  expandedAnalysisLayerId: VisualizationLayerId | null;

  // ── OV11: drag-to-resize seams ──
  // Each is clamped to [min, max] with a default that the handle
  // resets to on double-click. Persist across reloads via
  // localStorage (kyberstation-ui-layout).
  /** AnalysisRail column width in CSS pixels. Default 200. */
  analysisRailWidth: number;
  /** Inspector column width in CSS pixels. Default 400. */
  inspectorWidth: number;
  /** Section 2 (blade + viz row) height in CSS pixels. Default 320. */
  section2Height: number;
  // ── Sidebar A/B v2 (Phase 1 — feature-flagged) ──
  /**
   * Column A width in CSS pixels for the Sidebar A/B layout. Default 280.
   * Only consulted when `useABLayout` is true AND the active section
   * provides a Column A list. See `docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md`.
   */
  columnAWidth: number;
  /**
   * Master flag for the Sidebar A/B v2 layout.
   *
   * Phase 2: blade-style is the first migrated section; default flipped
   * to `true` so the new layout is the default for users on launch.
   * Other sections still render legacy single-panel until later phases
   * migrate them. Users can toggle this off via Settings → Advanced (or
   * tests / debug URLs) to fall back to the legacy StylePanel for
   * blade-style.
   */
  useABLayout: boolean;
  // ── Left-rail overhaul (v0.14.0) ──
  /** Which sidebar section is selected. Default 'blade-style'. */
  activeSection: SectionId;
  /** Per-group collapse state for the sidebar. Default: all expanded. */
  sidebarGroupCollapsed: Record<SidebarGroupId, boolean>;

  /** W2: Pixel strip panel height in CSS pixels. Draggable 24-300 (Phase 1.5g bumped from 120). Default 36. */
  pixelStripHeight: number;
  /** W2: ExpandedAnalysisSlot height in CSS pixels. Draggable 40-400 (Phase 1.5i bumped from 240). Default 110. */
  expandedSlotHeight: number;
  /**
   * Phase 1.5f: "Point A" divider as fraction-of-container-width × 1000.
   * 180 → 0.18 → hilt zone is leftmost 18% of the BLADE PREVIEW panel.
   * Shared by BladeCanvas (hilt+blade positioning), PixelStripPanel
   * (LED 0 left edge), and VisualizationStack (waveform start X).
   */
  bladeStartFrac: number;
  /**
   * W4 (2026-04-22): which effects appear as chips in the action bar,
   * in render order. The dropdown next to the chips lets users toggle
   * individual effects in/out + offers a "Show all" that pins every
   * known effect. Empty array = no effects visible (IGNITE alone).
   * Default matches the pre-W4 shipped set: clash, blast, lockup, stab.
   */
  pinnedEffects: string[];
  /**
   * Gallery view mode — 'grid' (default) shows the large card grid of
   * all ~305 presets; 'list' shows the legacy A/B sidebar layout
   * (filter rail + selectable list + hero detail in Column B).
   * Persisted in localStorage under `kyberstation-gallery-view`.
   */
  galleryView: GalleryView;
  /**
   * Sprint 5E (2026-05-02): the most recent multi-preset import batch.
   * Populated when the user clicks "Import N Presets" on a config.h
   * paste. The ImportStatusBanner uses this to render a switcher
   * dropdown so users can flip the visualizer between any of the
   * recently-imported presets without having to navigate to My Presets.
   *
   * Ephemeral state — not persisted across page reloads. After a
   * reload the dropdown disappears; presets remain accessible from
   * the My Presets sidebar. Cleared by `convertImportToNative` and on
   * any single-style import (replaced with `null`).
   *
   * Shape: array of `{ id, name }` references into `userPresetStore.presets`.
   * `null` when no recent multi-preset batch is active.
   */
  recentImportBatch: Array<{ id: string; name: string }> | null;

  setViewMode: (mode: ViewMode) => void;
  setRenderMode: (mode: RenderMode) => void;
  setActiveTab: (tab: ActiveTab) => void;
  setBrightness: (brightness: number) => void;
  toggleHUD: () => void;
  setCanvasTheme: (theme: string) => void;
  toggleEffectComparison: () => void;
  setCombatEffect: (combatEffect: string) => void;
  setActiveColorChannel: (channel: string) => void;
  toggleAnalyzeMode: () => void;
  setVerticalPanelWidths: (widths: { blade: number; strip: number; graph: number }) => void;
  setSidebarWidth: (width: number) => void;
  toggleShowHilt: () => void;
  toggleShowGrid: () => void;
  toggleBladePanel: () => void;
  togglePixelPanel: () => void;
  toggleAnimationPaused: () => void;
  togglePause: (scope?: 'full' | 'partial') => void;
  setPaused: (paused: boolean, scope?: 'full' | 'partial') => void;
  setTimeScale: (scale: number) => void;
  cycleTimeScale: () => void;
  setBatteryPresetIdx: (idx: number) => void;
  setBatteryId: (id: string) => void;
  setCustomBattery: (spec: { capacityMah: number; maxDischargeA: number; voltageNominal: number } | null) => void;
  setSectionOrder: (tab: ActiveTab, order: string[]) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setTabOrder: (order: string[]) => void;
  toggleFullscreen: () => void;
  setHiltMode: (open: boolean) => void;
  setFullscreenOrientation: (o: FullscreenOrientation) => void;
  setEditMode: (on: boolean) => void;
  toggleEditMode: () => void;
  /** Sprint 5E (2026-05-02): set/clear the recently-imported multi-preset batch (drives the switcher dropdown in ImportStatusBanner). */
  setRecentImportBatch: (batch: Array<{ id: string; name: string }> | null) => void;
  setEditTarget: (target: 'lockup' | 'blast') => void;
  setHoveredModulator: (id: string | null) => void;
  setHoveredParameterPath: (path: string | null) => void;
  setArmedModulatorId: (id: string | null) => void;
  toggleStateGrid: () => void;
  setShowStateGrid: (on: boolean) => void;
  toggleBladeView3D: () => void;
  setBladeView3D: (on: boolean) => void;
  toggleHardwarePreview: () => void;
  setHardwarePreview: (on: boolean) => void;
  setPreviewError: (message: string | null) => void;
  setExpandedAnalysisLayerId: (id: VisualizationLayerId | null) => void;

  // ── OV11 setters ──
  setAnalysisRailWidth: (w: number) => void;
  setInspectorWidth: (w: number) => void;
  setSection2Height: (h: number) => void;
  setColumnAWidth: (w: number) => void;
  setUseABLayout: (enabled: boolean) => void;
  setPixelStripHeight: (h: number) => void;
  setExpandedSlotHeight: (h: number) => void;
  setBladeStartFrac: (n: number) => void;
  /** Every dragged panel edge back to its default. */
  resetLayoutSizes: () => void;
  setPinnedEffects: (effects: string[]) => void;
  togglePinnedEffect: (effect: string) => void;

  // ── Left-rail overhaul setters ──
  setActiveSection: (section: SectionId) => void;
  /** Phones: the Quick tab lies over the open section. Opening a section leaves it. */
  mobileQuick: boolean;
  setMobileQuick: (open: boolean) => void;
  toggleSidebarGroup: (group: SidebarGroupId) => void;

  // ── Gallery view setter ──
  setGalleryView: (view: GalleryView) => void;
}

// ─── OV11: resizable-region persistence ──────────────────────────────────────
//
// Constraints exported so the handles + layout can share one source
// of truth for min/max/default. These are intentionally wide ranges —
// the idea is to let power users tune the cockpit, with sensible
// fallbacks only if someone drags extreme.

export const REGION_LIMITS = {
  analysisRailWidth: { min: 140, max: 320, default: 200 },
  inspectorWidth:    { min: 280, max: 520, default: 400 },
  section2Height:    { min: 220, max: 520, default: 320 },
  pixelStripHeight:  { min: 24, max: 300, default: 36 },
  expandedSlotHeight:{ min: 40, max: 400, default: 110 },
  /**
   * Sidebar A/B v2 Phase 1: width of Column A inside MainContentABLayout.
   * Column A holds the list of items (styles, colors, ignitions, etc.);
   * Column B fills the remaining width with the deep editor for the
   * active A item. Only consulted when the section opts into the A/B
   * pattern AND `useABLayout` is true. See
   * `docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md` §3 for the layout spec.
   */
  columnAWidth:      { min: 220, max: 400, default: 280 },
  /**
   * Phase 1.5f: user-draggable Point A — the vertical divider inside
   * the BLADE PREVIEW panel that defines where the blade, pixel strip
   * and analysis-rail content all start. Expressed as a FRACTION of
   * the panel's container width × 1000 so the ResizeHandle integer
   * API (int min/max/default) can represent it without precision
   * loss. 180 → 0.18 → hilt zone spans the leftmost 18% of the
   * panel, blade + strip + waveform all render to the right of it.
   */
  bladeStartFrac:    { min: 80, max: 350, default: 180 },
} as const;

const OV11_STORAGE_KEY = 'kyberstation-ui-layout';

interface PersistedLayout {
  analysisRailWidth: number;
  inspectorWidth: number;
  section2Height: number;
  pixelStripHeight: number;
  expandedSlotHeight: number;
  bladeStartFrac: number;
  columnAWidth: number;
  useABLayout: boolean;
}

function clampRegion(
  key: keyof typeof REGION_LIMITS,
  value: number,
): number {
  const { min, max, default: def } = REGION_LIMITS[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return def;
  return Math.min(max, Math.max(min, value));
}

function loadPersistedLayout(): Partial<PersistedLayout> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(OV11_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedLayout>;
  } catch {
    return {};
  }
}

function savePersistedLayout(snap: PersistedLayout): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(OV11_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    /* ignore quota / SSR errors */
  }
}

const storedLayout = loadPersistedLayout();

const PINNED_EFFECTS_STORAGE_KEY = 'kyberstation-pinned-effects';

function loadPinnedEffects(): string[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PINNED_EFFECTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return null;
  }
}

function savePinnedEffects(effects: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PINNED_EFFECTS_STORAGE_KEY, JSON.stringify(effects));
  } catch {
    /* ignore */
  }
}

// ─── Left-rail overhaul persistence (v0.14.0) ────────────────────────────────

const ACTIVE_SECTION_STORAGE_KEY = 'kyberstation-active-section';
const SIDEBAR_COLLAPSE_STORAGE_KEY = 'kyberstation-sidebar-collapse';

const VALID_SECTION_IDS: ReadonlyArray<SectionId> = [
  // SETUP
  'my-saber', 'hardware',
  // DESIGN
  'blade-style', 'color', 'ignition-retraction', 'combat-effects', 'layer-compositor', 'phases',
  // REACTIVITY
  'reactions', 'routing', 'motion-simulation', 'gesture-controls',
  // TEMPLATE
  'template-tree',
  // OUTPUT
  'audio', 'output',
  // Cross-group / legacy
  'my-crystal',
];

const DEFAULT_SIDEBAR_COLLAPSE: Record<SidebarGroupId, boolean> = {
  setup: false,
  design: false,
  reactivity: false,
  output: false,
};

function loadActiveSection(): SectionId {
  try {
    if (typeof localStorage === 'undefined') return 'blade-style';
    const raw = localStorage.getItem(ACTIVE_SECTION_STORAGE_KEY);
    if (raw && VALID_SECTION_IDS.includes(raw as SectionId)) return raw as SectionId;
    return 'blade-style';
  } catch {
    return 'blade-style';
  }
}

function saveActiveSection(s: SectionId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ACTIVE_SECTION_STORAGE_KEY, s);
  } catch { /* ignore */ }
}

function loadSidebarCollapse(): Record<SidebarGroupId, boolean> {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SIDEBAR_COLLAPSE };
    const raw = localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SIDEBAR_COLLAPSE };
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    // Filter to only the current group taxonomy; ignore stale keys
    // (`appearance` / `behavior` / `advanced` / `routing` / `audio`) from
    // the pre-2026-04-27 sidebar IA. This prevents persisted state from
    // older sessions silently injecting unknown keys after the SETUP /
    // DESIGN / REACTIVITY / OUTPUT regrouping.
    const valid: SidebarGroupId[] = ['setup', 'design', 'reactivity', 'output'];
    const result: Record<SidebarGroupId, boolean> = { ...DEFAULT_SIDEBAR_COLLAPSE };
    for (const key of valid) {
      const v = parsed?.[key];
      if (typeof v === 'boolean') result[key] = v;
    }
    return result;
  } catch {
    return { ...DEFAULT_SIDEBAR_COLLAPSE };
  }
}

function saveSidebarCollapse(c: Record<SidebarGroupId, boolean>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, JSON.stringify(c));
  } catch { /* ignore */ }
}

// ─── Gallery view persistence ────────────────────────────────────────────────

const GALLERY_VIEW_STORAGE_KEY = 'kyberstation-gallery-view';

function loadGalleryView(): GalleryView {
  try {
    if (typeof localStorage === 'undefined') return 'grid';
    const raw = localStorage.getItem(GALLERY_VIEW_STORAGE_KEY);
    if (raw === 'grid' || raw === 'list') return raw;
    return 'grid';
  } catch {
    return 'grid';
  }
}

function saveGalleryView(view: GalleryView): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(GALLERY_VIEW_STORAGE_KEY, view);
  } catch { /* ignore */ }
}

// ─── Recent multi-preset import batch persistence (Sprint 5E follow-up) ──
//
// The batch itself is just `{id, name}[]` — small (~200 bytes for a typical
// 3-preset batch) and ephemeral-ish. Persisting lets the per-preset switcher
// survive page reloads, which fixes a small UX rough edge: today, refresh =
// dropdown gone (saved presets remain in My Presets sidebar regardless).
//
// Schema is forward-compatible: an array of `{id, name}` objects. If a
// future change adds fields, the load path picks the known fields out
// defensively. Garbage / non-array reads silently return `null`.

const IMPORT_BATCH_STORAGE_KEY = 'kyberstation-recent-import-batch';

function loadRecentImportBatch(): Array<{ id: string; name: string }> | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(IMPORT_BATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const batch: Array<{ id: string; name: string }> = [];
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof entry.id === 'string' &&
        typeof entry.name === 'string'
      ) {
        batch.push({ id: entry.id, name: entry.name });
      }
    }
    return batch.length > 0 ? batch : null;
  } catch {
    return null;
  }
}

function saveRecentImportBatch(
  batch: Array<{ id: string; name: string }> | null,
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (batch === null || batch.length === 0) {
      localStorage.removeItem(IMPORT_BATCH_STORAGE_KEY);
      return;
    }
    localStorage.setItem(IMPORT_BATCH_STORAGE_KEY, JSON.stringify(batch));
  } catch { /* ignore */ }
}

// ─── Battery selection persistence ────────────────────────────────────────────
//
// Battery is conceptually per-saber-chassis but for v1 we keep it on the
// global UI store with localStorage persistence — same pattern as other
// hardware-shaped global settings (brightness, layout). When/if multi-saber
// profiles want per-profile battery, the move is a 2-line lift into
// SaberProfile + thread the resolved battery through HardwarePanel props.

const BATTERY_STORAGE_KEY = 'kyberstation-battery-selection';

interface PersistedBatterySelection {
  id: string;
  custom: { capacityMah: number; maxDischargeA: number; voltageNominal: number } | null;
}

const DEFAULT_BATTERY_SELECTION: PersistedBatterySelection = {
  // Mirrors `DEFAULT_BATTERY_ID` in `lib/batteryTypes.ts`. Hardcoded
  // here to avoid an import cycle (uiStore is imported by the lib).
  id: '18650-vtc6',
  custom: null,
};

function loadBatterySelection(): PersistedBatterySelection {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_BATTERY_SELECTION };
    const raw = localStorage.getItem(BATTERY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BATTERY_SELECTION };
    const parsed = JSON.parse(raw) as Partial<PersistedBatterySelection>;
    const id = typeof parsed.id === 'string' && parsed.id.length > 0
      ? parsed.id
      : DEFAULT_BATTERY_SELECTION.id;
    const c = parsed.custom;
    const custom = c
      && typeof c === 'object'
      && typeof c.capacityMah === 'number'
      && typeof c.maxDischargeA === 'number'
      && typeof c.voltageNominal === 'number'
        ? { capacityMah: c.capacityMah, maxDischargeA: c.maxDischargeA, voltageNominal: c.voltageNominal }
        : null;
    return { id, custom };
  } catch {
    return { ...DEFAULT_BATTERY_SELECTION };
  }
}

function saveBatterySelection(sel: PersistedBatterySelection): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BATTERY_STORAGE_KEY, JSON.stringify(sel));
  } catch { /* ignore */ }
}

const initialBatterySelection = loadBatterySelection();


export const useUIStore = create<UIStore>((set) => ({
  viewMode: 'blade',
  renderMode: 'photorealistic',
  activeTab: 'design',
  brightness: 100,
  showHUD: true,
  canvasTheme: 'deep-space',
  showEffectComparison: false,
  combatEffect: 'clash',
  activeColorChannel: 'baseColor',
  analyzeMode: true,
  verticalPanelWidths: { blade: 0.50, strip: 0.12, graph: 0.38 },

  // Layout defaults
  sidebarWidth: 380,
  showHilt: true,
  showGrid: true,
  showBladePanel: true,
  showPixelPanel: true,
  animationPaused: false,
  isPaused: false,
  pauseScope: 'full' as const,
  timeScale: 1,
  batteryPresetIdx: 0,
  batteryId: initialBatterySelection.id,
  customBattery: initialBatterySelection.custom,
  sectionOrder: {},
  layoutMode: 'sidebar',
  tabOrder: [],
  isFullscreen: false,
  hiltMode: false,
  fullscreenOrientation: 'horizontal',
  editMode: false,
  editTarget: 'lockup',
  hoveredModulatorId: null,
  hoveredParameterPath: null,
  armedModulatorId: null,
  showStateGrid: false,
  bladeView3D: false,
  hardwarePreview: true,
  previewError: null,
  expandedAnalysisLayerId: 'rgb-luma',
  analysisRailWidth: clampRegion(
    'analysisRailWidth',
    storedLayout.analysisRailWidth ?? REGION_LIMITS.analysisRailWidth.default,
  ),
  inspectorWidth: clampRegion(
    'inspectorWidth',
    storedLayout.inspectorWidth ?? REGION_LIMITS.inspectorWidth.default,
  ),
  section2Height: clampRegion(
    'section2Height',
    storedLayout.section2Height ?? REGION_LIMITS.section2Height.default,
  ),
  pixelStripHeight: clampRegion(
    'pixelStripHeight',
    storedLayout.pixelStripHeight ?? REGION_LIMITS.pixelStripHeight.default,
  ),
  expandedSlotHeight: clampRegion(
    'expandedSlotHeight',
    storedLayout.expandedSlotHeight ?? REGION_LIMITS.expandedSlotHeight.default,
  ),
  bladeStartFrac: clampRegion(
    'bladeStartFrac',
    storedLayout.bladeStartFrac ?? REGION_LIMITS.bladeStartFrac.default,
  ),
  columnAWidth: clampRegion(
    'columnAWidth',
    storedLayout.columnAWidth ?? REGION_LIMITS.columnAWidth.default,
  ),
  // Phase 2: default flipped to true. Honor explicit-false in persisted
  // localStorage (a user who toggled OFF stays off), but undefined →
  // true so fresh visitors see the new A/B layout immediately.
  useABLayout: storedLayout.useABLayout !== false,
  pinnedEffects: loadPinnedEffects() ?? ['clash', 'blast', 'lockup', 'stab'],

  // ── Left-rail overhaul defaults ──
  activeSection: loadActiveSection(),
  sidebarGroupCollapsed: loadSidebarCollapse(),

  // ── Gallery view default ──
  galleryView: loadGalleryView(),

  // ── Sprint 5E + persistence follow-up: multi-preset import batch ──
  // Hydrated from localStorage on store init so the switcher survives
  // page reloads. Cleared by `convertImportToNative` (via the banner's
  // wrapped handler) and on single-style imports.
  recentImportBatch: loadRecentImportBatch(),

  setViewMode: (viewMode) => set({ viewMode }),
  setRenderMode: (renderMode) => set({ renderMode }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setBrightness: (brightness) => set({ brightness }),
  toggleHUD: () => set((state) => ({ showHUD: !state.showHUD })),
  setCanvasTheme: (canvasTheme) => set({ canvasTheme }),
  toggleEffectComparison: () => set((state) => ({ showEffectComparison: !state.showEffectComparison })),
  setCombatEffect: (combatEffect) => set({ combatEffect }),
  setActiveColorChannel: (activeColorChannel) => set({ activeColorChannel }),
  toggleAnalyzeMode: () => set((state) => ({ analyzeMode: !state.analyzeMode })),
  setVerticalPanelWidths: (verticalPanelWidths) => set({ verticalPanelWidths }),
  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth: Math.max(280, Math.min(600, sidebarWidth)) }),
  toggleShowHilt: () => set((state) => ({ showHilt: !state.showHilt })),
  toggleShowGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleBladePanel: () => set((state) => ({ showBladePanel: !state.showBladePanel })),
  togglePixelPanel: () => set((state) => ({ showPixelPanel: !state.showPixelPanel })),
  toggleAnimationPaused: () => set((state) => ({ animationPaused: !state.animationPaused })),
  togglePause: (scope = 'full') =>
    set((state) => {
      const next = !state.isPaused;
      // When pausing, set the engine flag to match the scope.
      // When un-pausing, always re-enable the engine.
      return {
        isPaused: next,
        pauseScope: scope,
        animationPaused: next ? scope === 'full' : false,
      };
    }),
  setPaused: (isPaused, scope = 'full') =>
    set({
      isPaused,
      pauseScope: scope,
      animationPaused: isPaused ? scope === 'full' : false,
    }),
  setTimeScale: (timeScale) => set({ timeScale: Math.max(0.1, Math.min(2, timeScale)) }),
  cycleTimeScale: () =>
    set((state) => {
      const steps = [1, 0.5, 0.25];
      const idx = steps.indexOf(state.timeScale);
      return { timeScale: steps[(idx + 1) % steps.length] };
    }),
  setBatteryPresetIdx: (batteryPresetIdx) => set({ batteryPresetIdx }),
  setBatteryId: (batteryId) => {
    set((state) => {
      saveBatterySelection({ id: batteryId, custom: state.customBattery });
      return { batteryId };
    });
  },
  setCustomBattery: (customBattery) => {
    set((state) => {
      saveBatterySelection({ id: state.batteryId, custom: customBattery });
      return { customBattery };
    });
  },
  setSectionOrder: (tab, order) => set((state) => ({
    sectionOrder: { ...state.sectionOrder, [tab]: order },
  })),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setTabOrder: (tabOrder) => set({ tabOrder }),
  setHiltMode: (hiltMode) => set(hiltMode ? { hiltMode, isFullscreen: false } : { hiltMode }),

  toggleFullscreen: () => set((state) => ({ isFullscreen: !state.isFullscreen })),
  setFullscreenOrientation: (fullscreenOrientation) => set({ fullscreenOrientation }),
  setEditMode: (editMode) => set({ editMode }),
  setRecentImportBatch: (recentImportBatch) => {
    saveRecentImportBatch(recentImportBatch);
    set({ recentImportBatch });
  },
  toggleEditMode: () => set((state) => ({ editMode: !state.editMode })),
  setEditTarget: (editTarget) => set({ editTarget }),
  setHoveredModulator: (hoveredModulatorId) => set({ hoveredModulatorId }),
  setHoveredParameterPath: (hoveredParameterPath) => set({ hoveredParameterPath }),
  setArmedModulatorId: (armedModulatorId) => set({ armedModulatorId }),
  toggleStateGrid: () => set((state) => ({ showStateGrid: !state.showStateGrid })),
  setShowStateGrid: (showStateGrid) => set({ showStateGrid }),
  toggleBladeView3D: () => set((state) => ({ bladeView3D: !state.bladeView3D })),
  setBladeView3D: (bladeView3D) => set({ bladeView3D }),
  toggleHardwarePreview: () => set((state) => ({ hardwarePreview: !state.hardwarePreview })),
  setHardwarePreview: (hardwarePreview) => set({ hardwarePreview }),
  setPreviewError: (previewError) => set({ previewError }),
  setExpandedAnalysisLayerId: (expandedAnalysisLayerId) => set({ expandedAnalysisLayerId }),

  setAnalysisRailWidth: (w) =>
    set((s) => {
      const analysisRailWidth = clampRegion('analysisRailWidth', w);
      savePersistedLayout({ ...snapshotLayout(s), analysisRailWidth });
      return { analysisRailWidth };
    }),
  setInspectorWidth: (w) =>
    set((s) => {
      const inspectorWidth = clampRegion('inspectorWidth', w);
      savePersistedLayout({ ...snapshotLayout(s), inspectorWidth });
      return { inspectorWidth };
    }),
  setSection2Height: (h) =>
    set((s) => {
      const section2Height = clampRegion('section2Height', h);
      savePersistedLayout({ ...snapshotLayout(s), section2Height });
      return { section2Height };
    }),
  setPixelStripHeight: (h) =>
    set((s) => {
      const pixelStripHeight = clampRegion('pixelStripHeight', h);
      savePersistedLayout({ ...snapshotLayout(s), pixelStripHeight });
      return { pixelStripHeight };
    }),
  setExpandedSlotHeight: (h) =>
    set((s) => {
      const expandedSlotHeight = clampRegion('expandedSlotHeight', h);
      savePersistedLayout({ ...snapshotLayout(s), expandedSlotHeight });
      return { expandedSlotHeight };
    }),
  setBladeStartFrac: (n) =>
    set((s) => {
      const bladeStartFrac = clampRegion('bladeStartFrac', n);
      savePersistedLayout({ ...snapshotLayout(s), bladeStartFrac });
      return { bladeStartFrac };
    }),
  setColumnAWidth: (w) =>
    set((s) => {
      const columnAWidth = clampRegion('columnAWidth', w);
      savePersistedLayout({ ...snapshotLayout(s), columnAWidth });
      return { columnAWidth };
    }),
  setUseABLayout: (enabled) =>
    set((s) => {
      const useABLayout = enabled === true;
      savePersistedLayout({ ...snapshotLayout(s), useABLayout });
      return { useABLayout };
    }),
  resetLayoutSizes: () =>
    set((s) => {
      const sizes = Object.fromEntries(
        Object.entries(REGION_LIMITS).map(([key, limits]) => [key, limits.default]),
      ) as Record<keyof typeof REGION_LIMITS, number>;
      savePersistedLayout({ ...snapshotLayout(s), ...sizes });
      return sizes;
    }),
  setPinnedEffects: (effects) => {
    savePinnedEffects(effects);
    set({ pinnedEffects: effects });
  },
  togglePinnedEffect: (effect) => {
    set((s) => {
      const next = s.pinnedEffects.includes(effect)
        ? s.pinnedEffects.filter((e) => e !== effect)
        : [...s.pinnedEffects, effect];
      savePinnedEffects(next);
      return { pinnedEffects: next };
    });
  },

  // ── Left-rail overhaul setters ──
  setActiveSection: (section) => {
    saveActiveSection(section);
    set({ activeSection: section, mobileQuick: false });
  },
  mobileQuick: false,
  setMobileQuick: (mobileQuick) => set({ mobileQuick }),
  toggleSidebarGroup: (group) => {
    set((s) => {
      const next = { ...s.sidebarGroupCollapsed, [group]: !s.sidebarGroupCollapsed[group] };
      saveSidebarCollapse(next);
      return { sidebarGroupCollapsed: next };
    });
  },

  // ── Gallery view setter ──
  setGalleryView: (galleryView) => {
    saveGalleryView(galleryView);
    set({ galleryView });
  },
}));

function snapshotLayout(s: UIStore): PersistedLayout {
  return {
    analysisRailWidth: s.analysisRailWidth,
    inspectorWidth: s.inspectorWidth,
    section2Height: s.section2Height,
    pixelStripHeight: s.pixelStripHeight,
    expandedSlotHeight: s.expandedSlotHeight,
    bladeStartFrac: s.bladeStartFrac,
    columnAWidth: s.columnAWidth,
    useABLayout: s.useABLayout,
  };
}
