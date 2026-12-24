'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { ACCENTS, FINISHES, USUAL_ACCENT, getPart, type AssemblyPart, type FinishId, type HiltDesign, type PartType } from '@/lib/hilts';
import { ADDABLE, MAX_PIECES, addPart, alternatives, changePart, movePart, removePart, shows } from '@/lib/hilts/build';
import { Button, ICON, Pick } from '../composition/parts';
import { ColorSwatches } from './ColorSwatches';
import { PictureList } from './PictureList';

const TYPE: Record<PartType, string> = {
  emitter: 'Blade end', switch: 'Buttons', grip: 'Grip', pommel: 'End piece', 'accent-ring': 'Extra', chamber: 'Crystal chamber', adapter: '',
};
const ADD: Record<(typeof ADDABLE)[number]['type'], string> = {
  'accent-ring': 'Add a ring, strap or guard', chamber: 'Add a crystal chamber', switch: 'Add buttons', grip: 'Add a grip',
};
const SAME = 'same';

/** Pixels per unit in the pictures of single parts, so a long grip looks longer than a short one. */
const SCALE = 1.15;

export function HiltPieces({ hilt, onChange }: { hilt: HiltDesign; onChange: (parts: AssemblyPart[], step?: string) => void }) {
  const { parts, finish, accent, wrap } = hilt;
  const [open, setOpen] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // The rows are numbered, so after a move or a removal the focus has to follow the piece.
  const focus = useRef<{ row: number; on?: 'up' | 'down' } | null>(null);
  useEffect(() => {
    const to = focus.current;
    if (!to) return;
    focus.current = null;
    const row = list.current?.children[to.row];
    const button = to.on && row?.querySelector<HTMLButtonElement>(`[data-move="${to.on}"]:enabled`);
    (button || row?.querySelector<HTMLButtonElement>('[aria-expanded]'))?.focus();
  });

  const move = (i: number, by: -1 | 1) => {
    focus.current = { row: i + by, on: by < 0 ? 'up' : 'down' };
    setOpen((o) => (o === i ? i + by : o === i + by ? i : o));
    onChange(movePart(parts, i, by));
  };
  const remove = (i: number) => {
    focus.current = { row: Math.min(i, parts.length - 2) };
    setOpen((o) => (o === null || o === i ? null : o > i ? o - 1 : o));
    onChange(removePart(parts, i));
  };
  const add = (partId: string) => {
    const next = addPart(parts, partId);
    focus.current = { row: next.at };
    setOpen(next.at);
    onChange(next.parts);
  };

  const full = parts.length - 2 >= MAX_PIECES;
  const hasChamber = parts.some((p) => getPart(p.partId)?.type === 'chamber');

  return (
    <div className="space-y-2">
      <ul ref={list} aria-label="Parts, from the blade down" className="space-y-1.5">
        {parts.map((piece, i) => {
          const part = getPart(piece.partId);
          if (!part) return null;
          const middle = i > 0 && i < parts.length - 1;
          const name = `${TYPE[part.type]}: ${part.displayName}`;
          return (
            <li key={i} className={`rounded border bg-bg-surface ${open === i ? 'border-accent' : 'border-border-subtle'}`}>
              <div className="flex items-center gap-1 px-2 py-1">
                <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
                  className="flex min-h-[calc(var(--row-h)+6px)] min-w-0 flex-1 flex-wrap content-center items-center gap-x-2 py-1 text-left text-ui-sm">
                  <span className="w-32 shrink-0 text-text-secondary">{TYPE[part.type]}</span>
                  <span className="min-w-0 text-text-primary">{part.displayName}</span>
                </button>
                {middle && (
                  <>
                    <button type="button" data-move="up" className={ICON} onClick={() => move(i, -1)} disabled={i === 1}
                      aria-label={`Closer to the blade: ${name}`} title="Closer to the blade">▲</button>
                    <button type="button" data-move="down" className={ICON} onClick={() => move(i, 1)} disabled={i === parts.length - 2}
                      aria-label={`Further from the blade: ${name}`} title="Further from the blade">▼</button>
                    <button type="button" className={ICON} onClick={() => remove(i)} aria-label={`Remove: ${name}`} title="Remove">✕</button>
                  </>
                )}
              </div>
              {open === i && (
                <div className="space-y-3 border-t border-border-subtle p-3">
                  <PartPictures piece={piece} look={{ finish, accent, wrap }} onPick={(partId) => onChange(changePart(parts, i, { partId }))} />
                  <Pick label="Finish" help={null} value={piece.finish ?? SAME}
                    options={[{ id: SAME, label: 'Same as the hilt' }, ...FINISHES]}
                    onPick={(id) => onChange(changePart(parts, i, { finish: id === SAME ? undefined : (id as FinishId) }))} />
                  {shows(piece.partId, 'accent') && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3 text-ui-sm text-text-secondary">
                        Accent color of this part
                        {piece.accentColor && (
                          <Button onClick={() => onChange(changePart(parts, i, { accentColor: undefined }))}>Same as the hilt</Button>
                        )}
                      </div>
                      <ColorSwatches name={`Accent color of this part, ${part.displayName}`} colors={ACCENTS} value={piece.accentColor ?? accent ?? USUAL_ACCENT}
                        onPick={(accentColor) => onChange(changePart(parts, i, { accentColor }), `accent ${i}`)} />
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        {ADDABLE.filter((a) => a.type !== 'chamber' || !hasChamber).map((a) => (
          <Button key={a.type} onClick={() => add(a.partId)} disabled={full}>{ADD[a.type]}</Button>
        ))}
        {full && <span className="self-center text-ui-sm text-text-secondary">More than {MAX_PIECES + 2} parts would be too small to see.</span>}
      </div>
    </div>
  );
}

/** The parts that can go in this place, in the colors of the hilt. */
function PartPictures({ piece, look: { finish, accent, wrap }, onPick }: {
  piece: AssemblyPart;
  look: Pick<HiltDesign, 'finish' | 'accent' | 'wrap'>;
  onPick: (partId: string) => void;
}) {
  const type = getPart(piece.partId)?.type;
  const pictures = useMemo(
    () => alternatives(piece.partId).map((p) => ({
      id: p.id,
      label: p.displayName,
      family: p.family,
      height: p.height,
      hilt: { parts: [{ partId: p.id, finish: piece.finish, accentColor: piece.accentColor }], finish, accent, wrap },
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the same pictures for every part of a type
    [type, piece.finish, piece.accentColor, finish, accent, wrap],
  );
  const families = [...new Set(pictures.map((p) => p.family))];
  return (
    <div className="space-y-3">
      {families.map((family) => (
        <section key={family} className="space-y-1.5">
          {families.length > 1 && <h5 className="text-ui-sm text-text-secondary">{family}</h5>}
          <PictureList name={`${type ? TYPE[type] : 'Part'}: ${family}`} items={pictures.filter((p) => p.family === family)} chosen={piece.partId} onPick={onPick}
            picture={(p) => <HiltRenderer assembly={p.hilt} orientation="horizontal" longAxisSize={p.height * SCALE} ariaLabel="" className="h-auto max-w-full" />} />
        </section>
      ))}
    </div>
  );
}
