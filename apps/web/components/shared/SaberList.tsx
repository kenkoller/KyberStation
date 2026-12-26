'use client';

import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { SayNamesOption, SpokenNameLine, useSpokenNames, type SpokenNames } from '@/components/shared/SpokenNames';
import { useSeen } from '@/hooks/useSeen';
import { addToQueueWithToast } from '@/lib/addToQueue';
import { smallSaber } from '@/lib/blade/smallSaber';
import { useWholeDesign } from '@/lib/blades';
import { styleOf } from '@/lib/designNames';
import { movePreset, onList, renamePreset, setPresetSounds, takeOff, undoListChange, updatePreset, useSaberList, useUndoableChange } from '@/lib/saberList';
import { useBladeStore } from '@/stores/bladeStore';
import type { CardPresetEntry } from '@/stores/saberProfileStore';

const SMALL = 'inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-interactive px-1.5 text-ui-xs text-text-secondary hover:bg-bg-surface hover:text-text-primary disabled:opacity-30';
const ACTION = 'min-h-7 rounded-interactive border border-border-subtle px-2.5 text-ui-xs text-text-secondary hover:border-border-light hover:text-text-primary';
const MAIN = 'min-h-7 rounded-interactive border border-accent-border bg-accent-dim px-2.5 text-ui-xs font-medium text-accent hover:border-accent';

export const presets = (n: number) => (n === 1 ? '1 preset' : `${n} presets`);

/** Opens a preset of the list in the editor. Undo brings back what was open. */
function openHere({ presetName, config }: CardPresetEntry) {
  useBladeStore.getState().loadPreset({ ...config, name: presetName });
}

/**
 * The presets for the saber, in the order it plays them: take them off, move,
 * rename, open. The same list in Advanced, Simple and the gallery.
 */
export function SaberList({ title, inEditor = true, onOpen = openHere }: {
  /** Where nothing around it says what this is. */
  title?: string;
  /** False where no design is open, so there is none to add. */
  inEditor?: boolean;
  onOpen?: (entry: CardPresetEntry) => void;
}) {
  const { entries } = useSaberList();
  const design = useWholeDesign();
  const config = useDeferredValue(design);
  const here = useMemo(() => (inEditor ? onList(entries, config) : null), [inEditor, entries, config]);
  const last = useUndoableChange();
  const names = useSpokenNames();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [says, setSays] = useState('');
  const chosen = entries.filter((e) => ticked.has(e.id));

  const remove = (ids: Iterable<string>) => {
    takeOff(new Set(ids));
    setTicked(new Set());
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= entries.length || from === to) return;
    movePreset(from, to);
    setSays(`${entries[from].presetName} is now number ${to + 1}`);
  };
  const tick = (id: string) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    setTicked(next);
  };

  return (
    <div data-help="saber-list" className="space-y-2">
      <div className="flex min-h-7 flex-wrap items-center gap-2">
        {title && <h2 className="mr-2 text-ui-base font-semibold text-text-primary">{title}</h2>}
        {inEditor && !here && (
          <button type="button" className={MAIN} onClick={() => addToQueueWithToast(design)}>
            + Add the open design
          </button>
        )}
        {inEditor && here && !here.same && (
          <button type="button" className={ACTION} onClick={() => addToQueueWithToast(design)}>
            + Add it as a new one
          </button>
        )}
        <span className="flex-1" />
        {chosen.length > 0 ? (
          <>
            <button type="button" className={ACTION} onClick={() => setTicked(new Set())}>Untick</button>
            <button type="button" className={MAIN} onClick={() => remove(ticked)}>Remove {chosen.length}</button>
          </>
        ) : (
          entries.length > 1 && (
            <button type="button" className={ACTION} title="Takes every preset off the list. Undo brings them back" onClick={() => remove(entries.map((e) => e.id))}>
              Remove all
            </button>
          )
        )}
      </div>

      {last && (
        <p role="status" className="flex items-center justify-between gap-3 rounded-interactive bg-bg-surface px-2.5 py-1 text-ui-xs text-text-primary">
          <span>{last.says}</span>
          <button type="button" className="min-h-7 px-1 font-medium text-accent underline underline-offset-4" onClick={undoListChange}>Undo</button>
        </p>
      )}

      <SayNamesOption missing={names?.missing} />

      {entries.length === 0 ? (
        <p className="rounded-interactive border border-dashed border-border-subtle px-3 py-4 text-center text-ui-sm text-text-secondary">
          {inEditor ? 'Nothing on the list yet, so only the open design goes on your saber.' : 'Nothing on the list yet. Press + on a blade to add it.'}
        </p>
      ) : (
        <ol aria-label="Presets for your saber" className="space-y-1">
          {entries.map((entry, i) => (
            <Row
              key={entry.id}
              entry={entry}
              names={names}
              at={i}
              last={i === entries.length - 1}
              ticked={ticked.has(entry.id)}
              onTick={() => tick(entry.id)}
              state={here?.entry === entry ? (here.same ? 'open' : 'changed') : null}
              onOpen={() => onOpen(entry)}
              onSave={() => updatePreset(entry.id, design)}
              onRemove={() => remove([entry.id])}
              onMove={(by) => move(i, i + by)}
              lineAt={drag && drag.to === i && drag.from !== i ? (drag.from < i ? 'below' : 'above') : null}
              onDrag={(what) => {
                if (what === 'start') setDrag({ from: i, to: i });
                else if (what === 'over') setDrag((d) => (d && d.to !== i ? { ...d, to: i } : d));
                else {
                  if (drag) move(drag.from, drag.to);
                  setDrag(null);
                }
              }}
            />
          ))}
        </ol>
      )}
      <p aria-live="polite" className="sr-only">{says}</p>
      {entries.length > 1 && <p className="text-ui-xs text-text-muted">Your saber plays them in this order. Drag one or use its arrows to move it.</p>}
    </div>
  );
}

