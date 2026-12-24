'use client';
import { useCallback, useRef, useState } from 'react';
import type { BladeEngine } from '@kyberstation/engine';
import { useUIStore, REGION_LIMITS } from '@/stores/uiStore';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { inchesAside, inchPx } from '@/lib/blade/saberLayout';
import { liveAmps } from '@/lib/livePower';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { liveSwing } from '@/lib/liveSwing';
import { useBladeStore } from '@/stores/bladeStore';
import { useVisualizationStore, type RgbLumaChannelKey } from '@/stores/visualizationStore';
import { useAnimationFrame } from '@/hooks/useAnimationFrame';
import { ResizeHandle } from '@/components/shared/ResizeHandle';
import { PlayAllButton } from '@/components/shared/PlayAllButton';
import { StageNotice } from '@/components/shared/StageNotice';
import { PauseButton } from '@/components/layout/PauseButton';
import { PinnedEffectChips, EffectsPinDropdown } from '@/components/editor/EffectsPinDropdown';
import { SavePresetButton } from '@/components/editor/SavePresetButton';
import { toggleOrTriggerEffect } from '@/lib/effectToggle';
import { PreviewErrorNotice } from './PreviewErrorNotice';
import { VariantCycler } from './VariantCycler';
import { TimeScaleControl } from './TimeScaleControl';
import { BladeCanvas } from './BladeCanvas';
import { PixelStripPanel } from './PixelStripPanel';
import { StateGrid } from './StateGrid';
import { LayerCanvas, computeLayerReadout } from './VisualizationStack';
import { getLayerById, type VisualizationLayerId } from '@/lib/visualizationTypes';

interface CanvasLayoutProps {
  engineRef: React.MutableRefObject<BladeEngine | null>;
  /** Stable engine pixel buffer (re-used across frames — mutated in
   *  place). Passed through to the ExpandedAnalysisSlot so its
   *  LayerCanvas reads the same buffer the blade/pixel-strip above use. */
  pixels?: Uint8Array | null;
  /** Current LED count — matches `pixels.length / 3`. */
  pixelCount?: number;
  /**
   * Phase 1.5d: action-bar handlers owned by WorkbenchLayout (they
   * wrap the engine-level toggle/trigger with audio playback). We
   * receive them as props and render the action bar inside the
   * BLADE PREVIEW panel's toolbar row so the user's primary blade
   * controls live in the same visual region as the blade they drive.
   */
  onToggleBlade?: () => void;
  onTriggerEffect?: (type: string) => void;
  onReleaseEffect?: (type: string) => void;
  /**
   * Phase 1.5r: view-controls JSX (Single / All States / 2D / 3D /
   * Fullscreen) rendered inside the BLADE PREVIEW PanelHeader instead
   * of floating over the canvas. WorkbenchLayout owns the state these
   * buttons drive + defines the node; CanvasLayout just renders it.
   */
  viewControls?: React.ReactNode;
  /** Replaces the 2D blade, for the 3D view. The controls stay the same. */
  bladeView?: React.ReactNode;
}

/**
 * CanvasLayout — vertically stacked full-width visualization panels.
 *
 * Renders:
 *   1. Blade canvas — horizontal, full width (hilt left, tip right)
 *   2. Pixel strip — horizontal, full width (aligned to blade render extent)
 *   3. Expanded analysis layer — whichever line-graph layer the user
 *      selected via AnalysisRail's ↗ button (default: rgb-luma). Sized
 *      to the same blade-render-width as the pixel strip so the
 *      waveform maps 1:1 to the LEDs above.
 */
