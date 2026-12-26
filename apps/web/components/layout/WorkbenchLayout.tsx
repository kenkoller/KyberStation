'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { useBladeEngine } from '@/hooks/useBladeEngine';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useTimelinePlayback } from '@/hooks/useTimelinePlayback';

import { useUIStore } from '@/stores/uiStore';
import type { SectionId } from '@/stores/uiStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { addToQueueWithToast } from '@/lib/addToQueue';
import { whenIdle } from '@/lib/whenIdle';
import { useSoundSwitch } from '@/hooks/useSoundSwitch';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { useThemeApplier } from '@/hooks/useThemeApplier';
import { useAccessibilityApplier } from '@/hooks/useAccessibilityApplier';
import { usePerformanceTier } from '@/hooks/usePerformanceTier';
import { useAurebesh } from '@/hooks/useAurebesh';
import { usePauseSystem } from '@/hooks/usePauseSystem';
import { useWizardLink } from '@/hooks/useWizardLink';
import { ShareButton } from '@/components/layout/ShareButton';
import { UndoRedoButtons } from '@/components/layout/UndoRedoButtons';
import { surpriseMe } from '@/lib/surprise';
import { resetToOpened, startAgain } from '@/hooks/useUndoRedo';
import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { HeaderButton, headerButtonClasses } from '@/components/layout/HeaderButton';
import { FindBox } from '@/components/shared/FindBox';
import { HelpSwitch } from '@/components/shared/HelpSwitch';
import { ThemeButton } from '@/components/shared/ThemeButton';
import { SaveDialog } from '@/components/simple/SaveDialog';
import { preloadSections } from '@/components/layout/lazySections';
import { KeyboardShortcutsModal } from '@/components/layout/KeyboardShortcutsModal';
import { useOpened } from '@/components/shared/lazyPart';
import { BladeScene3D, EffectComparisonPanel, SaberWizard, SettingsModal, ShareDialog } from '@/components/shared/lazyParts';
import { VisualizationStack } from '@/components/editor/VisualizationStack';
import { PixelDebugOverlay } from '@/components/editor/PixelDebugOverlay';
import { CanvasLayout } from '@/components/editor/CanvasLayout';
// Left-rail overhaul (v0.14.0 PR 2): DesignPanel / AudioPanel / OutputPanel
// no longer mounted here — Sidebar + MainContent route to them via
// `components/layout/MainContent.tsx`. DesignPanel.tsx is still alive
// for the mobile/tablet shells (AppShell) and gets removed in PR 5.
// W10 (2026-04-22): desktop retired the 4-column TabColumnContent
// layout. DesignPanel owns everything now via ReorderableSections.
import { FullscreenPreview, FullscreenButton } from '@/components/editor/FullscreenPreview';
import { HiltMode } from '@/components/hilt/HiltMode';
import { DataTicker } from '@/components/hud/DataTicker';
import { EditorLevelSwitch } from '@/components/shared/EditorLevelSwitch';
import { useTickerStore } from '@/stores/tickerStore';
import { CornerBrackets } from '@/components/hud/CornerBrackets';
import { CanvasSkeleton } from '@/components/shared/Skeleton';
import { CommandPalette } from '@/components/shared/CommandPalette';
import { PutOnSaberButton } from '@/components/layout/PutOnSaberButton';
import { DeliveryRail } from '@/components/layout/DeliveryRail';
import { EditorStatus } from '@/components/layout/EditorStatus';
import { DesignTitle } from '@/components/layout/StatusBar';
import { BladeBar } from '@/components/editor/composition/BladeBar';
import { RightRail } from '@/components/layout/RightRail';
import { PageBar } from '@/components/layout/PageBar';
import { SettingsIcon } from '@/components/shared/SettingsIcon';
import { ViewMenu } from '@/components/layout/ViewMenu';
import { ResizeHandle } from '@/components/shared/ResizeHandle';
import { isTallBlade, REGION_LIMITS, TALL_BLADE } from '@/stores/uiStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { MainContent } from '@/components/layout/MainContent';
import { useCommandPalette, useRegisterCommands } from '@/hooks/useCommandPalette';
import { sectionCommands } from '@/lib/sectionCommands';
import type { Command } from '@/stores/commandStore';
import { withBasePath } from '@/lib/basePath';
import { CANVAS_THEMES } from '@/lib/canvasThemes';
import { EXTENDED_LOCATION_THEMES, EXTENDED_FACTION_THEMES } from '@/lib/extendedThemes';
import { useMetaKey } from '@/lib/platform';
import { lightUp } from '@/lib/blade/litEngine';
import { toggleOrTriggerEffect } from '@/lib/effectToggle';
// W4 (2026-04-22): EffectChip + its SUSTAINED_EFFECT_IDS / activeEffectsStore
// dependencies were extracted to components/editor/EffectChip.tsx so the new
// EffectsPinDropdown can reuse the chip without a circular import.
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// ─── HUD status messages for the data ticker strip ───
// Expanded 2026-04-20 from the original 8-message set per Ken's
// walkthrough feedback — he wanted more varied / more interesting
// chrome text while still reading as saber / ProffieOS-adjacent.
// Mix of: system-status readouts, hardware acknowledgements,
// Proffie-specific technical shorthand, and a few ambient flavor
// lines. Expanding the pool also makes the seamless loop less
// repetitive to the eye (longer content → loop period stretches).
/** Room for the blade and nine rows under it. */
const ALL_STATES_HEIGHT = 330;
/** Its toolbar, all that stays of the blade when it is hidden. */
const TOOLBAR_HEIGHT = 37;

