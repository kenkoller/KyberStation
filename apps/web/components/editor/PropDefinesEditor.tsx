// The switches of one prop file, by category, with search. Each one is a
// #define in config.h. The rules between them live in lib/propDefineCatalog.ts.

'use client';

import { useMemo, useState } from 'react';
import {
  PROP_CATEGORY_LABELS,
  PROP_CATEGORY_ORDER,
  defineName,
  defineProblems,
  defineValue,
  formatDefine,
  getDefineEntry,
  type PropDefine,
} from '@/lib/propDefineCatalog';
import type { PropFile } from '@/lib/propFiles';

interface PropDefinesEditorProps {
  prop: PropFile;
  /** `config.gestureDefines`. May hold switches of other props; those stay untouched. */
  activeDefines: string[];
  onDefinesChange: (defines: string[]) => void;
  /** Defines the saber's own profile already turns on. */
  setup?: readonly string[];
  /** The user's defines that reach config.h. */
  exported: readonly string[];
}

const labelOf = (define: string) => getDefineEntry(define)?.label ?? define;

function DefineRow({
  entry,
  active,
  value,
  fromSetup,
  problem,
  onToggle,
  onValue,
}: {
  entry: PropDefine;
  active: boolean;
  value: number | undefined;
  fromSetup: boolean;
  problem: string | null;
  onToggle: () => void;
  onValue: (value: number) => void;
}) {
  return (
    <div className={`flex items-start gap-2 px-2 rounded ${active ? 'bg-accent/5' : 'hover:bg-bg-surface'}`}>
      <label className="flex items-start gap-2 flex-1 min-w-0 min-h-6 py-1.5 cursor-pointer">
        <input type="checkbox" checked={active} onChange={onToggle} className="w-4 h-4 accent-accent shrink-0 mt-0.5" />
        <span className="flex-1 min-w-0">
          <span className="text-ui-sm font-medium text-text-primary">{entry.label}</span>
          {fromSetup && !active && <span className="ml-2 text-ui-xs text-accent">Already on for your saber</span>}
          <span className="block text-ui-xs text-text-secondary">{entry.description}</span>
          {problem && <span className="block text-ui-xs text-[rgb(var(--status-error))]">{problem}</span>}
        </span>
      </label>
      {entry.type === 'number' && active && (
        <span className="flex items-center gap-1.5 shrink-0 py-1.5">
          <input
            type="number"
            aria-label={entry.label}
            value={value ?? entry.defaultValue}
            min={entry.min}
            max={entry.max}
            step={entry.step}
            onChange={(e) => {
              if (e.target.value !== '') onValue(Number(e.target.value));
            }}
            className="w-20 min-h-6 px-1.5 text-ui-xs font-mono bg-bg-deep border border-border-subtle rounded text-text-primary text-right"
          />
          {entry.unit && <span className="text-ui-xs text-text-secondary">{entry.unit}</span>}
        </span>
      )}
    </div>
  );
}

export function PropDefinesEditor({ prop, activeDefines, onDefinesChange, setup = [], exported }: PropDefinesEditorProps) {
  const [query, setQuery] = useState('');
  const active = useMemo(
    () => new Map(activeDefines.filter((raw) => prop.defines.some((d) => d.define === defineName(raw))).map((raw) => [defineName(raw), defineValue(raw)])),
    [activeDefines, prop],
  );
  const setupNames = useMemo(() => setup.map(defineName), [setup]);

  const problemOf = (define: string): string | null => {
    if (!active.has(define)) return null;
    const { needsOneOf, conflictsWith } = defineProblems(define, [...active.keys()], setupNames);
    if (conflictsWith.length > 0) return `Can't be combined with ${conflictsWith.map(labelOf).join(', ')}.`;
    return needsOneOf.length > 0 ? `Needs ${needsOneOf.map(labelOf).join(' or ')}.` : null;
  };
  const problems = [...active.keys()].filter((define) => problemOf(define) !== null).length;

  const toggle = (define: string) =>
    onDefinesChange(
      active.has(define)
        ? activeDefines.filter((raw) => defineName(raw) !== define)
        : [...activeDefines, formatDefine(define)],
    );
  const setValue = (define: string, value: number) =>
    onDefinesChange(activeDefines.map((raw) => (defineName(raw) === define ? formatDefine(define, value) : raw)));

  const needle = query.trim().toLowerCase();
  const matches = (d: PropDefine) =>
    [d.label, d.description, d.define].some((text) => text.toLowerCase().includes(needle));
  const groups = PROP_CATEGORY_ORDER.map((category) => ({
    category,
    defines: prop.defines.filter((d) => d.category === category && matches(d)),
  })).filter((g) => g.defines.length > 0);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-ui-sm text-text-primary font-semibold">{prop.label} switches</h3>
        <p className="text-ui-xs text-text-secondary">
          {active.size} on
          {problems > 0 && <span className="text-[rgb(var(--status-error))]"> · {problems === 1 ? '1 needs' : `${problems} need`} attention</span>}
        </p>
      </div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a switch"
        aria-label="Find a switch"
        className="w-full min-h-7 px-2 text-ui-sm bg-bg-deep border border-border-subtle rounded text-text-primary placeholder:text-text-muted"
      />
      {groups.length === 0 && <p className="text-ui-sm text-text-secondary">Nothing matches “{query}”.</p>}
      {groups.map(({ category, defines }) => (
        <section key={category} aria-labelledby={`prop-cat-${category}`}>
          <h4 id={`prop-cat-${category}`} className="text-ui-sm text-text-primary font-semibold mb-1">
            {PROP_CATEGORY_LABELS[category]}
          </h4>
          {defines.map((d) => (
            <DefineRow
              key={d.define}
              entry={d}
              active={active.has(d.define)}
              value={active.get(d.define)}
              fromSetup={setupNames.includes(d.define)}
              problem={problemOf(d.define)}
              onToggle={() => toggle(d.define)}
              onValue={(value) => setValue(d.define, value)}
            />
          ))}
        </section>
      ))}
      <div className="text-ui-xs bg-bg-deep rounded p-2 border border-border-subtle" role="status">
        <p className="text-text-secondary mb-1">
          {exported.length === 0 ? 'Your switches add nothing to config.h yet.' : 'Your switches add this to config.h:'}
        </p>
        {exported.map((d) => (
          <p key={d} className="text-text-primary font-mono break-all">
            #define {d}
          </p>
        ))}
      </div>
    </div>
  );
}
