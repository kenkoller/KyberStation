'use client';
import { FINISHES, shadeStops, type FinishId } from '@/lib/hilts';

const SWATCH = 'h-8 w-8 rounded border';
const ring = (on: boolean) => (on ? 'border-accent ring-2 ring-accent' : 'border-border-light hover:border-accent');

/** Each finish as a piece of the metal it is. */
export function FinishSwatches({ value, onPick }: { value: FinishId; onPick: (id: FinishId) => void }) {
  return (
    <div role="group" aria-label="Metal" className="flex flex-wrap gap-2">
      {FINISHES.map((f) => (
        <button key={f.id} type="button" title={f.label} aria-label={f.label} aria-pressed={f.id === value} onClick={() => onPick(f.id)}
          className={`${SWATCH} w-12 ${ring(f.id === value)}`}
          style={{ backgroundImage: `linear-gradient(${shadeStops(f.color, f.sheen).map(([at, c]) => `${c} ${at * 100}%`).join(',')})` }} />
      ))}
    </div>
  );
}

/** Ready-made colors with names, and any other. */
export function ColorSwatches({ name, colors, value, onPick }: {
  name: string;
  colors: ReadonlyArray<{ color: string; label: string }>;
  value: string;
  onPick: (color: string) => void;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap items-center gap-2">
      {colors.map((c) => (
        <button key={c.color} type="button" title={c.label} aria-label={c.label} aria-pressed={c.color === value} onClick={() => onPick(c.color)}
          className={`${SWATCH} ${ring(c.color === value)}`} style={{ backgroundColor: c.color }} />
      ))}
      <label className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-secondary">
        Any color
        <input type="color" value={value} onChange={(e) => onPick(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-border-subtle bg-transparent" />
      </label>
    </div>
  );
}