const HUD_TICKER_MESSAGES = [
  'SYSTEMS NOMINAL',
  'BLADE CALIBRATED',
  'KYBER ALIGNED',
  'POWER STABLE',
  'CRYSTAL RESONANT',
  'STYLE ENGINE READY',
  'PROFFIE OS 7.x',
  'LED MATRIX SYNC',
  'NEOPIXEL GAMMA LOCKED',
  'SMOOTHSWING V2',
  'FETT263 COMPAT',
  'MOTION ARMED',
  'FONT LIBRARY LOADED',
  'WS2812B CHANNEL OK',
  'STM32 DFU READY',
  'CARRIER LOCKED',
  'TX · 115200 BAUD',
  'BOOSTER CAP CHARGED',
  'HILT THERMAL OK',
  'GYRO FUSED',
  'ACCELEROMETER ZEROED',
  'I²C BUS ACTIVE',
  'SD PRESET MOUNT',
  'FIRMWARE PINNED',
  'SHIMMER HARMONIC',
  'DIFFUSION KERNEL',
];

const viewButton = (on: boolean) =>
  `min-h-6 px-2.5 text-ui-xs font-medium transition-colors ${on ? 'bg-accent-dim text-accent' : 'text-text-muted hover:text-text-secondary'}`;

/**
 * Advanced on a computer. The menu is on the left at full height. Beside it are
 * the blade with its graphs, what the blade is made of (`DesignStrip`) and the
 * open page. The bar at the bottom has the saber and the ways to it.
 */
