'use client';
import { ACCENTS, LENGTH_LIMITS, USUAL_ACCENT, USUAL_WRAP, WIDTH_LIMITS, WRAPS, naturalWidth, type HiltDesign } from '@/lib/hilts';
import { shows } from '@/lib/hilts/build';
import { Button, Slide } from '../composition/parts';
import { ColorSwatches, FinishSwatches } from './ColorSwatches';

const round = (v: number, step: number) => Math.round(Math.round(v / step) * step * 100) / 100;

/** What counts for the whole hilt: metal, colors and size. */
export function HiltLook({ hilt, onChange }: { hilt: HiltDesign; onChange: (change: Partial<HiltDesign>, step?: string) => void }) {
  const { parts } = hilt;
  const showsAny = (surface: 'accent' | 'wrap') => parts.some((p) => shows(p.partId, surface));
  return (
    <div className="space-y-4">
      <Block title="Metal">
        <FinishSwatches value={hilt.finish ?? 'steel'} onPick={(finish) => onChange({ finish })} />
        {parts.some((p) => p.finish) && (
          <p className="flex flex-wrap items-center gap-2 text-ui-sm text-text-secondary">
            Some parts have a finish of their own.
            <Button onClick={() => onChange({ parts: parts.map(({ finish: _own, ...p }) => p) })}>Use this one everywhere</Button>
          </p>
        )}
      </Block>
      {showsAny('accent') && (
        <Block title="Clamps, bands and buttons">
          <ColorSwatches name="Accent color" colors={ACCENTS} value={hilt.accent ?? USUAL_ACCENT} onPick={(accent) => onChange({ accent }, 'accent')} />
        </Block>
      )}
      {showsAny('wrap') && (
        <Block title="Leather and wood">
          <ColorSwatches name="Leather and wood color" colors={WRAPS} value={hilt.wrap ?? USUAL_WRAP} onPick={(wrap) => onChange({ wrap }, 'wrap')} />
        </Block>
      )}
      <Block title="Size">
        <Slide label="Length" help="From one end to the other, without the blade. The grip gets longer or shorter, the other parts stay as they are."
          min={LENGTH_LIMITS.min} max={LENGTH_LIMITS.max} step={0.1} unit=" in"
          value={round(hilt.length ?? 10, 0.1)} onChange={(v) => onChange({ length: round(v, 0.1) }, 'length')} />
        <Slide label="Width" help="Across the grip. Most hilts are about 1.25 inches wide."
          min={WIDTH_LIMITS.min} max={WIDTH_LIMITS.max} step={0.05} unit=" in"
          value={round(hilt.width ?? naturalWidth(hilt), 0.05)} onChange={(v) => onChange({ width: round(v, 0.05) }, 'width')} />
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="text-ui-sm text-text-secondary">{title}</h4>
      {children}
    </section>
  );
}
