// The switches of one prop file in four groups. Each one is a #define in
// config.h. The rules between them live in lib/propDefineCatalog.ts.

'use client';

import { useId, useMemo, useState } from 'react';
import {
  PROP_GROUPS,
  PROP_TOPICS,
  defineName,
  defineProblems,
  defineValue,
  formatDefine,
  getDefineEntry,
  type PropDefine,
} from '@/lib/propDefineCatalog';
import type { PropFile } from '@/lib/propFiles';
import { Fold, Triangle } from './gestures/Fold';
import { useTypedNumber } from './hardware/parts';

interface PropDefinesEditorProps {
  prop: PropFile;
  /** `config.gestureDefines`. May hold switches of other props; those stay untouched. */
  activeDefines: string[];
  onDefinesChange: (defines: string[]) => void;
  /** Defines from the saber's own profile that reach config.h. */
  setup?: readonly string[];
  /** All of them, also those that a choice here replaces. */
  usual?: readonly string[];
  /** The user's defines that reach config.h. */
  exported: readonly string[];
}

const NONE: readonly string[] = [];
const labelOf = (define: string) => getDefineEntry(define)?.label ?? define;
const inWords = (names: readonly string[], last: 'and' | 'or') =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${last} ${names.at(-1)}`;

const PROBLEM = 'block text-ui-xs text-[rgb(var(--status-error))]';
const LINK = 'min-h-[24px] text-ui-xs text-accent underline underline-offset-2 hover:no-underline phone:min-h-[44px]';

function Switch({ entry, on, locked, problem, onToggle, children }: {
  entry: PropDefine;
  on: boolean;
  /** Turned on by the saber's own setup, which nothing here can undo. */
  locked?: boolean;
  problem: string | null;
  onToggle: (on: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <label className={`flex min-h-[32px] items-start gap-2.5 py-1.5 ${locked ? '' : 'cursor-pointer'}`}>
      <input type="checkbox" checked={on} disabled={locked} onChange={(e) => onToggle(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-ui-sm font-medium text-text-primary">{entry.label}</span>
        <span className="block text-ui-xs text-text-secondary">{entry.description}</span>
        {locked && <span className="block text-ui-xs text-accent">Your saber’s own setup turns this on.</span>}
        {problem && <span className={PROBLEM}>{problem}</span>}
        {children}
      </span>
    </label>
  );
}

function Amount({ entry, value, usual, problem, onValue, onReset, className = '' }: {
  entry: PropDefine;
  /** The user's own number. */
  value: number | undefined;
  /** What the saber uses without one. */
  usual: number;
  problem: string | null;
  onValue: (value: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const id = useId();
  const typed = useTypedNumber({ value: value ?? usual, min: entry.min!, max: entry.max!, step: entry.step, onChange: onValue });
  return (
    <div className={`flex items-start gap-3 py-1.5 ${className}`}>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-ui-sm font-medium text-text-primary">{entry.label}</label>
        <p id={`${id}-about`} className="text-ui-xs text-text-secondary">{entry.description}</p>
        {(typed.problem ?? problem) && <p className={PROBLEM}>{typed.problem ?? problem}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="flex items-center gap-1.5">
          <input
            id={id}
            {...typed.input}
            aria-describedby={`${id}-about`}
            className="min-h-[28px] w-20 rounded border border-border-subtle bg-bg-deep px-1.5 text-right font-mono text-ui-sm text-text-primary phone:min-h-[44px]"
          />
          {entry.unit && <span className="text-ui-xs text-text-secondary">{entry.unit}</span>}
        </span>
        {value !== undefined && value !== usual && (
          <button type="button" onClick={onReset} aria-label={`${entry.label}: back to ${usual}, the usual`} title="Back to the number the saber uses without your choice" className={LINK}>
            Back to {usual}
          </button>
        )}
      </div>
    </div>
  );
}

/** What is saved, seen the way the page shows it: gestures with their options. */
function readSwitches(prop: PropFile, activeDefines: readonly string[], setup: readonly string[], usual: readonly string[]) {
  const mine = activeDefines.filter((raw) => prop.defines.some((d) => d.define === defineName(raw)));
  const own = new Map(mine.map((raw) => [defineName(raw), defineValue(raw)]));
  const names = [...own.keys()];
  const setupNames = setup.map(defineName);
  const usualNames = usual.map(defineName);
  const options = (define: string) => prop.defines.filter((d) => d.under === define);

  /** A switch and what can be written in place of it. */
  const family = (define: string) => [define, ...options(define).filter((d) => d.instead).map((d) => d.define)];
  /** The one of a family that reaches config.h: the last one chosen, or else the saber's own. */
  const chosen = (define: string): string | undefined => {
    const all = family(define);
    return names.filter((n) => all.includes(n)).at(-1) ?? all.find((n) => setupNames.includes(n));
  };
  const isOn = (d: PropDefine): boolean =>
    d.type === 'number' ? own.has(d.define)
      : d.instead ? chosen(d.under!) === d.define
        : d.under ? own.has(d.define) || setupNames.includes(d.define)
          : chosen(d.define) !== undefined;
  const isLocked = (d: PropDefine): boolean =>
    d.type === 'boolean' && (d.under ? usualNames.includes(d.define) && isOn(d) : family(d.define).some((n) => usualNames.includes(n)) && isOn(d));

  const replaced = prop.defines.filter((d) => !d.under).flatMap((d) => family(d.define).filter((n) => own.has(n) && n !== chosen(d.define)));
  const counted = names.filter((n) => !replaced.includes(n));
  const problemOf = (d: PropDefine): string | null => {
    const name = d.under ? d.define : chosen(d.define) ?? d.define;
    if (!own.has(name)) return null;
    const { needsOneOf, conflictsWith } = defineProblems(name, counted, setupNames);
    if (conflictsWith.length > 0) return `Can’t be combined with ${inWords(conflictsWith.map(labelOf), 'and')}.`;
    return needsOneOf.length > 0 ? `Needs ${inWords(needsOneOf.map(labelOf), 'or')}.` : null;
  };
  const usualNumber = (d: PropDefine) => defineValue(usual.find((raw) => defineName(raw) === d.define) ?? '') ?? d.defaultValue!;
  return { own, usualNames, options, family, isOn, isLocked, problemOf, usualNumber };
}

export function PropDefinesEditor({ prop, activeDefines, onDefinesChange, setup = NONE, usual = setup, exported }: PropDefinesEditorProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { own, usualNames, options, family, isOn, isLocked, problemOf, usualNumber } = useMemo(
    () => readSwitches(prop, activeDefines, setup, usual),
    [prop, activeDefines, setup, usual],
  );

  const without = (names: readonly string[]) => activeDefines.filter((raw) => !names.includes(defineName(raw)));
  const toggle = (d: PropDefine, on: boolean) => {
    if (!d.instead) {
      onDefinesChange(on ? [...activeDefines, formatDefine(d.define)] : without(family(d.define)));
      return;
    }
    const rest = without(family(d.under!));
    const next = on ? d.define : d.under!;
    onDefinesChange(!on && usualNames.includes(next) ? rest : [...rest, formatDefine(next)]);
  };
  const setValue = (define: string, value: number) =>
    onDefinesChange(
      own.has(define)
        ? activeDefines.map((raw) => (defineName(raw) === define ? formatDefine(define, value) : raw))
        : [...activeDefines, formatDefine(define, value)],
    );

  const needle = query.trim().toLowerCase();
  const matches = (d: PropDefine) => [d.label, d.description, d.define].some((text) => text.toLowerCase().includes(needle));
  const top = prop.defines.filter((d) => !d.under);
  const found = top.filter((d) => !needle || matches(d) || options(d.define).some(matches));

  const control = (d: PropDefine) =>
    d.type === 'number' ? (
      <Amount
        entry={d}
        value={own.get(d.define)}
        usual={usualNumber(d)}
        problem={problemOf(d)}
        onValue={(value) => setValue(d.define, value)}
        onReset={() => onDefinesChange(without([d.define]))}
        // In line with the words of the ticks around it.
        className="pl-[26px]"
      />
    ) : (
      <Switch entry={d} on={isOn(d)} locked={isLocked(d)} problem={problemOf(d)} onToggle={(on) => toggle(d, on)}>
        {needle && !isOn(d) && options(d.define).some(matches) && (
          <span className="block text-ui-xs text-text-secondary">
            Tick it for: {options(d.define).filter(matches).map((o) => o.label).join(', ')}.
          </span>
        )}
      </Switch>
    );

  const row = (d: PropDefine) => {
    const on = isOn(d);
    const more = on ? options(d.define) : [];
    return (
      <li key={d.define} className={`rounded border-l-2 px-2.5 ${on ? 'border-accent bg-accent-dim' : 'border-transparent'}`}>
        {control(d)}
        {more.length > 0 && (
          <div role="group" aria-label={`Options of ${d.label}`} className="mb-1.5 ml-2 border-l border-border-light pl-4">
            {more.map((o) => <div key={o.define}>{control(o)}</div>)}
          </div>
        )}
      </li>
    );
  };

  return (
    <section aria-labelledby={`${id}-title`} className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={`${id}-title`} className="text-ui-base font-semibold text-text-primary">Gestures and extras</h3>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find"
          aria-label="Find a gesture or an extra"
          data-help="filter"
          className="min-h-[28px] w-40 rounded border border-border-subtle bg-bg-deep px-2 text-ui-sm text-text-primary placeholder:text-text-muted phone:min-h-[44px] phone:w-full"
        />
      </div>
      <p className="text-ui-xs text-text-secondary">Turn on what you like. Nothing here is needed for a saber that works.</p>
      {found.length === 0 && <p className="text-ui-sm text-text-secondary">Nothing matches “{query}”.</p>}

      <div className="divide-y divide-border-subtle overflow-hidden rounded-panel border border-border-subtle bg-bg-surface">
        {PROP_GROUPS.map((group) => {
          const all = top.filter((d) => d.group === group.id);
          const rows = found.filter((d) => d.group === group.id);
          if (rows.length === 0) return null;
          const on = all.filter(isOn);
          const wrong = all.flatMap((d) => [d, ...(isOn(d) ? options(d.define) : [])]).filter((d) => problemOf(d) !== null).length;
          const isOpen = needle !== '' || open.has(group.id);
          const topics = group.id === 'rest' ? PROP_TOPICS : [undefined];
          return (
            <div key={group.id}>
              <h4>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${id}-${group.id}`}
                  data-help="gesture-group"
                  onClick={() => setOpen((now) => {
                    const next = new Set(now);
                    if (!next.delete(group.id)) next.add(group.id);
                    return next;
                  })}
                  className="flex min-h-[44px] w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-bg-deep"
                >
                  <Triangle open={isOpen} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-ui-sm font-medium text-text-primary">{group.label}</span>
                    {!isOpen && on.length > 0 && (
                      <span className="block truncate text-ui-xs text-text-secondary">{on.map((d) => d.short ?? d.label).join(', ')}</span>
                    )}
                  </span>
                  {wrong > 0 && <span className="shrink-0 text-ui-xs text-[rgb(var(--status-error))]">{wrong === 1 ? '1 needs' : `${wrong} need`} attention</span>}
                  <span className={`shrink-0 text-ui-xs ${on.length > 0 ? 'font-medium text-accent' : 'text-text-muted'}`}>
                    {on.length > 0 ? `${on.length} on` : 'None on'}
                  </span>
                </button>
              </h4>
              <div id={`${id}-${group.id}`} hidden={!isOpen} className="px-2 pb-2">
                {isOpen && (
                  <>
                    {group.id === 'on' && prop.gestureNote && <p className="px-3 pb-1 text-ui-xs text-text-secondary">{prop.gestureNote}</p>}
                    {topics.map((topic) => {
                      const here = topic ? rows.filter((d) => d.topic === topic.id) : rows;
                      return here.length === 0 ? null : (
                        <div key={topic?.id ?? group.id}>
                          {topic && <h5 className="px-3 pb-0.5 pt-2 text-ui-xs font-semibold text-text-muted">{topic.label}</h5>}
                          <ul className="space-y-0.5">{here.map(row)}</ul>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {exported.length > 0 && (
        <Fold
          testId="own-defines"
          title={`Your choices add ${exported.length === 1 ? 'one line' : `${exported.length} lines`} to config.h, the settings file of the saber`}
        >
          <div className="mt-1 rounded border border-border-subtle bg-bg-deep p-2 text-ui-xs">
            {exported.map((d) => <p key={d} className="break-all font-mono text-text-primary">#define {d}</p>)}
          </div>
        </Fold>
      )}
    </section>
  );
}
