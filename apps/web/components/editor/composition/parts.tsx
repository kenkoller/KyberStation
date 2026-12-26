'use client';
import { useId, type ReactNode } from 'react';
import { isAirStyle } from '@kyberstation/codegen';
import type { RGB } from '@kyberstation/engine';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { ScrubField } from '@/components/shared/ScrubField';
import type { HelpTopicId } from '@/lib/help/topics';
import { fromHex, toHex } from '@/lib/ledColor';
import { BLADE_STYLES } from '../blade-style/styleCatalog';

const FIELD = 'min-h-[28px] phone:min-h-[44px] flex-1 min-w-0 px-2 py-1 rounded text-ui-sm bg-bg-deep border border-border-subtle text-text-primary';

const LABEL = 'w-32 sm:w-36 text-ui-sm text-text-secondary';

/**
 * What a setting does on the blade, shown behind a "?". Null when its name
 * says it all; every caller has to decide.
 */
type Help = string | null;

export function Line({ label, help, children }: { label: string; help: Help; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <span className={`flex shrink-0 items-center gap-1.5 ${LABEL}`}>
        <label htmlFor={id}>{label}</label>
        {help && <HelpTooltip about={label} text={help} />}
      </span>
      {children(id)}
    </div>
  );
}

export function Pick<T extends string>({ label, help, value, options, onPick }: {
  label: string;
  help: Help;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onPick: (id: T) => void;
}) {
  return (
    <Line label={label} help={help}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onPick(e.target.value as T)} className={FIELD}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )}
    </Line>
  );
}

/** Words in the air are a layer of their own kind, because they have settings of their own. */
const PLAIN_STYLES = BLADE_STYLES.filter((s) => !isAirStyle(s.id));

export function PickStyle({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  return <Pick label="Style" help={null} value={value} options={isAirStyle(value) ? BLADE_STYLES : PLAIN_STYLES} onPick={onPick} />;
}

export function PickColor({ value, onPick }: { value: RGB; onPick: (color: RGB) => void }) {
  return (
    <Line label="Color" help={null}>
      {(id) => (
        <input id={id} type="color" value={toHex(value)} onChange={(e) => onPick(fromHex(e.target.value))}
          className="w-12 h-7 phone:h-11 rounded cursor-pointer border border-border-subtle bg-transparent" />
      )}
    </Line>
  );
}

export function Slide({ label, help, value, min = 0, max = 100, step = 1, unit = '%', onChange }: {
  label: string; help: Help; value: number; min?: number; max?: number; step?: number; unit?: string; onChange: (v: number) => void;
}) {
  return (
    <ScrubField label={label} ariaLabel={label} help={help ?? undefined} value={value} min={min} max={max} step={step} unit={unit} onChange={onChange}
      labelClassName={LABEL} readoutClassName="w-20 text-right" />
  );
}

export function Button({ children, onClick, disabled, title, pressed, help }: {
  children: ReactNode; onClick: () => void; disabled?: boolean; title?: string;
  /** For a button that switches something on and off. */
  pressed?: boolean;
  /** A topic of lib/help/topics.ts. */
  help?: HelpTopicId;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} aria-pressed={pressed} data-help={help}
      className={`min-h-[28px] phone:min-h-[44px] shrink-0 px-3 rounded text-ui-sm border hover:border-accent hover:text-accent transition-colors disabled:opacity-50 ${pressed ? 'border-accent text-accent' : 'border-border-light text-text-primary'}`}>
      {children}
    </button>
  );
}

interface Item { id: string }

/** Change one item of a list, or take it out (null). */
export function changeItem<T extends Item>(items: T[], id: string, change: Partial<T> | null): T[] {
  return change === null ? items.filter((x) => x.id !== id) : items.map((x) => (x.id === id ? { ...x, ...change } : x));
}

export function moveItem<T extends Item>(items: T[], id: string, by: number): T[] {
  const from = items.findIndex((x) => x.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

interface RowProps {
  name: string;
  color: RGB | null;
  shown: boolean;
  open: boolean;
  onOpen: () => void;
  onShown: () => void;
  onUp?: () => void;
  onDown?: () => void;
  onCopy?: () => void;
  onRemove: () => void;
  action?: ReactNode;
  children: ReactNode;
}

export const ICON = 'w-7 h-7 shrink-0 rounded text-ui-sm text-text-secondary hover:text-accent disabled:opacity-30 disabled:hover:text-text-secondary';

/** The same, big enough for a finger on a phone. */
export const ROW_ICON = `${ICON} phone:h-11 phone:w-11`;

/** One layer or reaction: a row that opens into its settings. */
export function ItemRow({ name, color, shown, open, onOpen, onShown, onUp, onDown, onCopy, onRemove, action, children }: RowProps) {
  const id = useId();
  return (
    <li className={`rounded border bg-bg-surface ${open ? 'border-accent' : 'border-border-subtle'}`}>
      <div className="flex flex-wrap items-center justify-end gap-1 px-2 py-1 sm:flex-nowrap">
        <button type="button" className={ROW_ICON} role="switch" aria-checked={shown} data-help="item-on" onClick={onShown}
          aria-label={`${name} on`} title={shown ? 'Turn off' : 'Turn on'}>{shown ? '◉' : '○'}</button>
        <button type="button" onClick={onOpen} aria-expanded={open} aria-controls={id} data-help="item-row"
          className={`flex flex-1 basis-[calc(100%-36px)] phone:basis-[calc(100%-56px)] sm:basis-0 min-w-0 min-h-[calc(var(--row-h)+6px)] phone:min-h-[44px] items-center gap-2 text-left text-ui-sm ${shown ? 'text-text-primary' : 'text-text-muted line-through'}`}>
          {color && <span aria-hidden className="w-3 h-3 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(color) }} />}
          <span className="min-w-0">{name}</span>
        </button>
        {action}
        <button type="button" className={ROW_ICON} onClick={onUp} disabled={!onUp} aria-label={`Move up: ${name}`} title="Move up">▲</button>
        <button type="button" className={ROW_ICON} onClick={onDown} disabled={!onDown} aria-label={`Move down: ${name}`} title="Move down">▼</button>
        <button type="button" className={ROW_ICON} onClick={onCopy} disabled={!onCopy} aria-label={`Duplicate: ${name}`} title="Duplicate">⧉</button>
        <button type="button" className={ROW_ICON} onClick={onRemove} aria-label={`Remove: ${name}`} title="Remove">✕</button>
      </div>
      {open && <div id={id} className="space-y-2 border-t border-border-subtle p-3">{children}</div>}
    </li>
  );
}
