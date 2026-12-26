'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BladeLookSwitch } from '@/components/shared/BladeLookSwitch';
import { Popover } from '@/components/shared/Popover';
import { Tick } from '@/components/editor/hardware/parts';
import { useAccessibilityStore, type GraphicsQuality } from '@/stores/accessibilityStore';
import { drawnPictures } from '@/lib/drawnPictures';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useUIStore } from '@/stores/uiStore';

const heading = 'text-ui-xs font-semibold text-text-muted';

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="space-y-1.5">
    <h3 className={heading}>{title}</h3>
    {children}
  </section>
);

/** How many pictures of the blade are drawn a second, counted while the menu is open. */
function usePace(): number {
  const [pace, setPace] = useState(0);
  useEffect(() => {
    let before = drawnPictures.count;
    let since = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      setPace(Math.round(((drawnPictures.count - before) * 1000) / (now - since)));
      before = drawnPictures.count;
      since = now;
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return pace;
}

const LEVELS: Record<GraphicsQuality, string> = {
  high: 'As sharp and as smooth as your screen.',
  medium: 'A little softer, 30 pictures a second. About half the work.',
  low: 'Softer, 20 pictures a second, and no glow in 3D. For old computers.',
};

function Graphics() {
  const quality = useAccessibilityStore((s) => s.graphicsQuality);
  const setQuality = useAccessibilityStore((s) => s.setGraphicsQuality);
  const pace = usePace();
  return (
    <Part title="Graphics">
      <div role="group" aria-label="Graphics quality" className="inline-flex overflow-hidden rounded-interactive border border-border-subtle">
        {(['high', 'medium', 'low'] as const).map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={quality === q}
            data-help="view"
            onClick={() => setQuality(q)}
            className={`min-h-[28px] px-3 text-ui-sm capitalize ${quality === q ? 'bg-accent-dim text-accent' : 'text-text-secondary hover:text-text-primary'}`}
          >
            {q}
          </button>
        ))}
      </div>
      <p className="text-ui-xs text-text-muted">
        {LEVELS[quality]}{' '}
        {pace > 0 && <>Now <span className="font-mono tabular-nums">{pace}</span> a second.</>}
      </p>
    </Part>
  );
}

/** The plastic tube, seen when the light doesn't hide it. */
function Tube() {
  const showTube = usePreviewSaberStore((s) => s.showTube);
  const change = usePreviewSaberStore((s) => s.change);
  return <Tick label="Plastic tube when the blade is off" checked={showTube} onChange={(on) => change({ showTube: on })} help="show-tube" />;
}

/** What the blade area shows and how. Nothing here changes the design. */
export function ViewMenu({ className, simple }: {
  className: string;
  /** Without the parts that only Advanced has. */
  simple?: boolean;
}) {
  const s = useUIStore();
  return (
    <Popover label="View" button={<>View <span aria-hidden="true">▾</span></>} title="What to show here, and how" help="view" width={320} className={className}>
      <div className="space-y-4">
        <Part title="The blade looks">
          <BladeLookSwitch />
        </Part>
        <Part title="Show">
          <Tube />
          {!simple && (
            <>
              <Tick label="Hilt" checked={s.showHilt} onChange={s.toggleShowHilt} help="show-hilt" />
              <Tick label="Ruler in inches" checked={s.showGrid} onChange={s.toggleShowGrid} help="show-ruler" />
              <Tick label="Blade" checked={s.showBladePanel} onChange={s.toggleBladePanel} help="hide-part" />
              <Tick label="LEDs, one by one" checked={s.showPixelPanel} onChange={s.togglePixelPanel} help="hide-part" />
              <Tick label="Graphs and states, beside the blade" checked={s.showGraphs} onChange={s.toggleGraphs} help="show-graphs" />
              <Tick label="All states at once" checked={s.showStateGrid} onChange={s.toggleStateGrid} help="all-states" />
            </>
          )}
        </Part>
        <Graphics />
      </div>
    </Popover>
  );
}