export function CanvasLayout({
  engineRef,
  pixels = null,
  pixelCount = 0,
  onToggleBlade,
  onTriggerEffect,
  onReleaseEffect,
  viewControls,
  bladeView,
}: CanvasLayoutProps) {
  const showBladePanel = useUIStore((s) => s.showBladePanel);
  const showPixelPanel = useUIStore((s) => s.showPixelPanel);
  const showHilt = useUIStore((s) => s.showHilt);
  const showGrid = useUIStore((s) => s.showGrid);
  const { startFrac: bladeStartFrac, blades } = useSaberPicture();
  // Side blades need this much height, as a share of the panel's width. The LED strip gives way.
  const aside = 2 * inchesAside(blades) * inchPx(1, bladeStartFrac);
  const setBladeStartFrac = useUIStore((s) => s.setBladeStartFrac);
  const toggleBladePanel = useUIStore((s) => s.toggleBladePanel);
  const togglePixelPanel = useUIStore((s) => s.togglePixelPanel);
  const toggleShowHilt = useUIStore((s) => s.toggleShowHilt);
  const toggleShowGrid = useUIStore((s) => s.toggleShowGrid);
  const isOn = useBladeStore((s) => s.isOn);

  // Phase 1.5d: handlers plumbed from WorkbenchLayout. When any of the
  // three are omitted, BladeActionBar is not rendered (keeps the standalone
  // `/m` route from hosting a half-wired action bar).
  const canMountActionBar =
    onToggleBlade !== undefined &&
    onTriggerEffect !== undefined &&
    onReleaseEffect !== undefined;

  // Phase 1.5f: draggable Point-A divider — spans the entire BLADE
  // PREVIEW panel vertically (toolbar + blade canvas + pixel strip +
  // analysis rail). Dragging horizontally updates
  // uiStore.bladeStartFrac, which every rail reads so they all
  // re-anchor to the new Point A.
  const handleDividerPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const panel = (e.currentTarget.parentElement as HTMLElement | null);
    if (!panel) return;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const rect = panel.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      const frac = Math.round(((ev.clientX - rect.left) / rect.width) * 1000);
      // clampRegion in uiStore enforces REGION_LIMITS.bladeStartFrac bounds.
      setBladeStartFrac(frac);
    };
    const onUp = (ev: PointerEvent) => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      try { target.releasePointerCapture(ev.pointerId); } catch { /* noop */ }
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
  }, [setBladeStartFrac]);

  const handleDividerKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 20 : 5;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      // Read latest value from store each press — closure-captured
      // `bladeStartFrac` goes stale under rapid key repeat.
      setBladeStartFrac(useUIStore.getState().bladeStartFrac - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setBladeStartFrac(useUIStore.getState().bladeStartFrac + step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setBladeStartFrac(REGION_LIMITS.bladeStartFrac.default);
    }
  }, [setBladeStartFrac]);

  const handleDividerDoubleClick = useCallback(() => {
    setBladeStartFrac(REGION_LIMITS.bladeStartFrac.default);
  }, [setBladeStartFrac]);
  const pixelStripHeight = useUIStore((s) => s.pixelStripHeight);
  const setPixelStripHeight = useUIStore((s) => s.setPixelStripHeight);
  const expandedLayerId = useUIStore((s) => s.expandedAnalysisLayerId);
  const isPausedForStats = useUIStore((s) => s.isPaused);
  const showStateGrid = useUIStore((s) => s.showStateGrid);

  const containerRef = useRef<HTMLDivElement>(null);

  const visiblePanels = [showBladePanel, showPixelPanel].filter(Boolean).length;

  return (
    <div ref={containerRef} className="relative flex flex-col h-full w-full gap-0 overflow-hidden border-x border-border-subtle">
      {/* ── Blade Panel — full width, horizontal ── */}
      {showBladePanel && (
        <div className={`flex flex-col overflow-hidden relative shrink-0 ${showStateGrid ? '' : 'grow'}`}>
          {/*
            Phase 1.5l: row order swapped. Action bar (IGNITE + effects)
            is now the TOP row — it's the highest-frequency interaction
            so it belongs at the top edge of the panel where the cursor
            naturally lands. The title/toggles row sits BELOW the action
            bar, still above the blade canvas.
          */}
          {canMountActionBar && (
            <div
              className="relative z-30 shrink-0 flex items-center gap-1.5 px-2 min-h-8 border-b border-border-subtle bg-bg-secondary flex-wrap"
              role="toolbar"
              aria-label="Blade actions and effects"
            >
              <button
                onClick={onToggleBlade}
                className={`px-3 py-1 rounded text-ui-xs font-bold uppercase tracking-wider transition-all border ${
                  isOn
                    ? 'bg-red-900/30 border-red-700/50 text-red-400 hover:bg-red-900/50 ignite-btn-on'
                    : 'bg-accent-dim border-accent-border text-accent hover:bg-accent/20 ignite-btn-off'
                }`}
                title={isOn ? 'Turn the blade off. Key: Space' : 'Turn the blade on. Key: Space'}
              >
                {isOn ? 'Retract' : 'Ignite'}
              </button>
              <PauseButton speed={false} />
              <PlayAllButton
                engineRef={engineRef}
                toggle={onToggleBlade!}
                trigger={onTriggerEffect!}
                release={onReleaseEffect!}
                className="touch-target rounded border border-border-light bg-bg-surface px-2 py-1 text-ui-xs font-medium text-text-primary transition-colors hover:border-accent-border data-[on=true]:border-accent-border data-[on=true]:text-accent"
              />
              <VariantCycler engineRef={engineRef} />
              <TimeScaleControl engineRef={engineRef} />
              <span className="w-px h-5 bg-border-subtle mx-1" aria-hidden="true" />
              <PinnedEffectChips
                onToggle={toggleOrTriggerEffect}
                triggerHandler={onTriggerEffect!}
                releaseHandler={onReleaseEffect!}
              />
              <EffectsPinDropdown />
              <span className="w-px h-5 bg-border-subtle mx-1" aria-hidden="true" />
              <SavePresetButton />
            </div>
          )}
          <PanelHeader
            title="Blade"
            onToggle={toggleBladePanel}
          >
            <button
              onClick={toggleShowHilt}
              className={`text-ui-xs px-1.5 py-0.5 rounded transition-colors ${
                showHilt
                  ? 'text-accent bg-accent/10'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              aria-label={showHilt ? 'Hide hilt' : 'Show hilt'}
              data-help="show-hilt"
              title={showHilt ? 'Hide the hilt' : 'Show the hilt'}
            >
              Hilt
            </button>
            <button
              onClick={toggleShowGrid}
              className={`text-ui-xs px-1.5 py-0.5 rounded transition-colors ${
                showGrid
                  ? 'text-accent bg-accent/10'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              aria-label={showGrid ? 'Hide the ruler' : 'Show the ruler'}
              data-help="show-ruler"
              title={showGrid ? 'Hide the ruler' : 'Show a ruler in inches behind the blade'}
            >
              Ruler
            </button>
            {viewControls && (
              <>
                <span className="w-px h-4 bg-border-subtle mx-0.5" aria-hidden="true" />
                {viewControls}
              </>
            )}
          </PanelHeader>
          <PreviewErrorNotice />
          {/* The blade keeps at least this height; in a small window the graphs below give way. */}
          <div className="flex grow flex-col [container-type:inline-size]">
            <div data-help="blade" className={`relative h-0 grow overflow-hidden ${showStateGrid ? 'min-h-[72px]' : 'min-h-24'}`}
              style={aside > 0 && !showStateGrid && !bladeView ? { minHeight: `calc(${(aside * 100).toFixed(2)}cqw + 28px)` } : undefined}>
              {bladeView ?? <BladeCanvas engineRef={engineRef} />}
              <StageNotice />
            </div>
          </div>
        </div>
      )}

      {/* W2 resize handle between blade preview ↔ pixel strip. Only
          rendered when both panels are visible so the handle always
          has something to pivot between. */}
      {showBladePanel && showPixelPanel && (
        <ResizeHandle
          orientation="vertical"
          value={pixelStripHeight}
          min={REGION_LIMITS.pixelStripHeight.min}
          max={REGION_LIMITS.pixelStripHeight.max}
          defaultValue={REGION_LIMITS.pixelStripHeight.default}
          onChange={setPixelStripHeight}
          invert
          ariaLabel="Height of the LED strip"
        />
      )}

      {/*
        With "All states" on, nine small blades take the place of the LED
        strip and the graphs. The big blade stays, but gives them the room.
      */}
      {showStateGrid ? (
        <div className="flex-1 min-h-0" data-help="states">
          <StateGrid engineRef={engineRef} />
        </div>
      ) : (
        <>
          {/* ── Pixel Strip Panel — horizontal, full width (user-draggable) ──
              Phase 1.5j: wrapped PixelStripPanel with a small header row
              mirroring the BLADE PREVIEW panel's header — title + live
              stats (total amperage + avg luma). */}
          {showPixelPanel && (
            <div
              className={`flex flex-col overflow-hidden relative ${aside > 0 ? 'min-h-16 shrink' : 'min-h-0 shrink-0'}`}
              style={{ height: pixelStripHeight }}
            >
              <PixelStripHeader pixels={pixels} isPaused={isPausedForStats} togglePixelPanel={togglePixelPanel} />
              <div className="flex-1 min-h-0 overflow-hidden">
                <PixelStripPanel engineRef={engineRef} />
              </div>
            </div>
          )}

          {/* W2 resize handle between pixel strip ↔ expanded slot. Only
              rendered when a layer is expanded (slot is mounted). */}
          {showPixelPanel && expandedLayerId && (
            <ExpandedSlotResizeHandle />
          )}

          {/* ── Expanded Analysis Slot ──
              Populated by AnalysisRail's ↗ affordance; closed at first. */}
          <ExpandedAnalysisSlot pixels={pixels} pixelCount={pixelCount} />
        </>
      )}

      {/*
        Phase 1.5f: draggable Point-A divider. Absolute-positioned
        so it spans the entire BLADE PREVIEW panel vertically (blade
        canvas, strip, analysis slot); the rows of buttons cover it. The
        divider's X is `bladeStartFrac / 10`% of the panel width —
        identical formula to the one every rail's
        computeBladeRenderMetrics call uses, so they all anchor
        to this same X.

        Drag to reposition; arrow keys step by 5 (shift+arrow 20);
        Home / double-click reset to REGION_LIMITS default.
      */}
      {/* A staff fills the width and 3D places the saber itself, so there is nothing to move.
          The line shows while the mouse is on it. */}
      {!bladeView && bladeStartFrac <= REGION_LIMITS.bladeStartFrac.max && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Where the blade starts"
          title="Drag to move the start of the blade. Double-click to put it back."
          aria-valuemin={REGION_LIMITS.bladeStartFrac.min}
          aria-valuemax={REGION_LIMITS.bladeStartFrac.max}
          aria-valuenow={bladeStartFrac}
          tabIndex={0}
          onPointerDown={handleDividerPointerDown}
          onKeyDown={handleDividerKeyDown}
          onDoubleClick={handleDividerDoubleClick}
          className="absolute top-0 bottom-0 w-2 z-20 cursor-col-resize opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 active:opacity-100"
          style={{
            left: `calc(${bladeStartFrac / 10}% - 4px)`,
            background: 'linear-gradient(to right, transparent 3px, rgb(var(--accent) / 0.7) 3px, rgb(var(--accent) / 0.7) 5px, transparent 5px)',
            touchAction: 'none',
          }}
        />
      )}

      {/* Show hidden panels indicator when panels are hidden */}
      {visiblePanels < 2 && (
        <div className="absolute bottom-2 right-2 flex gap-1 z-10">
          {!showBladePanel && (
            <button onClick={toggleBladePanel} className="text-ui-xs bg-bg-deep/80 border border-border-subtle rounded px-1.5 py-0.5 text-text-muted hover:text-accent transition-colors">
              + Blade
            </button>
          )}
          {!showPixelPanel && (
            <button onClick={togglePixelPanel} className="text-ui-xs bg-bg-deep/80 border border-border-subtle rounded px-1.5 py-0.5 text-text-muted hover:text-accent transition-colors">
              + LEDs
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───

/** The header of the LED strip, with what all blades draw right now and how bright they are. */
function PixelStripHeader({
  pixels,
  isPaused,
  togglePixelPanel,
}: {
  pixels: Uint8Array | null;
  isPaused: boolean;
  togglePixelPanel: () => void;
}) {
  const brightness = useUIStore((s) => s.brightness);
  const [readout, setReadout] = useState<string>('');

  useAnimationFrame(
    () => {
      if (!pixels?.length) {
        setReadout('');
        return;
      }
      let light = 0;
      for (let i = 0; i < pixels.length; i += 3) light += 0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!;
      const next = `${(liveAmps() ?? 0).toFixed(2)} A · ${Math.round((light / (pixels.length / 3) / 255) * brightness)}%`;
      setReadout((prev) => (prev === next ? prev : next));
    },
    { enabled: !isPaused, maxFps: 10 },
  );

  return (
    <div className="flex items-center justify-between px-2 h-8 bg-bg-secondary/80 border-b border-border-subtle shrink-0 gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-ui-xs text-text-muted uppercase tracking-wider font-medium select-none shrink-0">
          LEDs
        </span>
        {readout && (
          <span className="text-ui-xs font-mono tabular-nums text-[rgba(255,170,0,0.75)] truncate" title="Power all LEDs of your saber draw right now, and how bright they are on average. Both are estimates.">
            {readout}
          </span>
        )}
      </div>
      <button
        onClick={togglePixelPanel}
        className="text-ui-xs text-text-muted hover:text-text-primary transition-colors px-1 shrink-0"
        aria-label="Hide the LEDs"
        data-help="hide-part"
        title="Hide the LEDs"
      >
        ✕
      </button>
    </div>
  );
}

function PanelHeader({
  title,
  onToggle,
  children,
}: {
  title: string;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  // Phase 1.5e: title + accessory buttons sit on the LEFT (right after
  // the title) instead of far-right. This clears the panel's top-right
  // corner for the absolute-positioned State/2D-3D/Fullscreen overlay
  // in WorkbenchLayout (moved DOWN to top-11 in 1.5e so it no longer
  // competes with this row for horizontal space).
  //
  // The buttons wrap onto a second line when the panel is narrow. They used to
  // scroll sideways without a scrollbar, which hid HW at 1280 px.
  return (
    <div className="relative z-30 flex items-center justify-between px-2 py-0.5 min-h-8 bg-bg-secondary border-b border-border-subtle shrink-0 gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        <span className="text-ui-xs text-text-muted uppercase tracking-wider font-medium select-none shrink-0">
          {title}
        </span>
        <div className="flex flex-wrap items-center gap-1 whitespace-nowrap [&_button]:min-h-6 [&_button]:min-w-6">
          {children}
        </div>
      </div>
      <button
        onClick={onToggle}
        className="text-ui-xs text-text-muted hover:text-text-primary transition-colors px-1 shrink-0"
        aria-label={`Hide ${title} panel`}
        data-help="hide-part"
        title={`Hide ${title}`}
      >
        ✕
      </button>
    </div>
  );
}

/**
 * ExpandedAnalysisSlot — renders the currently-expanded line-graph
 * layer at blade-render-width, directly beneath the pixel strip.
 *
 * Replaces the former `RGBGraphPanel` slot (which only rendered RGB).
 * The `LayerCanvas` inside paints to its container extent; alignment
 * with the pixel strip above happens because both panels receive the
 * same container width and the underlying `computeBladeRenderMetrics`
 * is pure — there's nothing to thread.
 *
 * Close button (×) in the header clears `expandedAnalysisLayerId`,
 * collapsing the slot and handing the vertical space back to the
 * blade preview.
 */
/** Splitter handle between PIXEL STRIP and the EXPANDED ANALYSIS SLOT.
 *
 *  Behaves as a true splitter: dragging the handle grows one neighbor
 *  by exactly the same number of pixels the other shrinks. The
 *  `flex-1` BLADE PREVIEW above is untouched, so the pixel strip
 *  doesn't translate vertically when the user drags the seam.
 *
 *  Coordinates both `pixelStripHeight` and `expandedSlotHeight`
 *  inversely with a single linked clamp range so neither store can
 *  overshoot its limits while the other keeps moving (which would
 *  desync the seam from the pointer).
 */
function ExpandedSlotResizeHandle() {
  const pixelStripHeight = useUIStore((s) => s.pixelStripHeight);
  const setPixelStripHeight = useUIStore((s) => s.setPixelStripHeight);
  const expandedSlotHeight = useUIStore((s) => s.expandedSlotHeight);
  const setExpandedSlotHeight = useUIStore((s) => s.setExpandedSlotHeight);

  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startStrip: number;
    startSlot: number;
  } | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startStrip: pixelStripHeight,
        startSlot: expandedSlotHeight,
      };
    },
    [pixelStripHeight, expandedSlotHeight],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const s = dragRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      const STRIP = REGION_LIMITS.pixelStripHeight;
      const SLOT = REGION_LIMITS.expandedSlotHeight;
      // Linked clamp: drag-down (positive delta) is bounded by whichever
      // side hits its limit first. Same for drag-up.
      const maxDown = Math.min(STRIP.max - s.startStrip, s.startSlot - SLOT.min);
      const maxUp = Math.min(s.startStrip - STRIP.min, SLOT.max - s.startSlot);
      const raw = e.clientY - s.startY;
      const delta = Math.max(-maxUp, Math.min(maxDown, raw));
      setPixelStripHeight(s.startStrip + delta);
      setExpandedSlotHeight(s.startSlot - delta);
    },
    [setPixelStripHeight, setExpandedSlotHeight],
  );

  const endDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragRef.current;
    if (s && s.pointerId === e.pointerId) {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }, []);

  const onDoubleClick = useCallback(() => {
    setPixelStripHeight(REGION_LIMITS.pixelStripHeight.default);
    setExpandedSlotHeight(REGION_LIMITS.expandedSlotHeight.default);
  }, [setPixelStripHeight, setExpandedSlotHeight]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 24 : 8;
      const STRIP = REGION_LIMITS.pixelStripHeight;
      const SLOT = REGION_LIMITS.expandedSlotHeight;
      const apply = (rawDelta: number) => {
        const maxDown = Math.min(STRIP.max - pixelStripHeight, expandedSlotHeight - SLOT.min);
        const maxUp = Math.min(pixelStripHeight - STRIP.min, SLOT.max - expandedSlotHeight);
        const delta = Math.max(-maxUp, Math.min(maxDown, rawDelta));
        setPixelStripHeight(pixelStripHeight + delta);
        setExpandedSlotHeight(expandedSlotHeight - delta);
      };
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        apply(step);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        apply(-step);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        setPixelStripHeight(REGION_LIMITS.pixelStripHeight.default);
        setExpandedSlotHeight(REGION_LIMITS.expandedSlotHeight.default);
      }
    },
    [pixelStripHeight, expandedSlotHeight, setPixelStripHeight, setExpandedSlotHeight],
  );

  return (
    <div className="relative shrink-0" style={{ width: '100%', height: 0 }}>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize expanded analysis view"
        aria-valuemin={REGION_LIMITS.expandedSlotHeight.min}
        aria-valuemax={REGION_LIMITS.expandedSlotHeight.max}
        aria-valuenow={Math.round(expandedSlotHeight)}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        className="absolute -top-1 -bottom-1 left-0 right-0 bg-transparent hover:bg-accent/40 focus-visible:bg-accent/70 active:bg-accent/70 transition-colors z-10 cursor-row-resize"
        style={{ outline: 'none', touchAction: 'none' }}
      />
    </div>
  );
}

