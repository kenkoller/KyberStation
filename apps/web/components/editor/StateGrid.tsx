'use client';

// ─── StateGrid ───────────────────────────────────────────────────────
//
// "All states": the design in nine moments at once, one under the other, on
// the same scale as the blade above. The rows share the height there is, so
// all nine are always in view. A click plays that moment on the blade.

import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { BladeEngine, EffectType } from '@kyberstation/engine';
import { BladeState } from '@kyberstation/engine';
import { useSaberPicture } from '@/hooks/useSaberPicture';
import { useBladeStore } from '@/stores/bladeStore';
import { useBladeLookStore } from '@/stores/bladeLookStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';
import { BladeLight } from '@/lib/blade/light';
import { bladeBody, inchesUp } from '@/lib/blade/previewSaber';
import { computeBladeRenderMetrics } from '@/lib/bladeRenderMetrics';

interface StateGridRow {
  id: string;
  label: string;
  state: BladeState;
  effect?: EffectType;
  progress?: number;
}

const ROWS: readonly StateGridRow[] = [
  { id: 'off', label: 'Off', state: BladeState.OFF },
  { id: 'preon', label: 'Before ignition', state: BladeState.PREON, progress: 0.5 },
  { id: 'igniting', label: 'Ignition', state: BladeState.IGNITING, progress: 0.5 },
  { id: 'on', label: 'On', state: BladeState.ON },
  { id: 'clash', label: 'Clash', state: BladeState.ON, effect: 'clash' },
  { id: 'blast', label: 'Blast', state: BladeState.ON, effect: 'blast' },
  { id: 'lockup', label: 'Lockup', state: BladeState.ON, effect: 'lockup' },
  { id: 'drag', label: 'Drag', state: BladeState.ON, effect: 'drag' },
  { id: 'retracting', label: 'Retraction', state: BladeState.RETRACTING, progress: 0.5 },
];

interface StateGridProps {
  engineRef: RefObject<BladeEngine | null>;
  className?: string;
}

export function StateGrid({ engineRef, className }: StateGridProps) {
  const config = useBladeStore((s) => s.config);
  const ledCount = config.ledCount;
  const { startFrac: bladeStartFrac } = useSaberPicture();
  const toggleStateGrid = useUIStore((s) => s.toggleStateGrid);

  const frames = useMemo(() => {
    const engine = engineRef.current;
    if (!engine) return null;
    return ROWS.map((row) => {
      try {
        return engine.captureStateFrame(row.state, config, row.effect, {
          progress: row.progress ?? 1,
        });
      } catch {
        return new Uint8Array(ledCount * 3);
      }
    });
  }, [config, engineRef, ledCount]);

  // Click a state row → set the live engine to that state (or trigger
  // the analogous animation/effect) and switch back to single-blade
  // view so the user sees the result in the main BLADE PREVIEW above.
  const handleRowClick = useCallback(
    (row: StateGridRow) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (row.effect) {
        engine.triggerEffect(row.effect);
      } else if (row.state === BladeState.OFF || row.state === BladeState.RETRACTING) {
        engine.retract();
      } else {
        // PREON / IGNITING / ON all enter via ignite() — preon plays
        // first if configured, then the ignition animation, then ON.
        engine.ignite();
      }
      toggleStateGrid();
    },
    [engineRef, toggleStateGrid],
  );

  return (
    <div
      className={['flex flex-col h-full gap-px overflow-y-auto bg-bg-deep', className ?? ''].join(' ')}
      role="region"
      aria-label="All blade states"
    >
      {ROWS.map((row, i) => (
        <StateGridRowView
          key={row.id}
          label={row.label}
          frame={frames?.[i] ?? null}
          ledCount={ledCount}
          bladeStartFrac={bladeStartFrac}
          onClick={() => handleRowClick(row)}
        />
      ))}
    </div>
  );
}

interface StateGridRowViewProps {
  label: string;
  frame: Uint8Array | null;
  ledCount: number;
  bladeStartFrac: number;
  onClick: () => void;
}

function StateGridRowView({ label, frame, ledCount, bladeStartFrac, onClick }: StateGridRowViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLButtonElement>(null);
  const lightRef = useRef<BladeLight | null>(null);
  const look = useBladeLookStore((s) => s.look);
  const saber = usePreviewSaberStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;

    const draw = () => {
      const w = Math.floor(container.clientWidth * dpr);
      const h = Math.floor(container.clientHeight * dpr);
      if (w < 1 || h < 1) return;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx || !frame || ledCount <= 0) return;
      const metrics = computeBladeRenderMetrics({ containerWidthPx: w, ledCount, bladeStartFrac });
      const inch = metrics.bladeWidthPx / metrics.bladeInches;
      const body = bladeBody(saber);
      const { halfWidth, tip, flat } = body;
      // How far a curved blade goes up, in half widths.
      const rise = Math.max(0, inchesUp(body) / halfWidth - 1);
      // Real width, but thin enough that the row still has room for the glow and for a curve.
      const radius = Math.min(halfWidth * inch, (h * 0.52) / (2 + rise));
      (lightRef.current ??= new BladeLight()).draw(
        ctx,
        {
          count: Math.min(ledCount, Math.floor(frame.length / 3)),
          getR: (i) => frame[i * 3] ?? 0,
          getG: (i) => frame[i * 3 + 1] ?? 0,
          getB: (i) => frame[i * 3 + 2] ?? 0,
        },
        {
          look,
          startX: metrics.bladeLeftPx,
          length: metrics.bladeWidthPx,
          centerY: (h + rise * radius) / 2,
          radius,
          tip,
          flat,
          width: w,
          height: h,
          fadeAtEdges: true,
        },
      );
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [frame, ledCount, bladeStartFrac, look, saber]);

  return (
    <button
      ref={containerRef}
      type="button"
      onClick={onClick}
      title={`Play "${label}" on the blade`}
      aria-label={`Play "${label}" on the blade`}
      className="relative flex-1 basis-0 min-h-[18px] max-h-14 bg-black overflow-hidden text-left hover:bg-bg-surface focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent/60 transition-colors cursor-pointer"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <span className="absolute top-1/2 -translate-y-1/2 left-2 text-ui-xs leading-none text-text-secondary pointer-events-none">
        {label}
      </span>
    </button>
  );
}
