'use client';

import { HelpTooltip } from '@/components/shared/HelpTooltip';
import {
  COVER_COLORS, coverColor, coverShape, FLAT_COVERS, FLAT_OUTLINES, flatCover, flatEdges, flatOutline, flatSteps, pickCover, USUAL_FLAT,
  type FlatBlade, type Point,
} from '@/lib/blade/flatBlade';
import type { HelpTopicId } from '@/lib/help/topics';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { Field } from './parts';

/** The blade in the pictures is shorter than a real one, so that its end and its cover are easy to see. */
const LENGTH = 13;

const pathOf = (points: readonly Point[]) => `M${points.map(([u, v]) => `${u.toFixed(2)} ${v.toFixed(2)}`).join('L')}Z`;

/** A small drawing of a flat blade: the light in the accent color, the cover in its own. */
export function FlatBladePicture({ flat }: { flat: FlatBlade }) {
  const steps = flatSteps(LENGTH, flat.outline);
  const edges = steps.map((u) => flatEdges(u, LENGTH, flat.outline)!);
  const blade = [...edges.map(([back], i): Point => [steps[i]!, back]), ...edges.map(([, edge], i): Point => [steps[i]!, edge]).reverse()];
  const cover = coverShape(flat, LENGTH);
  const { rise } = flatOutline(flat.outline);
  return (
    <svg viewBox={`-0.2 ${-1.2 - rise} ${LENGTH + 0.4} ${2.4 + rise}`} className="block h-8 w-full" aria-hidden="true">
      <path d={pathOf(blade)} fill="rgb(var(--accent))" />
      {cover && (
        <path
          d={[cover.outer, ...cover.holes].map(pathOf).join('')}
          fillRule="evenodd"
          fill={`rgb(${coverColor(flat.coverColor).rgb.join(' ')})`}
          stroke="rgb(var(--text-muted))"
          strokeWidth={0.07}
        />
      )}
    </svg>
  );
}

interface Choice<Id> {
  id: Id;
  label: string;
  about?: string;
  flat: FlatBlade;
}

/** Choices with a picture on each. As many side by side as fit. */
function Pictures<Id extends string>({ label, help, choices, value, onPick }: {
  label: string;
  help: HelpTopicId;
  choices: ReadonlyArray<Choice<Id>>;
  value: Id;
  onPick: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label={label} data-help={help} className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-1.5">
      {choices.map(({ id, label: name, about, flat }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onPick(id)}
          className={`flex flex-col rounded-interactive border p-2 text-left text-ui-sm transition-colors ${
            id === value
              ? 'border-accent-border bg-accent-dim text-accent'
              : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light hover:text-text-primary'
          }`}
        >
          <FlatBladePicture flat={flat} />
          <span className="mt-1 block font-medium">{name}</span>
          {about && <span className="mt-0.5 block text-ui-xs text-text-muted">{about}</span>}
        </button>
      ))}
    </div>
  );
}

const heading = 'mb-1 flex items-center gap-1 text-ui-xs text-text-muted';

/** The outline of a flat blade and the cover on its sides. Only a picture, like the rest of "How it looks here". */
export function FlatBladePart() {
  const { outline, cover, coverAmount, coverColor: color, change } = usePreviewSaberStore();
  const { amount } = flatCover(cover);
  const percent = Math.round(coverAmount * 100);
  return (
    <div className="space-y-3" data-testid="flat-blade">
      <div>
        <p className={heading}>Outline</p>
        <Pictures
          label="Outline of the blade"
          help="flat-outline"
          choices={FLAT_OUTLINES.map((o) => ({ ...o, flat: { ...USUAL_FLAT, outline: o.id } }))}
          value={outline}
          onPick={(id) => change({ outline: id })}
        />
      </div>
      <div>
        <p className={heading}>
          Cover
          <HelpTooltip about="Cover" text="Many flat blades have dark film, paint or plates on their sides, so you only see light where the blade is open. It is a picture only: the LEDs and your files stay the same." />
        </p>
        <Pictures
          label="Cover on the blade"
          help="flat-cover"
          choices={FLAT_COVERS.map((c) => ({ ...c, flat: { ...pickCover(c.id), outline, coverColor: color } }))}
          value={cover}
          onPick={(id) => change(pickCover(id))}
        />
      </div>
      {amount && (
        <>
          <Field label={amount.label}>
            {(id) => (
              <div className="flex max-w-md items-center gap-2">
                <input
                  id={id}
                  type="range"
                  data-help="cover-amount"
                  min={Math.round(amount.min * 100)}
                  max={Math.round(amount.max * 100)}
                  value={percent}
                  aria-valuetext={`${percent}%`}
                  onChange={(e) => change({ coverAmount: Number(e.target.value) / 100 })}
                  className="h-6 min-w-0 flex-1"
                />
                <span className="w-10 text-right font-mono text-ui-xs tabular-nums text-text-secondary">{percent}%</span>
              </div>
            )}
          </Field>
          <div>
            <p className={heading}>Color of the cover</p>
            <div role="group" aria-label="Color of the cover" data-help="cover-color" className="flex flex-wrap gap-1.5">
              {COVER_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === color}
                  onClick={() => change({ coverColor: c.id })}
                  className={`flex min-h-[32px] items-center gap-2 rounded-interactive border px-2 text-ui-sm transition-colors ${
                    c.id === color
                      ? 'border-accent-border bg-accent-dim text-accent'
                      : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light hover:text-text-primary'
                  }`}
                >
                  <span aria-hidden="true" className="h-4 w-4 rounded-full border border-border-light" style={{ background: `rgb(${c.rgb.join(' ')})` }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