export function WorkbenchLayout() {
  const { engineRef, toggle, triggerEffect, releaseEffect } = useBladeEngine();
  const audio = useAudioEngine();
  const sound = useSoundSwitch();
  useThemeApplier();
  useAccessibilityApplier();
  usePerformanceTier();
  useAurebesh();
  usePauseSystem();
  // Hardware Preview (the "HW" toggle) is resolved inside useBladeEngine
  // together with the board-driven render mode — see lib/engineRenderMode.

  // Platform-aware kbd display: Mac shows ⌘K, Windows / Linux shows Ctrl+K.
  // The keyboard event handlers read (e.metaKey || e.ctrlKey) so either
  // physical modifier works regardless of what we display.
  const meta = useMetaKey();
  const kbdFor = (key: string) => `${meta.symbol}${meta.sep}${key}`;

  // Router for ⌘K palette navigation. Gallery is a cross-route
  // destination; everything else routes via `setActiveSection`.
  const router = useRouter();

  // ── Store selectors ──
  // Left-rail overhaul (v0.14.0 PR 2): activeTab + setActiveTab are no
  // longer driven from this layout. activeSection drives the sidebar +
  // MainContent. Mobile/tablet shells still use activeTab; the field
  // remains in uiStore for them.
  const activeSection = useUIStore((s) => s.activeSection);
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  const showEffectComparison = useUIStore((s) => s.showEffectComparison);
  const toggleEffectComparison = useUIStore((s) => s.toggleEffectComparison);
  // Phase 1.5x (2026-04-24): All States behavior reworked. The 9-state
  // stack now replaces the PIXEL STRIP + Expanded Slot regions only;
  // BLADE PREVIEW stays visible. The 2D/3D toggle restored in Phase 2A
  // of the Visualizer Upgrade Plan (3D blade renderer via R3F).
  const showStateGrid = useUIStore((s) => s.showStateGrid);
  const bladeView3D = useUIStore((s) => s.bladeView3D);
  const toggleBladeView3D = useUIStore((s) => s.toggleBladeView3D);

  // OV11: drag-to-resize slices. Each region has min/max/default in
  // REGION_LIMITS and a dedicated setter that persists to localStorage.
  const analysisRailWidth = useUIStore((s) => s.analysisRailWidth);
  const section2Height = useUIStore((s) => s.section2Height);
  const setAnalysisRailWidth = useUIStore((s) => s.setAnalysisRailWidth);
  const setSection2Height = useUIStore((s) => s.setSection2Height);
  const toggleTallBlade = useUIStore((s) => s.toggleTallBlade);
  const showBlade = useUIStore((s) => s.showBladePanel);
  const showGraphs = useUIStore((s) => s.showGraphs);
  // The blade is a slim band, so the open page has the room. What someone adds gets room of its own.
  const needsRoom = showStateGrid ? ALL_STATES_HEIGHT : bladeView3D || showGraphs ? TALL_BLADE : 0;
  const below = useUIStore((s) => (s.showStateGrid ? 0 : (s.showPixelPanel ? s.pixelStripHeight : 0) + (s.expandedAnalysisLayerId ? s.expandedSlotHeight : 0)));
  const bladeHeight = showBlade || needsRoom ? Math.max(section2Height, needsRoom) : TOOLBAR_HEIGHT;

  // Phase 1.5d: action-bar-local `isOn` moved into CanvasLayout
  // (which now renders the IGNITE/Retract toggle). Still referenced via
  // `useBladeStore.getState()` below for toggleWithAudio's audio trigger.
  const ledCount = useBladeStore((s) => s.config.ledCount);
  // Subscribed for the HUD ticker live entries below. The `setCanvasTheme`
  // setter is separately memoed for the palette's theme commands.
  const canvasTheme = useUIStore((s) => s.canvasTheme);

  // Canvas theme setter — surfaced via the ⌘K command palette. Kept
  // separate from the `canvasTheme` value subscription so the memoized
  // command list doesn't churn every time a theme command runs.
  const setCanvasTheme = useUIStore((s) => s.setCanvasTheme);

  // Pause toggle — surfaced as a TOGGLE palette command. Mirrors the
  // header PauseButton's behaviour (full-pause via the 'full' scope).
  const togglePause = useUIStore((s) => s.togglePause);

  // A11y toggles surfaced via the palette so users can flip them
  // without opening Settings. Both setters write through the
  // accessibility store, which also persists to localStorage and
  // syncs the OS reduced-motion preference for `reducedMotion`.
  const reduceBloom = useAccessibilityStore((s) => s.reduceBloom);
  const setReduceBloom = useAccessibilityStore((s) => s.setReduceBloom);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);
  const setReducedMotion = useAccessibilityStore((s) => s.setReducedMotion);

  // EDIT-group commands — Save Preset (window.prompt for v1, matches
  // SavePresetButton), Add to Queue (uses the same toast pipeline as
  // AddToQueueButton).

  // Build the HUD ticker content by interleaving the static lore pool
  // with live engine / UI readouts. The ticker is ambient decorative
  // chrome, so re-computing on tab / theme change is fine — it just
  // snaps to the new content at the next loop frame. Live entries:
  //   · TAB · <activeTab uppercase>
  //   · THEME · <canvasTheme uppercase>
  //   · LEDS · <ledCount>
  // Pattern: every 4th slot gets a live entry, then trailing live
  // entries flush at the end. Result: live data is spread through the
  // loop rather than clumped in one spot.
  // View controls for CanvasLayout's BLADE PREVIEW header.
  const viewControls = (
    <>
      <div role="group" aria-label="Flat or in 3D" className="flex overflow-hidden rounded border border-border-subtle">
        <button
          type="button"
          onClick={() => bladeView3D && toggleBladeView3D()}
          className={viewButton(!bladeView3D)}
          title="The blade from the side"
          aria-pressed={!bladeView3D}
        >
          2D
        </button>
        <button
          type="button"
          onClick={() => !bladeView3D && toggleBladeView3D()}
          onPointerEnter={BladeScene3D.preload}
          onFocus={BladeScene3D.preload}
          className={viewButton(bladeView3D)}
          title="The whole saber in 3D. Drag the saber to swing it, drag beside it to look around, click the blade to hit it there."
          aria-pressed={bladeView3D}
        >
          3D
        </button>
      </div>
      {showBlade && !needsRoom && (
        <button
          type="button"
          onClick={toggleTallBlade}
          data-help="blade-size"
          title={isTallBlade(section2Height) ? 'A slim blade, and more room for the page below' : 'A bigger blade, and less room for the page below'}
          className="touch-target rounded border border-border-light bg-bg-surface px-2 py-1 text-ui-xs font-medium text-text-primary transition-colors hover:border-accent-border"
        >
          {isTallBlade(section2Height) ? 'Smaller' : 'Bigger'}
          <span className="sr-only"> blade</span>
        </button>
      )}
      <ViewMenu className="touch-target rounded border border-border-light bg-bg-surface px-2 py-1 text-ui-xs font-medium text-text-primary transition-colors hover:border-accent-border aria-expanded:border-accent-border" />
      <FullscreenButton className="h-6 w-6" />
    </>
  );

  const showTicker = useTickerStore((s) => s.on);
  const tickerMessages = useMemo(() => {
    const live = [
      `SECTION · ${activeSection.toUpperCase()}`,
      `THEME · ${canvasTheme.toUpperCase()}`,
      `LEDS · ${ledCount}`,
    ];
    const out: string[] = [];
    let liveIdx = 0;
    for (let i = 0; i < HUD_TICKER_MESSAGES.length; i++) {
      out.push(HUD_TICKER_MESSAGES[i]);
      if ((i + 1) % 4 === 0 && liveIdx < live.length) {
        out.push(live[liveIdx++]);
      }
    }
    while (liveIdx < live.length) out.push(live[liveIdx++]);
    return out;
  }, [activeSection, canvasTheme, ledCount]);

  // ── Pixel buffer for VisualizationStack ──
  // The engine writes every frame into the same buffer, and takes a new one when
  // the number of LEDs changes. Setting the same buffer again renders nothing.
  const [pixels, setPixels] = useState<Uint8Array | null>(null);
  useAnimationFrame(() => setPixels(engineRef.current?.getPixels() ?? null), { maxFps: 4 });

  // ── Audio-wrapped toggle + effects ──
  const toggleWithAudio = useCallback(() => {
    const wasOn = useBladeStore.getState().isOn;
    toggle();
    if (wasOn) {
      audio.playRetraction();
    } else {
      audio.playIgnition();
    }
  }, [toggle, audio]);

  const triggerEffectWithAudio = useCallback(
    (type: string, params?: { strength?: number }) => {
      triggerEffect(type, params);
      audio.playEffect(type);
    },
    [triggerEffect, audio],
  );
  const releaseEffectWithAudio = useCallback(
    (type: string) => {
      releaseEffect(type);
      audio.releaseEffect(type);
    },
    [releaseEffect, audio],
  );

  // Shared effect-command dispatcher used by every palette effect row
  // and the action-bar chips. For sustained effects (Lockup, Drag,
  // Melt, Lightning, Force) it toggles — re-triggering from any source
  // while the effect is held releases it. For one-shots (Clash, Blast,
  // Stab, etc.) it just triggers and the engine decays naturally.
  // Runs the audio-aware trigger + the store-aware release through
  // `toggleOrTriggerEffect` in `@/lib/effectToggle`.
  const handleEffectCommand = useCallback(
    (effectType: string) => {
      toggleOrTriggerEffect(effectType, {
        triggerEffect: triggerEffectWithAudio,
        releaseEffect: releaseEffectWithAudio,
      });
    },
    [triggerEffectWithAudio, releaseEffectWithAudio],
  );

  // ── Modal visibility state ──
  // Declared before `handlers` so that `openShortcutsHelp` is in scope
  // when the keyboard-shortcut memo references it.
  const [showSettings, setShowSettings] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const openShortcutsHelp = useCallback(() => setShowShortcutsHelp(true), []);

  // Auto-open the Saber Wizard when entering /editor with `?wizard=1`.
  // The landing page's "Launch Wizard" CTA links to /editor?wizard=1
  // expecting this to fire.
  useWizardLink(() => setShowWizard(true));
  const wizardOpened = useOpened(showWizard);
  const settingsOpened = useOpened(showSettings);
  // Later clicks in the sidebar then open their section at once.
  useEffect(() => whenIdle(preloadSections), []);
  // ── AnalysisRail expand slot (post-OV11 density pass) ──
  // State lives in `uiStore.expandedAnalysisLayerId`. The rail's ↗
  // button routes through the setter; CanvasLayout's ExpandedAnalysisSlot
  // reads the id directly. Closed at first, so the blade has the room.
  const expandedLayerId = useUIStore((s) => s.expandedAnalysisLayerId);
  const setExpandedLayerId = useUIStore((s) => s.setExpandedAnalysisLayerId);

  // ── Keyboard shortcuts + timeline ──
  const handlers = useMemo(
    () => ({
      toggle: toggleWithAudio,
      triggerEffect: triggerEffectWithAudio,
      releaseEffect: releaseEffectWithAudio,
      openHelp: openShortcutsHelp,
      engineRef,
      navigate: (route: string) => router.push(route),
    }),
    [toggleWithAudio, triggerEffectWithAudio, releaseEffectWithAudio, openShortcutsHelp, engineRef, router],
  );
  useKeyboardShortcuts(handlers);
  useTimelinePlayback(toggleWithAudio, triggerEffectWithAudio, releaseEffectWithAudio);

  // ── ⌘K command palette ──
  // Arm the global ⌘K listener. Registration below supplies the initial
  // command set; owning panels may register more on mount in later waves.
  useCommandPalette();

  // EDIT-group palette helpers. Each wraps a side-effecting action with
  // a UI sound + the same toast / save panel the action-bar buttons use.
  const [savingPreset, setSavingPreset] = useState(false);
  const [sharing, setSharing] = useState(false);
  const handleSavePreset = useCallback(() => setSavingPreset(true), []);

  const handleAddToQueue = useCallback(() => {
    const current = useBladeStore.getState().config;
    addToQueueWithToast(current);
  }, []);

  const handleSurpriseMe = useCallback(() => surpriseMe(), []);

  const commands = useMemo<Command[]>(() => {
    const goToSection = (section: SectionId) => {
      router.push('/editor');
      setActiveSection(section);
    };
    const out: Command[] = [
      // ── NAVIGATE — left-rail overhaul (v0.14.0) ───────────────────
      // Gallery is a top-level route (/gallery). The remaining entries
      // route via `setActiveSection`. ⌘1–⌘5 in useKeyboardShortcuts.ts
      // mirror these.
      {
        id: 'nav:gallery',
        group: 'Pages',
        title: 'My blades and gallery',
        subtitle: 'The blades you saved, and ready-made ones to start from',
        kbd: kbdFor('1'),
        icon: '⚒',
        run: () => router.push('/gallery'),
      },
      ...sectionCommands(goToSection, kbdFor),
      // ── EDIT — current-config side-effects (save, queue, randomize) ──
      // These actions read the live bladeStore inside their `run` so the
      // palette doesn't need to re-render on every parameter tweak.
      {
        id: 'edit:save-preset',
        group: 'Your design',
        title: 'Save this design',
        subtitle: 'Keep it in this browser, under My blades',
        icon: '⭐',
        run: handleSavePreset,
      },
      {
        id: 'edit:share',
        group: 'Your design',
        title: 'Share this blade',
        subtitle: 'Send it as a link or a file, or open one someone sent',
        icon: '🔗',
        run: () => setSharing(true),
      },
      {
        id: 'edit:add-to-queue',
        group: 'Your design',
        title: 'Add this design to my saber',
        subtitle: 'Add it to the list of presets for your saber',
        icon: '📌',
        run: handleAddToQueue,
      },
      {
        id: 'edit:surprise-me',
        group: 'Your design',
        title: 'Surprise me',
        subtitle: 'A new blade by chance. Undo brings yours back',
        icon: '✨',
        run: handleSurpriseMe,
      },
      {
        id: 'edit:reset',
        group: 'Your design',
        title: 'Reset this blade',
        subtitle: 'Back to how it was when you opened it. Undo brings your changes back',
        icon: '↺',
        run: resetToOpened,
      },
      {
        id: 'edit:start-again',
        group: 'Your design',
        title: 'Start again with a plain blade',
        subtitle: 'Undo brings your design back',
        icon: '○',
        run: startAgain,
      },
      // ── TOGGLE — flip a binary state (pause / a11y) ─────────────────
      // Single label rather than per-state ("Pause animation" / "Resume
      // animation") so the palette stays predictable as state flips.
      {
        id: 'toggle:pause',
        group: 'Screen',
        title: 'Pause or go on',
        subtitle: 'Freeze the picture of the blade',
        kbd: 'Esc',
        icon: '⏸',
        run: () => togglePause('full'),
      },
      {
        id: 'toggle:reduce-bloom',
        group: 'Screen',
        title: reduceBloom ? 'Full glow' : 'Less glow',
        subtitle: 'How strongly the blade shines on screen',
        icon: '·',
        run: () => setReduceBloom(!reduceBloom),
      },
      {
        id: 'toggle:reduce-motion',
        group: 'Screen',
        title: reducedMotion ? 'All motion on screen' : 'Less motion on screen',
        subtitle: 'Fewer moving things in the app',
        icon: '·',
        run: () => setReducedMotion(!reducedMotion),
      },
      // ── EFFECTS ──────────────────────────────────────────────────
      {
        id: 'audition:ignite',
        group: 'Effects',
        title: 'Turn the blade on or off',
        kbd: 'Space',
        icon: '▶',
        run: toggleWithAudio,
      },
      {
        id: 'audition:clash',
        group: 'Effects',
        title: 'Clash',
        kbd: 'C',
        icon: '▶',
        run: () => handleEffectCommand('clash'),
      },
      {
        id: 'audition:blast',
        group: 'Effects',
        title: 'Blast',
        kbd: 'B',
        icon: '▶',
        run: () => handleEffectCommand('blast'),
      },
      {
        id: 'audition:lockup',
        group: 'Effects',
        title: 'Lockup',
        kbd: 'L',
        icon: '▶',
        run: () => handleEffectCommand('lockup'),
      },
      {
        id: 'audition:stab',
        group: 'Effects',
        title: 'Stab',
        kbd: 'S',
        icon: '▶',
        run: () => handleEffectCommand('stab'),
      },
      // The rest of the effects the saber has. The `kbd` strings mirror
      // EFFECT_SHORTCUTS_BY_CODE in `lib/keyboardShortcuts.ts`.
      {
        id: 'audition:lightning',
        group: 'Effects',
        title: 'Lightning',
        kbd: 'N',
        icon: '▶',
        run: () => handleEffectCommand('lightning'),
      },
      {
        id: 'audition:drag',
        group: 'Effects',
        title: 'Drag',
        kbd: 'D',
        icon: '▶',
        run: () => handleEffectCommand('drag'),
      },
      {
        id: 'audition:melt',
        group: 'Effects',
        title: 'Melt',
        kbd: 'M',
        icon: '▶',
        run: () => handleEffectCommand('melt'),
      },
      {
        id: 'audition:force',
        group: 'Effects',
        title: 'Force',
        kbd: 'F',
        icon: '▶',
        run: () => handleEffectCommand('force'),
      },
      // ── VIEW ──────────────────────────────────────────────────────
      {
        id: 'view:toggle-fx-compare',
        group: 'View and help',
        title: 'Effects side by side',
        subtitle: 'Show or hide a strip for every effect of this design',
        icon: '·',
        run: toggleEffectComparison,
      },
      {
        id: 'view:mute-audio',
        group: 'View and help',
        title: 'Sound on or off',
        subtitle: sound.title,
        icon: '·',
        run: sound.press,
      },
      {
        id: 'view:blade-size',
        group: 'View and help',
        title: 'Bigger or smaller blade',
        subtitle: 'A slim blade leaves more room for the page below it',
        icon: '·',
        run: toggleTallBlade,
      },
      {
        id: 'view:settings',
        group: 'View and help',
        title: 'Open Settings',
        icon: '·',
        run: () => setShowSettings(true),
      },
      {
        id: 'view:help',
        group: 'View and help',
        title: 'Keyboard shortcuts',
        kbd: '?',
        icon: '·',
        run: openShortcutsHelp,
      },
      {
        id: 'view:docs',
        group: 'View and help',
        title: 'Guides and reference',
        subtitle: 'Opens in a new tab',
        icon: '·',
        run: () => window.open(withBasePath('/docs'), '_blank', 'noopener'),
      },
      // ── WIZARD ────────────────────────────────────────────────────
      {
        id: 'wizard:open',
        group: 'A new blade',
        title: 'Open Saber Wizard',
        subtitle: 'Four steps: saber, character, color, feel',
        icon: '✦',
        run: () => setShowWizard(true),
      },
    ];

    // ── THEME ──────────────────────────────────────────────────────
    // Emit commands for the base 9 + extended locations + factions.
    // Surfaces all ~30 themes in the palette — the previous 8-entry
    // cap left two-thirds of the catalog discoverable only through the
    // Settings modal. Palette filtering by typed query keeps the
    // default view scannable; no separate "themes" section needed.
    const themeEntries: Array<{ id: string; label: string }> = [
      ...CANVAS_THEMES.map((t) => ({ id: t.id, label: t.label })),
      ...EXTENDED_LOCATION_THEMES.map((t) => ({ id: t.id, label: t.label })),
      ...EXTENDED_FACTION_THEMES.map((t) => ({ id: t.id, label: t.label })),
    ];
    for (const t of themeEntries) {
      out.push({
        id: `theme:${t.id}`,
        group: 'Themes',
        title: `Theme: ${t.label}`,
        icon: '◆',
        run: () => setCanvasTheme(t.id),
      });
    }

    return out;
  }, [
    setActiveSection,
    toggleWithAudio,
    handleEffectCommand,
    toggleEffectComparison,
    toggleTallBlade,
    sound,
    openShortcutsHelp,
    setCanvasTheme,
    router,
    kbdFor,
    handleSavePreset,
    handleAddToQueue,
    handleSurpriseMe,
    togglePause,
    reduceBloom,
    setReduceBloom,
    reducedMotion,
    setReducedMotion,
  ]);

  useRegisterCommands(commands);

  // ── Engine ready guard — show CanvasSkeleton until the engine mounts ──
  const [engineReady, setEngineReady] = useState(false);
  useEffect(() => {
    // engineRef is populated by useBladeEngine's first useEffect; wait one
    // microtask to let it run before marking ready.
    const id = requestAnimationFrame(() => setEngineReady(true));
    return () => cancelAnimationFrame(id);
  }, [engineRef]);

  // Phase 1.5h: auto-ignite 500ms after the engine is ready — the
  // workbench "comes alive" with a lit blade on first paint instead
  // of a retracted hilt. Always drives the ignition animation
  // regardless of persisted `isOn` state, because the BladeEngine
  // itself is a fresh instance on each page load (extendProgress
  // starts at 0) and would otherwise show a retracted hilt even
  // when `bladeStore.isOn` was persisted as true. Reset-then-ignite
  // forces both the store + engine into sync.
  const autoIgnitedRef = useRef(false);
  useEffect(() => {
    if (!engineReady || autoIgnitedRef.current) return;
    // Reset immediately so the blade starts from a clean retracted
    // state; ignition animation will then play within the 500ms
    // window from off → on.
    useBladeStore.getState().setIsOn(false);
    const timer = setTimeout(() => {
      autoIgnitedRef.current = true;
      // Someone quicker than this has lit it already.
      const { isOn: lit, config: design, setIsOn } = useBladeStore.getState();
      if (lit) return;
      if (!useUIStore.getState().isPaused) return toggleWithAudio();
      // Paused in the other editor: the blade is simply on, and still.
      if (engineRef.current) lightUp(engineRef.current, design);
      setIsOn(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [engineReady, toggleWithAudio]);

  // ─── Render ───
  return (
    <div className="h-screen flex flex-col bg-bg-deep text-text-primary font-sans overflow-hidden">
      <header className="relative flex items-center justify-between gap-2 px-3 py-1.5 border-b wide:px-4 border-border-subtle bg-bg-secondary shrink-0">
        {/* Left cluster: logo + project name.
            Wave 4 trim: the "Universal Saber Style Engine" subtitle and the
            version/profile breadcrumb were removed — StatusBar now owns PROFILE
            + BUILD identity (see W3). */}
        <div className="flex min-w-0 items-center gap-2 wide:gap-3">
          <div className="flex flex-col leading-none">
            <h1 className="font-cinematic text-ui-sm font-bold tracking-[0.15em] select-none">
              <span className="text-white">KYBER</span>
              <span className="text-accent">STATION</span>
            </h1>
          </div>

          {/* Header-level nav: removed in left-rail overhaul (v0.14.0
              PR 2). The sidebar (Sidebar.tsx) absorbs Gallery / Design /
              Audio / Output. ⌘K palette NAVIGATE commands route via
              `setActiveSection`. */}

          <DesignTitle />
          <SavePresetButton />
          <UndoRedoButtons />
        </div>

        {/* Right cluster: FPS, controls, ignite.
            Wave 4 trim: the "FX Compare" toggle moved to the ⌘K palette
            (its keybinding + toggle logic remain wired below). */}
        <div className="flex shrink-0 items-center gap-1.5 wide:gap-2">
          <ShareButton />

          {/* PauseButton removed from header (W4 2026-04-22) — it now
              lives in the action bar alongside Ignite/Retract so the
              blade transport controls are co-located. */}

          <HeaderButton
            onClick={sound.press}
            variant={sound.on ? 'accent' : 'default'}
            className={sound.on ? 'bg-accent-dim' : undefined}
            title={sound.title}
          >
            {sound.label}
          </HeaderButton>
          {sound.dialog}

          {/* Docs */}
          <Link
            href="/docs"
            data-help="docs"
            target="_blank"
            title="Guides, and what every setting does. Opens in a new tab."
            className="inline-flex items-center justify-center h-7 px-2 rounded-interactive text-ui-xs font-medium border border-border-subtle text-text-muted hover:text-text-secondary hover:border-border-light transition-colors select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-bg-secondary hidden [@media(min-width:1360px)]:inline-flex"
          >
            Docs
          </Link>

          <FindBox className="hidden desktop:inline-flex w-7 overflow-hidden [@media(min-width:1200px)]:w-32 [@media(min-width:1360px)]:w-36 wide:w-52" />

          <HeaderButton
            onClick={() => setShowWizard(true)}
            variant="accent"
            title="A new blade in four steps: your saber, kind, color and mood"
            aria-label="Open Saber Wizard"
            data-help="wizard"
            style={{
              // Subtle crystal-colour glow on hover — the var is set by
              // useCrystalAccent to match the current blade base colour.
              boxShadow: '0 0 8px rgb(var(--crystal-accent, var(--accent)) / 0.25)',
            }}
          >
            <span aria-hidden="true">✦</span>
            <span className="hidden [@media(min-width:1200px)]:inline">Wizard</span>
          </HeaderButton>

          <ThemeButton className={headerButtonClasses()} />

          <HelpSwitch className={`${headerButtonClasses()} aria-pressed:border-accent aria-pressed:text-accent`} />

          <HeaderButton
            onClick={openShortcutsHelp}
            iconOnly
            className="hidden [@media(min-width:1360px)]:inline-flex"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            data-help="shortcuts"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
              <rect x="1" y="4" width="14" height="8.5" rx="1.5" />
              <path d="M4 7h.01M6.7 7h.01M9.3 7h.01M12 7h.01M5 9.8h6" />
            </svg>
          </HeaderButton>

          <HeaderButton
            onClick={() => setShowSettings(true)}
            iconOnly
            className="hidden desktop:inline-flex"
            title="Settings"
            aria-label="Open settings"
            data-help="settings"
          >
            <SettingsIcon />
          </HeaderButton>

          <PutOnSaberButton className="h-7 px-3 text-ui-sm" />

          <EditorLevelSwitch />
        </div>
      </header>

      {/* The menu keeps the left edge; the blade, what it is made of, and the open page share the rest. */}
      <div className="flex min-h-0 flex-1">
      <Sidebar className="w-[208px]" />
      <div className="flex min-w-0 flex-1 flex-col">
      <section
        className="shrink-0 bg-bg-primary flex overflow-hidden"
        style={{
          // Never so tall that the page below is out of reach.
          height: `min(${bladeHeight + below}px, calc(100vh - 300px))`,
        }}
        role="region"
        aria-label="Your blade"
      >
        <CornerBrackets className="flex-1 min-w-0" size={16} thickness={1} pulse={true}>
          <div className="h-full relative">
            {!engineReady ? (
              <CanvasSkeleton className="h-full" />
            ) : (
              <CanvasLayout
                engineRef={engineRef}
                pixels={pixels}
                pixelCount={ledCount}
                onToggleBlade={toggleWithAudio}
                onTriggerEffect={triggerEffectWithAudio}
                onReleaseEffect={releaseEffectWithAudio}
                viewControls={viewControls}
                bladeView={bladeView3D ? (
                  <BladeScene3D
                    engineRef={engineRef}
                    className="h-full"
                    // Phase 2C — engine.triggerEffect is fired inside SceneDriver
                    // with a precise blade-position. These callbacks only play
                    // the audio side-effect + emit an effect-log entry, so we
                    // call the bare audio helper instead of triggerEffectWithAudio
                    // (which would double-trigger the engine effect).
                    onBladeClick={(_ledIndex, _position) => {
                      audio.playEffect('clash');
                      useBladeStore.getState().addEffectLog(
                        `${new Date().toLocaleTimeString()}: CLASH`,
                      );
                    }}
                    onBladeHold={(_ledIndex, _position) => {
                      audio.playEffect('lockup');
                      window.addEventListener('pointerup', () => audio.releaseEffect('lockup'), { once: true });
                      useBladeStore.getState().addEffectLog(
                        `${new Date().toLocaleTimeString()}: LOCKUP`,
                      );
                    }}
                  />
                ) : undefined}
              />
            )}
            {/* Pixel debug overlay — CanvasLayout (2D) is the only mode now,
                so this can always be on while the engine is ready. */}
            {engineReady && (
              <PixelDebugOverlay
                getPixelRgb={(index) => {
                  const engine = engineRef.current;
                  if (engine) {
                    const buf = engine.getPixels();
                    const base = index * 3;
                    if (base + 2 < buf.length) {
                      return { r: buf[base], g: buf[base + 1], b: buf[base + 2] };
                    }
                  }
                  return { r: 0, g: 0, b: 0 };
                }}
                vertical={false}
                className="absolute inset-0 z-20"
              />
            )}
          </div>
        </CornerBrackets>

        {/* `invert`: the rail is to the right of the handle, so dragging right makes it smaller. */}
        {showGraphs && (
        <>
        <ResizeHandle
          orientation="horizontal"
          value={analysisRailWidth}
          min={REGION_LIMITS.analysisRailWidth.min}
          max={REGION_LIMITS.analysisRailWidth.max}
          defaultValue={REGION_LIMITS.analysisRailWidth.default}
          onChange={setAnalysisRailWidth}
          invert
          ariaLabel="Resize analysis rail"
        />

        {/* The states of the blade, and graphs of its light. */}
        <RightRail
          pixels={pixels}
          pixelCount={ledCount}
          onExpand={setExpandedLayerId}
          expandedLayerId={expandedLayerId}
          engineRef={engineRef}
          toggleBlade={toggleWithAudio}
          triggerEffect={triggerEffectWithAudio}
          releaseEffect={releaseEffectWithAudio}
          className="h-full"
          style={{ width: analysisRailWidth }}
        />
        </>
        )}
      </section>

      {/* OV11 — section 2 ↔ panel-area vertical resize handle.
          Dragging down grows the blade preview; dragging up gives
          the panel area more room. Replaces the previous section-2
          `border-b` (the handle carries the seam). */}
      <ResizeHandle
        orientation="vertical"
        value={bladeHeight}
        min={REGION_LIMITS.section2Height.min}
        max={REGION_LIMITS.section2Height.max}
        defaultValue={REGION_LIMITS.section2Height.default}
        onChange={setSection2Height}
        ariaLabel="Resize blade preview height"
      />

      {/* Graphs as wide as the blade; nothing here until someone turns one on. */}
      <div
        className="shrink-0 overflow-y-auto max-h-[200px] border-b border-border-subtle bg-bg-primary"
        role="region"
        aria-label="Graphs below the blade"
      >
        <VisualizationStack
          pixelData={pixels}
          pixelCount={ledCount}
        />
      </div>

      <BladeBar />
      <PageBar />

      <div id="main-content" className="flex min-h-0 flex-1 overflow-hidden bg-bg-deep">
        <MainContent bars={false} triggerEffect={triggerEffectWithAudio} releaseEffect={releaseEffectWithAudio} />
      </div>
      </div>
      </div>

      {/* ════════════════════════════════════════════════════
       * 5. EFFECT COMPARISON STRIPS — collapsible
       * ════════════════════════════════════════════════════ */}
      {showEffectComparison && (
        <section
          className="shrink-0 border-t border-border-subtle"
          role="region"
          aria-label="Effect comparison"
        >
          <EffectComparisonPanel />
        </section>
      )}

      <footer className="flex h-11 shrink-0 items-center border-t border-border-subtle bg-bg-secondary">
        <DeliveryRail />
        <EditorStatus />
      </footer>

      {/* ════════════════════════════════════════════════════
       * 6. HUD DATA TICKER — ambient bottom chrome
       *
       * Relocated 2026-04-20 from the old top position to the very
       * bottom of the app, swapping places with the StatusBar. Runs
       * at half its previous speed (60s vs 30s) since the user spends
       * most time looking at the blade + panels, not the footer —
       * slower drift reads as "environmental" rather than "breaking
       * news." Pure decorative chrome; no interactive content.
       * ════════════════════════════════════════════════════ */}
      {showTicker && (
        <div
          className="shrink-0 border-t border-border-subtle bg-bg-deep/60 overflow-hidden"
          style={{ height: 18 }}
          aria-hidden="true"
        >
          <DataTicker
            data={tickerMessages}
            speed={60}
            className="h-full flex items-center pointer-events-none"
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════
       * FULLSCREEN PREVIEW — portal-style fixed overlay
       * ════════════════════════════════════════════════════ */}
      <FullscreenPreview engineRef={engineRef} onTriggerEffect={triggerEffectWithAudio} />
      <HiltMode engineRef={engineRef} toggle={toggleWithAudio} trigger={triggerEffectWithAudio} release={releaseEffectWithAudio} audio={{ muted: !sound.on, toggleMute: sound.press }} />

      {/* ════════════════════════════════════════════════════
       * SETTINGS MODAL
       * ════════════════════════════════════════════════════ */}
      {settingsOpened && <SettingsModal isOpen={showSettings} onClose={() => setShowSettings(false)} />}
      <KeyboardShortcutsModal
        isOpen={showShortcutsHelp}
        onClose={() => setShowShortcutsHelp(false)}
      />
      {sharing && <ShareDialog onClose={() => setSharing(false)} />}
      {savingPreset && <SaveDialog onClose={() => setSavingPreset(false)} />}
      {wizardOpened && <SaberWizard open={showWizard} onClose={() => setShowWizard(false)} />}

      {/* ════════════════════════════════════════════════════
       * ⌘K COMMAND PALETTE — portal-rendered, opens globally
       * ════════════════════════════════════════════════════ */}
      <CommandPalette />

      {/* AnalysisExpandOverlay removed (2026-04-21 density pass) —
          expanded layers now render inline beneath the pixel strip
          via CanvasLayout's ExpandedAnalysisSlot, sized to the blade
          render extent instead of a full-screen portal. */}
    </div>
  );
}