function ExpandedAnalysisSlot({
  pixels,
  pixelCount,
}: {
  pixels: Uint8Array | null;
  pixelCount: number;
}) {
  const expandedId = useUIStore((s) => s.expandedAnalysisLayerId);
  const setExpandedId = useUIStore((s) => s.setExpandedAnalysisLayerId);
  const expandedSlotHeight = useUIStore((s) => s.expandedSlotHeight);
  const isPaused = useUIStore((s) => s.isPaused);
  const reducedMotion = useAccessibilityStore((s) => s.reducedMotion);

  if (!expandedId) return null;

  const layer = getLayerById(expandedId);
  // A pixel-shaped or scalar layer should never wind up here (the rail
  // only exposes line-graphs), but defend against persisted stale ids.
  if (!layer || layer.shape !== 'line-graph') return null;

  return (
    <div
      className="flex flex-col min-h-0 overflow-hidden relative shrink-0"
      style={{ height: expandedSlotHeight }}
      aria-label={`${layer.label} expanded view`}
    >
      <div className="flex items-center justify-between px-2 h-8 bg-bg-secondary/80 border-b border-border-subtle shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: layer.color }}
          />
          <span className="text-ui-xs font-mono uppercase tracking-[0.08em] text-text-muted shrink-0">
            {layer.label}
          </span>
          {/* RGB+L channel chips relocated from the AnalysisRail row
              (W1 2026-04-22). The slot header is where the composite
              is actually inspected at scale, so toggles live here. */}
          {expandedId === 'rgb-luma' && <RgbLumaSlotChips />}
          <SlotHeaderReadout
            layerId={expandedId}
            pixels={pixels}
            pixelCount={pixelCount}
            isPaused={isPaused}
          />
        </div>
        <button
          type="button"
          onClick={() => setExpandedId(null)}
          className="text-ui-xs text-text-muted hover:text-text-primary transition-colors px-1 shrink-0"
          aria-label={`Close graph: ${layer.label}`}
          title="Close this graph"
        >
          ✕
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <LayerCanvas
          layerId={expandedId}
          pixels={pixels}
          pixelCount={pixelCount}
          isPaused={isPaused}
          reducedMotion={reducedMotion}
        />
      </div>
    </div>
  );
}