function Row({ entry, names, at, last, ticked, onTick, state, onOpen, onSave, onRemove, onMove, lineAt, onDrag }: {
  entry: CardPresetEntry;
  names: SpokenNames | null;
  at: number;
  last: boolean;
  ticked: boolean;
  onTick: () => void;
  state: 'open' | 'changed' | null;
  onOpen: () => void;
  onSave: () => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
  lineAt: 'above' | 'below' | null;
  onDrag: (what: 'start' | 'over' | 'end') => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const { seen } = useSeen(ref);
  const [typing, setTyping] = useState(false);
  const name = entry.presetName;
  return (
    <li
      ref={ref}
      draggable={!typing}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDrag('start');
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDrag('over');
      }}
      onDragEnd={() => onDrag('end')}
      onKeyDown={(e) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        onMove(e.key === 'ArrowUp' ? -1 : 1);
      }}
      className={`flex flex-wrap items-center gap-x-2 rounded-interactive border px-2 py-1 ${names ? '' : 'sm:flex-nowrap'} ${state ? 'border-accent-border bg-accent-dim' : 'border-border-subtle hover:border-border-light'} ${
        lineAt === 'above' ? 'shadow-[0_-2px_0_0_rgb(var(--accent))]' : lineAt === 'below' ? 'shadow-[0_2px_0_0_rgb(var(--accent))]' : ''
      }`}
    >
      <label className="flex min-h-7 shrink-0 cursor-pointer items-center gap-1.5 text-ui-xs tabular-nums text-text-muted" title="Tick several to remove them together">
        <input type="checkbox" checked={ticked} onChange={onTick} aria-label={`Select ${name}`} className="h-3.5 w-3.5 accent-accent" />
        <span className="w-5 text-right">{at + 1}</span>
      </label>
      <span className="flex h-7 w-[84px] shrink-0 cursor-grab items-center" aria-hidden="true">
        {seen && <MiniSaber config={entry.config} hiltId="graflex" orientation="horizontal" {...smallSaber(84)} controlledIgnited animated={false} ariaLabel="" />}
      </span>
      <div className="min-w-[140px] flex-1 sm:min-w-0">
        <Field value={name} label="Name" title="Press to rename it" onSave={(v) => renamePreset(entry.id, v)} onTyping={setTyping} className="text-ui-sm text-text-primary" />
        <div className="flex min-w-0 items-center gap-1 text-ui-xs text-text-muted">
          <span className="shrink-0">{styleOf(entry.config)}, sounds:</span>
          <Field value={entry.fontName} label="Sound folder" title="The folder on the SD card with the sounds of this preset. Press to change it" onSave={(v) => setPresetSounds(entry.id, v)} onTyping={setTyping} className="text-ui-xs text-text-muted" />
        </div>
      </div>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {state === 'changed' && (
          <button type="button" className={MAIN} title={`Replace the older "${name}" on the list with the blade as it is now`} onClick={onSave}>Save changes</button>
        )}
        {state === 'open' ? (
          <span className="shrink-0 px-1.5 text-ui-xs text-accent">Open now</span>
        ) : (
          <button type="button" className={SMALL} aria-label={`Open ${name}`} title="Open it in the editor. Undo brings back the blade you have now" onClick={onOpen}>Open</button>
        )}
        <span className="flex shrink-0">
          <button type="button" className={SMALL} disabled={at === 0} aria-label={`Move ${name} up`} title="Move it up. Key: Alt and the arrow up" onClick={() => onMove(-1)}><Sign>M8 12.5v-9M4.5 7 8 3.5 11.5 7</Sign></button>
          <button type="button" className={SMALL} disabled={last} aria-label={`Move ${name} down`} title="Move it down. Key: Alt and the arrow down" onClick={() => onMove(1)}><Sign>M8 3.5v9M4.5 9 8 12.5 11.5 9</Sign></button>
          <button type="button" className={`${SMALL} hover:!text-red-400`} aria-label={`Remove ${name}`} title="Take it off the list" onClick={onRemove}><Sign>M3 4.5h10M6.5 4.5v-1h3v1M4.5 4.5l.5 8.5h6l.5-8.5M6.8 7v3.8M9.2 7v3.8</Sign></button>
        </span>
      </span>
      {names && <SpokenNameLine entry={entry} names={names} />}
    </li>
  );
}

const Sign = ({ children }: { children: string }): ReactNode => (
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={children} />
  </svg>
);

/** Text that turns into a field when pressed. */
function Field({ value, label, title, className, onSave, onTyping }: {
  value: string;
  label: string;
  title: string;
  className: string;
  onSave: (value: string) => void;
  onTyping: (typing: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const typing = (on: boolean) => {
    setEditing(on);
    onTyping(on);
  };
  if (!editing) {
    return (
      <button type="button" aria-label={`${label}: ${value}`} title={title} onClick={() => typing(true)} className={`block min-h-6 min-w-0 max-w-full cursor-text truncate text-left hover:text-accent ${className}`}>
        {value}
      </button>
    );
  }
  return (
    <input
      autoFocus
      defaultValue={value}
      maxLength={100}
      aria-label={label}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => {
        if (e.target.value !== value) onSave(e.target.value);
        typing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          // Only the field closes, not the window around it.
          e.stopPropagation();
          typing(false);
        }
      }}
      className={`w-full min-w-0 rounded-interactive border border-accent-border bg-bg-deep px-1 ${className}`}
    />
  );
}
