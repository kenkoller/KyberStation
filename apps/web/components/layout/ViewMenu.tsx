'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BladeLookSwitch } from '@/components/shared/BladeLookSwitch';
import { Popover } from '@/components/shared/Popover';
import { Tick } from '@/components/editor/hardware/parts';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useUIStore } from '@/stores/uiStore';

const heading = 'text-ui-xs font-semibold text-text-muted';

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="space-y-1.5">
    <h3 className={heading}>{title}</h3>
    {children}
  </section>
);

/** How many pictures a second the screen gets, counted while the menu is open. */
function usePace(): number {
  const [pace, setPace] = useState(0);
  useEffect(() => {
    let frame = 0;
    let since = performance.now();
    let id = requestAnimationFrame(function count(now) {
      frame += 1;
      if (now - since >= 500) {
        setPace(Math.round((frame * 1000) / (now - since)));
        frame = 0;
        since = now;
      }
      id = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return pace;
}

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
        Lower is easier on your computer. It only changes this screen, not your saber.{' '}
        {pace > 0 && <>Now <span className="font-mono tabular-nums">{pace}</span> pictures a second.</>}
      </p>
    </Part>
  );
}

/** What the blade area shows and how. Nothing here changes the design. */
export function ViewMenu({ className }: { className: string }) {
  const s = useUIStore();
  return (
    <Popover label="View" button={<>View <span aria-hidden="true">▾</span></>} title="What to show here, and how" help="view" width={320} className={className}>
      <div className="space-y-4">
        <Part title="The blade looks">
          <BladeLookSwitch />
        </Part>
        <Part title="Show">
          <Tick label="Hilt" checked={s.showHilt} onChange={s.toggleShowHilt} help="show-hilt" />
          <Tick label="Ruler in inches" checked={s.showGrid} onChange={s.toggleShowGrid} help="show-ruler" />
          <Tick label="Blade" checked={s.showBladePanel} onChange={s.toggleBladePanel} help="hide-part" />
          <Tick label="LEDs, one by one" checked={s.showPixelPanel} onChange={s.togglePixelPanel} help="hide-part" />
          <Tick label="All states at once" checked={s.showStateGrid} onChange={s.toggleStateGrid} help="all-states" />
        </Part>
        <Graphics />
      </div>
    </Popover>
  );
}