/** Per-channel chips for the rgb-luma slot header. Moved from the
 *  AnalysisRail row (W1). */
function RgbLumaSlotChips() {
  const channels = useVisualizationStore((s) => s.rgbLumaChannels);
  const toggle = useVisualizationStore((s) => s.toggleRgbLumaChannel);

  const chips: Array<{ key: RgbLumaChannelKey; label: string; name: string; color: string }> = [
    { key: 'r', label: 'R', name: 'Red', color: '#ff4444' },
    { key: 'g', label: 'G', name: 'Green', color: '#44ff88' },
    { key: 'b', label: 'B', name: 'Blue', color: '#4488ff' },
    { key: 'l', label: 'L', name: 'Brightness', color: '#e8e8e8' },
  ];

  return (
    <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Lines in this graph">
      {chips.map((c) => {
        const enabled = channels[c.key];
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => toggle(c.key)}
            aria-label={c.name}
            aria-pressed={enabled}
            title={`${enabled ? 'Hide' : 'Show'} the line for ${c.name.toLowerCase()}`}
            className="w-4 h-4 rounded-[2px] border text-ui-xs font-mono leading-none inline-flex items-center justify-center transition-colors"
            style={{
              borderColor: enabled ? c.color : 'rgba(255,255,255,0.18)',
              color: enabled ? c.color : 'rgba(255,255,255,0.35)',
              backgroundColor: enabled ? `${c.color}1a` : 'transparent',
            }}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

/** Inline numeric readout for the slot header. Mirrors the rail row
 *  readout but refreshed slightly faster since the slot is the
 *  primary forensic surface. */
function SlotHeaderReadout({
  layerId,
  pixels,
  pixelCount,
  isPaused,
}: {
  layerId: VisualizationLayerId;
  pixels: Uint8Array | null;
  pixelCount: number;
  isPaused: boolean;
}) {
  const brightness = useUIStore((s) => s.brightness);
  const bladeState = useBladeStore((s) => s.bladeState);
  const rgbLumaChannels = useVisualizationStore((s) => s.rgbLumaChannels);

  const [readout, setReadout] = useState<string | null>(null);

  useAnimationFrame(
    () => {
      const next = computeLayerReadout(layerId, pixels, pixelCount, {
        brightness,
        swingSpeed: liveSwing(),
        bladeState: bladeState as string,
        rgbLumaChannels,
      });
      setReadout((prev) => (prev === next ? prev : next));
    },
    { enabled: !isPaused, maxFps: 10 },
  );

  if (!readout) return null;
  return (
    <span className="text-ui-xs font-mono tabular-nums text-text-muted truncate min-w-0">
      {readout}
    </span>
  );
}
