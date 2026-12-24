'use client';

// The bar under the desktop editor: the design, the saber it is for and the
// graphics quality. Problems show up here only while there are any. Hovering
// the quality buttons shows how fast the preview runs.

import { useEffect, useRef, useState } from 'react';
import {
  useAccessibilityStore,
  type GraphicsQuality,
} from '@/stores/accessibilityStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import { DesignStatus, StatusNote } from '@/components/layout/StatusBar';
import { LATEST_VERSION } from '@/lib/version';

// ─── Exported perf helpers (preserved for tests) ────────────────────────────

export function classifyFps(fps: number): 'ok' | 'warn' | 'error' {
  if (fps >= 50) return 'ok';
  if (fps >= 30) return 'warn';
  return 'error';
}

export function describePerfHints(input: {
  fps: number;
  canvasCount: number;
  hotCanvasArea: number;
  quality: GraphicsQuality;
}): string[] {
  const reasons: string[] = [];
  if (input.fps < 30) reasons.push('Below 30 pictures a second. Close some views or pick a lower graphics quality.');
  if (input.canvasCount > 20) reasons.push(`${input.canvasCount} views are being drawn. Close the ones you aren't using.`);
  if (input.hotCanvasArea > 2_000_000) reasons.push('The blade is drawn very large. Make the preview smaller or close the big graph.');
  if (input.quality === 'high' && input.fps < 45) reasons.push('Graphics are on High. Medium or Low is easier on this computer.');
  if (reasons.length === 0) reasons.push('Running smoothly.');
  return reasons.slice(0, 3);
}

/**
 * Clickable chassis chip. Reads the active saber profile's
 * `hardwareProfileId` and renders a button styled to match the
 * surrounding Segment chips. Click opens the global ChassisPicker.
 *
 * Visual states:
 *   - Profile + hardwareProfileId set → `VENDOR · MODEL`, normal color
 *   - Profile + hardwareProfileId unset → `NOT SET` in `--status-warn` amber
 *   - No active profile → `NONE` in muted color
 */
