'use client';
import { useMemo, useState, type KeyboardEvent } from 'react';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { HiltTurntable } from '@/components/shared/lazyParts';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { LENGTH_LIMITS, getPart, hiltSize } from '@/lib/hilts';
import { surpriseHilt } from '@/lib/hilts/build';
import { useHilt, useHiltId } from '@/lib/hilts/choices';
import { useBladeStore } from '@/stores/bladeStore';
import { MAX_NAME, useOwnHiltStore, type OwnHilt } from '@/stores/ownHiltStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { Button } from '../composition/parts';
import { HiltLook } from './HiltLook';
import { HiltPieces } from './HiltPieces';
import { HiltShelf } from './HiltShelf';

const inches = (v: number) => `${Math.round(v * 10) / 10}`;

/** The crystal's own color, or the blade's. */
const crystalOf = ({ crystal, baseColor }: BladeConfig): RGB | null => (crystal?.look === 'off' ? null : crystal?.color ?? baseColor);

/** Pick a hilt for the saber in the preview, or build one. */
export function HiltPage() {
  const hiltId = useHiltId(usePreviewSaberStore((s) => s.hilt));
  const change = usePreviewSaberStore((s) => s.change);
  const hilt = useHilt(hiltId);
  const own = useOwnHiltStore((s) => s.hilts.find((h) => h.id === hiltId));
  const { add } = useOwnHiltStore.getState();
  const config = useBladeStore((s) => s.config);
  const crystal = useMemo(() => crystalOf(config), [config]);

  const use = (id: string) => change({ hilt: id });
  const size = hiltSize(hilt);
  const hasChamber = hilt.parts.some((p) => getPart(p.partId)?.type === 'chamber');
  const [solid, setSolid] = useState(false);

  return (
    <div className="space-y-5 [&_button]:scroll-mt-44 [&_input]:scroll-mt-44 [&_li]:scroll-mt-44">
      {/* Stays in view, so every change shows while you scroll through the parts. */}
      <figure className="sticky -top-3 z-10 rounded border border-border-subtle bg-bg-deep px-4 pb-2 pt-3">
        {solid ? (
          <div className="flex h-[clamp(120px,min(24vh,32vw),240px)]">
            <HiltTurntable hilt={hilt} name={hilt.displayName} crystal={hasChamber ? crystal : null} />
          </div>
        ) : (
          <div className="mx-auto flex min-h-[72px] max-w-[1040px] items-center justify-center sm:min-h-[110px]">
            {/* The longest hilt fills the box, so a longer hilt looks longer. */}
            <div style={{ width: `${((size?.length ?? LENGTH_LIMITS.max) / LENGTH_LIMITS.max) * 100}%` }}>
              <HiltRenderer assembly={hilt} orientation="horizontal" longAxisSize={960} crystalLight={hasChamber ? crystal : null}
                className="h-auto max-h-[clamp(110px,18vh,170px)] w-full" />
            </div>
          </div>
        )}
        <figcaption className="mt-1 flex items-center justify-between gap-x-6 text-ui-sm text-text-secondary">
          <span>
            <strong className="font-medium text-text-primary">{hilt.displayName}</strong>
            {size && `, ${inches(size.length)} inches long, ${inches(size.emitter)} wide at the blade`}
          </span>
          <span className="flex shrink-0 items-center gap-4">
            {solid ? <span className="hidden sm:inline">Drag to turn it.</span> : <span aria-hidden className="hidden sm:inline">Blade →</span>}
            <Button help="hilt-3d" pressed={solid} onClick={() => setSolid(!solid)}>3D</Button>
          </span>
        </figcaption>
      </figure>

      {hasChamber && (
        <p className="text-ui-sm text-text-secondary">
          The hilt is a picture. Only the light of a crystal chamber can go to your saber: you set it up on the Hardware page. Here
          the crystal glows in its own color, or in the color of your blade.
        </p>
      )}

      {own
        ? <Builder key={own.id} hilt={own} onUse={use} />
        : (
          <div className="flex flex-wrap items-center gap-2">
            <Button help="hilt-change" onClick={() => use(add(hilt, `My ${hilt.displayName}`))}>Change this hilt</Button>
            <Button help="hilt-surprise" onClick={() => use(add(surpriseHilt(), 'My hilt'))}>Surprise me</Button>
            <span className="text-ui-sm text-text-secondary">Both make a hilt of your own, and this one stays as it is.</span>
          </div>
        )}

      <section className="space-y-3 border-t border-border-subtle pt-4">
        <h3 className="text-ui-sm font-semibold text-text-primary">All hilts</h3>
        <HiltShelf chosen={hiltId} onPick={use} />
      </section>
    </div>
  );
}

function Builder({ hilt, onUse }: { hilt: OwnHilt; onUse: (id: string) => void }) {
  const { id } = hilt;
  const { add, change, rename, remove, undo, redo } = useOwnHiltStore.getState();
  const canUndo = useOwnHiltStore((s) => (s.past[id]?.length ?? 0) > 0);
  const canRedo = useOwnHiltStore((s) => (s.future[id]?.length ?? 0) > 0);

  const discard = () => {
    if (!window.confirm(`Delete “${hilt.displayName}”? Sabers that use it get the usual hilt. This can’t be undone.`)) return;
    remove(id);
    onUse(USUAL_SABER.hilt);
  };
  // Undo here is for the hilt. Text fields keep their own, and the design's undo works everywhere else.
  const keys = (e: KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.altKey) return;
    if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
    e.preventDefault();
    e.stopPropagation();
    (e.shiftKey ? redo : undo)(id);
  };

  return (
    <div className="space-y-4" onKeyDown={keys} role="group" aria-label={`Build ${hilt.displayName}`}>
      <div className="flex flex-wrap items-center gap-2">
        <NameField name={hilt.displayName} onName={(name) => rename(id, name)} />
        <Button onClick={() => undo(id)} disabled={!canUndo}>Undo</Button>
        <Button onClick={() => redo(id)} disabled={!canRedo}>Redo</Button>
        <Button help="hilt-surprise" onClick={() => change(id, { width: undefined, ...surpriseHilt() })}>Surprise me</Button>
        <Button onClick={() => onUse(add(hilt, hilt.displayName))}>Duplicate</Button>
        <Button onClick={discard}>Delete</Button>
      </div>
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0 space-y-2">
          <h3 className="text-ui-sm font-semibold text-text-primary">Parts, from the blade down</h3>
          <HiltPieces hilt={hilt} onChange={(parts, step) => change(id, { parts }, step)} />
        </section>
        <section className="min-w-0 space-y-2">
          <h3 className="text-ui-sm font-semibold text-text-primary">The whole hilt</h3>
          <HiltLook hilt={hilt} onChange={(c, step) => change(id, c, step)} />
        </section>
      </div>
    </div>
  );
}

function NameField({ name, onName }: { name: string; onName: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const done = () => {
    if (draft !== null) onName(draft);
    setDraft(null);
  };
  return (
    <input type="text" aria-label="Name of this hilt" value={draft ?? name} maxLength={MAX_NAME}
      onChange={(e) => setDraft(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      className="min-h-[28px] w-56 max-w-full rounded border border-border-subtle bg-bg-deep px-2 py-1 text-ui-sm text-text-primary" />
  );
}
