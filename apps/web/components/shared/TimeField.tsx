'use client';

import { useState } from 'react';

/** The stops of the slider: close together where a small change shows, further apart above. */
export const TIME_STOPS: readonly number[] = [
  ...range(100, 500, 20),
  ...range(500, 1000, 50),
  ...range(1000, 3000, 100),
  3000,
];

function range(from: number, to: number, step: number): number[] {
  return Array.from({ length: (to - from) / step }, (_, i) => from + i * step);
}

/** ProffieOS multiplies the time by 32768, which has to fit in 32 bits. */
const LONGEST_MS = 60_000;

function nearestStop(ms: number): number {
  return TIME_STOPS.reduce((best, stop, i) => (Math.abs(stop - ms) < Math.abs(TIME_STOPS[best] - ms) ? i : best), 0);
}

/**
 * A time in ms: a slider for the useful range, and a number for any time. A
 * time the slider has no stop for stays as it is until someone moves it.
 */
export function TimeField({ name, ms, onChange, onDone, title }: {
  /** What takes this long, as in "Ignition time". */
  name: string;
  ms: number;
  onChange: (ms: number) => void;
  /** When someone lets go of the slider or leaves the number after a change. */
  onDone?: () => void;
  title: string;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);

  const change = (next: number) => {
    setChanged(true);
    onChange(next);
  };
  const done = () => {
    setTyped(null);
    if (changed) onDone?.();
    setChanged(false);
  };

  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={0}
        max={TIME_STOPS.length - 1}
        value={nearestStop(ms)}
        aria-label={name}
        aria-valuetext={`${ms} milliseconds`}
        title={title}
        onChange={(e) => change(TIME_STOPS[Number(e.target.value)])}
        onPointerUp={done}
        onKeyUp={done}
        className="min-w-0 flex-1"
      />
      <input
        type="number"
        min={1}
        max={LONGEST_MS}
        step={10}
        value={typed ?? ms}
        aria-label={`${name} in milliseconds`}
        title="Type any time. 1000 ms is one second"
        onChange={(e) => {
          setTyped(e.target.value);
          const next = Math.round(Number(e.target.value));
          if (next >= 1) change(Math.min(next, LONGEST_MS));
        }}
        onBlur={done}
        onKeyDown={(e) => e.key === 'Enter' && done()}
        className="h-6 w-16 shrink-0 rounded border border-border-subtle bg-bg-deep px-1.5 text-right font-mono text-ui-xs text-text-primary outline-none focus-visible:border-accent"
      />
      <span aria-hidden="true" className="shrink-0 font-mono text-ui-xs text-text-muted">ms</span>
    </div>
  );
}