function ChassisSegment() {
  const activeProfile = useSaberProfileStore((s) => s.getActiveProfile());
  const openPicker = useChassisPickerStore((s) => s.open);

  const hardwareProfileId = activeProfile?.hardwareProfileId;
  const customPasteConfig = activeProfile?.customPasteConfig;
  const hwProfile = hardwareProfileId ? hardwareProfileById(hardwareProfileId) : undefined;

  let label: string;
  let valueColor: string | undefined;
  let title: string;

  if (!activeProfile) {
    label = 'None yet';
    valueColor = undefined;
    title = 'Click to say which saber you have, so the export fits it';
  } else if (hardwareProfileId === 'custom-paste') {
    const hasPaste = !!customPasteConfig && customPasteConfig.trim().length > 0;
    label = hasPaste ? 'Own config.h' : 'Own config.h, empty';
    valueColor = hasPaste ? undefined : 'rgb(var(--status-warn))';
    title = hasPaste
      ? 'You pasted the config.h of your saber. Click to change it.'
      : 'You chose to use your own config.h but have not pasted it yet. Click to do that.';
  } else if (!hwProfile) {
    label = 'Not set';
    valueColor = 'rgb(var(--status-warn))';
    title = 'Click to say which saber this is, so the export fits it';
  } else {
    label = `${hwProfile.vendor} ${hwProfile.model}`;
    valueColor = undefined;
    title = `Your saber is a ${hwProfile.vendor} ${hwProfile.model}. Click to change it.`;
  }

  return (
    <button
      type="button"
      onClick={() => openPicker('manual')}
      title={title}
      data-statusbar-chassis
      className="inline-flex items-center gap-1.5 text-ui-sm shrink-0 text-text-secondary hover:text-accent transition-colors"
    >
      <span className="text-text-muted">Saber</span>
      <span style={valueColor ? { color: valueColor } : undefined}>{label}</span>
    </button>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────

export function AppPerfStrip() {
  const graphicsQuality = useAccessibilityStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useAccessibilityStore((s) => s.setGraphicsQuality);
  const fps = useFps();
  const slow = useSlowFor(fps, 4000);

  // ── Perf popover metrics ──
  const [hovered, setHovered] = useState(false);
  const [metrics, setMetrics] = useState({
    canvasCount: 0,
    hotCanvasArea: 0,
    frameMs: 16.67,
  });
  useEffect(() => {
    if (!hovered) return;
    const cs = Array.from(document.querySelectorAll('canvas'));
    let hot = 0;
    for (const c of cs) {
      const r = c.getBoundingClientRect();
      const area = Math.round(r.width) * Math.round(r.height);
      if (area > hot) hot = area;
    }
    setMetrics({
      canvasCount: cs.length,
      hotCanvasArea: hot,
      frameMs: fps > 0 ? 1000 / fps : 0,
    });
  }, [hovered, fps]);

  const fpsBucket = classifyFps(fps);
  const fpsColor = fpsBucket === 'ok'
    ? 'rgb(var(--status-ok))'
    : fpsBucket === 'warn'
      ? 'rgb(var(--status-warn))'
      : 'rgb(var(--status-error))';
  const hints = describePerfHints({
    fps,
    canvasCount: metrics.canvasCount,
    hotCanvasArea: metrics.hotCanvasArea,
    quality: graphicsQuality,
  });

  return (
    <div className="shrink-0 relative flex items-center gap-4 px-3 h-8 bg-bg-secondary border-t border-border-subtle whitespace-nowrap">
      <div role="status" aria-label="Design status" className="flex min-w-0 items-center gap-4">
        <DesignStatus />
      </div>
      <span className="flex-1" />
      {slow && <StatusNote tone="warn">The preview is slow. Lower graphics can help</StatusNote>}
      <ChassisSegment />
      <div
        className="flex items-center gap-2 shrink-0"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span className="text-ui-sm text-text-muted">Graphics</span>
        <div role="group" aria-label="Graphics quality" title="Lower is easier on your computer. It only changes this screen, not your saber." className="flex rounded-interactive border border-border-subtle overflow-hidden">
          {(['high', 'medium', 'low'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setGraphicsQuality(q)}
              aria-pressed={graphicsQuality === q}
              className={`px-2 capitalize text-ui-sm transition-colors ${
                graphicsQuality === q ? 'bg-accent-dim text-accent' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>
      <span className="text-ui-sm text-text-muted">v{LATEST_VERSION}</span>

      {/* Hover popover (perf hints) */}
      {hovered && (
        <div
          className="absolute right-3 bottom-full mb-1 z-30 rounded-chrome border border-border-light bg-bg-secondary shadow-lg text-ui-sm p-3 whitespace-normal min-w-[280px] max-w-[360px]"
          role="tooltip"
        >
          <div className="uppercase tracking-[0.14em] text-text-muted mb-1">How the preview runs</div>
          <Row label="Pictures a second" value={String(fps)} color={fpsColor} />
          <Row label="Time for each" value={`${metrics.frameMs.toFixed(1)} ms`} />
          <Row label="Views being drawn" value={String(metrics.canvasCount)} />
          <Row label="Largest picture" value={`${(metrics.hotCanvasArea / 1000).toFixed(0)}k px²`} />
          <Row label="Graphics" value={graphicsQuality} color="rgb(var(--accent))" />
          <div className="mt-2 pt-2 border-t border-border-subtle text-text-muted uppercase tracking-[0.12em]">Tips</div>
          <ul className="mt-1 text-text-secondary space-y-1">
            {hints.map((h, i) => <li key={i}>· {h}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-text-muted">{label}</span>
      <span className="tabular-nums" style={color ? { color } : undefined}>{value}</span>
    </div>
  );
}

// ─── Slow preview ────────────────────────────────────────────────────────────

/** True once the frame rate has stayed under 30 for this long, so a hiccup says nothing. */
function useSlowFor(fps: number, ms: number): boolean {
  const low = fps > 0 && fps < 30;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!low) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [low, ms]);
  return slow;
}

// ─── Local FPS hook ──────────────────────────────────────────────────────────

function useFps(): number {
  const [fps, setFps] = useState(0);
  const frameCountRef = useRef(0);
  const lastFlushRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    function loop(ts: number) {
      if (lastFlushRef.current === 0) lastFlushRef.current = ts;
      frameCountRef.current += 1;
      const elapsed = ts - lastFlushRef.current;
      if (elapsed >= 500) {
        setFps(Math.round((frameCountRef.current / elapsed) * 1000));
        frameCountRef.current = 0;
        lastFlushRef.current = ts;
      }
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return fps;
}
